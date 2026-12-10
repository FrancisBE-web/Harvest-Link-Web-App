import prisma from '../../config/prisma.js';

export async function createIssue(orderId, buyerId, { description, imageUrl }) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId },
  });
  if (!order) throw new Error('ORDER_NOT_FOUND');
  if (!description) throw new Error('DESCRIPTION_REQUIRED');

  return prisma.deliveryIssue.create({
    data: {
      batchOrderId: orderId,
      buyerId,
      description,
      imageUrl,
      status: 'OPEN',
    },
  });
}

export async function getAllIssues(query) {
  const where = {};
  if (query.status) where.status = query.status;

  return prisma.deliveryIssue.findMany({
    where,
    include: {
      batchOrder: { include: { batch: true, buyer: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateIssueStatus(issueId, coordinatorId, { status, resolutionNote }) {
  return prisma.deliveryIssue.update({
    where: { id: issueId },
    data: { status, resolutionNote, resolvedBy: coordinatorId },
  });
}