import prisma from '../../config/prisma.js';

export async function getDashboard() {
  const [activeBatches, confirmedBatches, openIssues, totalOrders] = await Promise.all([
    prisma.batch.count({ where: { status: 'OPEN' } }),
    prisma.batch.count({ where: { status: 'CONFIRMED' } }),
    prisma.deliveryIssue.count({ where: { status: 'OPEN' } }),
    prisma.batchOrder.count(),
  ]);
  return { activeBatches, confirmedBatches, openIssues, totalOrders };
}

export async function getBatches(query) {
  const where = {};
  if (query.status) where.status = query.status;

  const batches = await prisma.batch.findMany({
    where,
    include: {
      produce: true,
      supplier: true,
      orders: { include: { buyer: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return batches.map((b) => {
    const pooledQuantity = b.orders.reduce((sum, o) => sum + Number(o.quantity), 0);
    const target = Number(b.thresholdQuantity || b.targetQuantity || 1);
    return {
      ...b,
      pooledQuantity,
      totalBuyers: new Set(b.orders.map((o) => o.buyerId)).size,
      progress: Math.min(100, Math.round((pooledQuantity / target) * 100)),
    };
  });
}

export async function updateBatchStatus(batchId, coordinatorId, { status, note }) {
  const batch = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!batch) throw new Error('BATCH_NOT_FOUND');

  const updated = await prisma.batch.update({
    where: { id: batchId },
    data: { status },
  });

  await prisma.statusEvent.create({
    data: {
      batchId,
      changedBy: coordinatorId,
      previousStatus: batch.status,
      newStatus: status,
      note: note || `Coordinator updated batch to ${status}`,
    },
  });

  return updated;
}