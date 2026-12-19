import prisma from '../../config/prisma.js';

export async function getDashboard() {
  const [activeBatches, pooledBatches, openIssues, totalOrders] = await Promise.all([
    prisma.batch.count({ where: { status: 'OPEN' } }),
    prisma.batch.count({ where: { status: 'POOLED' } }),
    prisma.deliveryIssue.count({ where: { status: 'OPEN' } }),
    prisma.batchOrder.count(),
  ]);

  return {
    activeBatches,
    // Keep old key name for frontend compat, but value is POOLED
    confirmedBatches: pooledBatches,
    pooledBatches,
    openIssues,
    totalOrders,
  };
}

export async function getBatches(query) {
  const { status, page = 1, limit = 20 } = query;
  const where = {};
  if (status) where.status = status;

  const [batches, total] = await Promise.all([
    prisma.batch.findMany({
      where,
      include: {
        listing: { include: { supplier: true } },
        zone: true,
        reservations: { include: { buyer: true } },
        statusEvents: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    }),
    prisma.batch.count({ where }),
  ]);

  const data = batches.map((b) => {
    // Use real DB field - reservedQuantity is maintained by backend
    // Fallback to sum if it is out of sync
    const pooledQuantity = Number(b.reservedQuantity);
    const target = Number(b.targetQuantity || 1);
    // Minimum to reach POOLED = target * minimumPercentage / 100
    const minimumRequired = (target * Number(b.minimumPercentage || 80)) / 100;

    return {
      ...b,
      pooledQuantity,
      // Keep old name for frontend, but real field is reservedQuantity
      reservedQuantity: pooledQuantity,
      targetQuantity: target,
      minimumRequired,
      totalBuyers: new Set(b.reservations.map((o) => o.buyerId)).size,
      progress: Math.min(100, Math.round((pooledQuantity / target) * 100)),
    };
  });

  return {
    batches: data,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)),
    },
  };
}

export async function updateBatchStatus(batchId, coordinatorId, { status, note }) {
  const allowed = ['OPEN', 'POOLED', 'IN_TRANSIT', 'DELIVERED', 'RELEASED'];
  if (!status || !allowed.includes(status)) {
    throw new Error('INVALID_STATUS');
  }

  const batch = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!batch) throw new Error('BATCH_NOT_FOUND');

  // Transaction: batch + history must succeed together
  const updated = await prisma.$transaction(async (tx) => {
    const updatedBatch = await tx.batch.update({
      where: { id: batchId },
      data: { status },
    });

    await tx.statusEvent.create({
      data: {
        batchId,
        changedById: coordinatorId, // NOT changedBy
        previousStatus: batch.status,
        newStatus: status,
        note: note || `Coordinator updated batch to ${status}`,
      },
    });

    return updatedBatch;
  });

  return updated;
}