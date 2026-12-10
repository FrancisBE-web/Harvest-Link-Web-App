import prisma from '../config/prisma.js';

export async function checkDeadlines() {
  const now = new Date();

  const expired = await prisma.batch.findMany({
    where: { deadline: { lte: now }, status: 'OPEN' },
    include: { orders: true },
  });

  for (const batch of expired) {
    const pooled = batch.orders.reduce((s, o) => s + Number(o.quantity), 0);
    const threshold = Number(batch.thresholdQuantity || batch.targetQuantity || 0);

    if (pooled < threshold) {
      await prisma.batch.update({ where: { id: batch.id }, data: { status: 'RELEASED' } });
      await prisma.batchOrder.updateMany({
        where: { batchId: batch.id },
        data: { status: 'RELEASED' },
      });
      await prisma.statusEvent.create({
        data: {
          batchId: batch.id,
          changedBy: 'SYSTEM',
          previousStatus: 'OPEN',
          newStatus: 'RELEASED',
          note: `Deadline reached. Pooled ${pooled} < threshold ${threshold}. Batch released.`,
        },
      });
      console.log(`Released batch ${batch.id}`);
    } else {
      await prisma.batch.update({ where: { id: batch.id }, data: { status: 'CONFIRMED' } });
      await prisma.statusEvent.create({
        data: {
          batchId: batch.id,
          changedBy: 'SYSTEM',
          previousStatus: 'OPEN',
          newStatus: 'CONFIRMED',
          note: 'Deadline reached. Threshold met. Batch confirmed.',
        },
      });
    }
  }
}