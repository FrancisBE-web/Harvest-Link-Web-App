import prisma from '../../config/prisma.js';

export async function getMyOrders(buyerId, query) {
  const { status, page = 1, limit = 20 } = query;
  const where = { buyerId };
  if (status) where.status = status;

  return prisma.batchOrder.findMany({
    where,
    include: {
      batch: { include: { produce: true, supplier: true } },
      statusEvents: { orderBy: { createdAt: 'asc' } },
      deliveryIssues: true,
    },
    orderBy: { createdAt: 'desc' },
    skip: (Number(page) - 1) * Number(limit),
    take: Number(limit),
  });
}

export async function getOrderById(orderId, buyerId) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId },
    include: {
      batch: { include: { produce: true, supplier: true } },
      statusEvents: { orderBy: { createdAt: 'asc' } },
      deliveryIssues: true,
    },
  });
  if (!order) throw new Error('ORDER_NOT_FOUND');
  return order;
}

export async function confirmDelivery(orderId, buyerId) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId },
  });
  if (!order) throw new Error('ORDER_NOT_FOUND');
  if (order.status === 'DELIVERED') throw new Error('ALREADY_DELIVERED');
  if (!['CONFIRMED', 'IN_TRANSIT', 'SHIPPED'].includes(order.status)) {
    throw new Error('CANNOT_CONFIRM_YET');
  }

  const updated = await prisma.batchOrder.update({
    where: { id: orderId },
    data: { status: 'DELIVERED', deliveredAt: new Date() },
  });

  await prisma.statusEvent.create({
    data: {
      batchOrderId: orderId,
      batchId: order.batchId,
      changedBy: buyerId,
      previousStatus: order.status,
      newStatus: 'DELIVERED',
      note: 'Buyer confirmed receipt',
    },
  });

  return updated;
}