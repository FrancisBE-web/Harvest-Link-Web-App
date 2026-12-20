import prisma from '../../config/prisma.js';

export async function createIssue(
  orderId,
  buyerId,
  { description, imageUrl, category, affectedQuantity }
) {
  const order = await prisma.batchOrder.findFirst({
    where: { id: orderId, buyerId }
  });

  if (!order) throw new Error('ORDER_NOT_FOUND');
  if (!description) throw new Error('DESCRIPTION_REQUIRED');
  if (!imageUrl) throw new Error('IMAGE_REQUIRED');
  if (!affectedQuantity || Number(affectedQuantity) <= 0) {
    throw new Error('INVALID_AFFECTED_QUANTITY');
  }

  const allowedCategories = [
    'BRUISED_OR_SPOILED',
    'FEWER_CRATES',
    'WRONG_CROP',
    'OTHER'
  ];

  if (!allowedCategories.includes(category)) {
    throw new Error('INVALID_CATEGORY');
  }

  return prisma.deliveryIssue.create({
    data: {
      batchOrderId: orderId,
      buyerId,
      description,
      imageUrl,
      category,
      affectedQuantity,
      status: 'OPEN'
    }
  });
}


export async function getAllIssues(query) {
  const { status, page = 1, limit = 20 } = query;
  const where = {};
  if (status) where.status = status;

  const [issues, total] = await Promise.all([
    prisma.deliveryIssue.findMany({
      where,
      include: {
        batchOrder: {
          include: {
            batch: { include: { listing: true } },
            buyer: true,
          },
        },
        buyer: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    }),
    prisma.deliveryIssue.count({ where }),
  ]);

  return {
    issues,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)),
    },
  };
}

export async function updateIssueStatus(issueId, coordinatorId, { status, resolutionNote }) {
  const allowed = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'];
  if (!status || !allowed.includes(status)) {
    throw new Error('INVALID_STATUS');
  }

  const existing = await prisma.deliveryIssue.findUnique({ where: { id: issueId } });
  if (!existing) throw new Error('ISSUE_NOT_FOUND');

  // If RESOLVED or REJECTED -> record who + when
  // If reopened to OPEN / UNDER_REVIEW -> clear resolver
  
  const isClosing = status === 'RESOLVED' || status === 'REJECTED';

  return prisma.deliveryIssue.update({
    where: { id: issueId },
    data: {
      status,
      resolutionNote: resolutionNote ?? existing.resolutionNote,
      resolvedById: isClosing ? coordinatorId : null,
      resolvedAt: isClosing ? new Date() : null,
    },
  });
}