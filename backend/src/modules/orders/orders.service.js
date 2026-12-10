import prisma from '../../config/prisma.js';

export async function getMyOrders(buyerId, query) {
  const { status, page = 1, limit = 20 } = query;
  const where = { buyerId };
  if (status) where.status = status;

  const [orders, total] = await Promise.all([
    prisma.batchOrder.findMany({
      where,
      include: {
        batch: {
          include: {
            listing: {
              include: { supplier: true },
            },
            zone: true,
            statusEvents: { orderBy: { createdAt: 'asc' } },
          },
        },
        issues: true, // NOT deliveryIssues
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    }),
    prisma.batchOrder.count({ where }),
  ]);

  return {
    orders,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)),
    },
  };
}

export async function getOrderById(orderId, buyerId) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId },
    include: {
      batch: {
        include: {
          listing: { include: { supplier: true } },
          zone: true,
          statusEvents: { orderBy: { createdAt: 'asc' } },
        },
      },
      issues: true,
    },
  });
  if (!order) throw new Error('ORDER_NOT_FOUND');
  return order;
}

export async function confirmReceipt(orderId, buyerId) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId },
  });
  if (!order) throw new Error('ORDER_NOT_FOUND');
  if (order.status === 'DELIVERED') throw new Error('ALREADY_DELIVERED');

  // Real schema: Reservation can only be confirmed when IN_TRANSIT
  // There is no CONFIRMED / SHIPPED in ReservationStatus
  
  if (order.status !== 'IN_TRANSIT') {
    throw new Error('CANNOT_CONFIRM_YET');
  }

  // NOTE: We do NOT create a StatusEvent here.
  // StatusEvent in this schema is BATCH-level only (BatchStatus),
  // not order-level. Creating one here would mark the whole batch DELIVERED
  // when only one buyer confirms. Timeline comes from batch.statusEvents.

  return prisma.batchOrder.update({
    where: { id: orderId },
    data: { status: 'DELIVERED', deliveredAt: new Date() },
  });
}