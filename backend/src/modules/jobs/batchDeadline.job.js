import prisma from '../../config/prisma.js';

export async function checkDeadlines() {
  const now = new Date();

  const expired = await prisma.batch.findMany({
    where: { deadline: { lte: now }, status: 'OPEN' },
    include: { reservations: true }, // NOT orders
  });

  if (expired.length === 0) return;

  // SYSTEM events need a real User id because changedById is a FK
  // Use first coordinator, fallback to any user
  const systemUser = await prisma.user.findFirst({
    where: { role: 'COORDINATOR' },
    select: { id: true },
  }) ?? await prisma.user.findFirst({ select: { id: true } });

  for (const batch of expired) {
    // Real fields: reservedQuantity, targetQuantity, minimumPercentage
    const pooled = Number(batch.reservedQuantity);
    const target = Number(batch.targetQuantity || 0);
    const minimumPercentage = Number(batch.minimumPercentage || 80);
    const minimumRequired = (target * minimumPercentage) / 100;

    const isSuccess = pooled >= minimumRequired;
    const newStatus = isSuccess ? 'POOLED' : 'RELEASED'; // NOT CONFIRMED

    await prisma.$transaction(async (tx) => {
      await tx.batch.update({
        where: { id: batch.id },
        data: { status: newStatus },
      });

      if (!isSuccess) {
        // Only release orders if batch failed
        await tx.batchOrder.updateMany({
          where: { batchId: batch.id, status: 'RESERVED' },
          data: { status: 'RELEASED' },
        });
      }

      // Only create event if we have a real user id, else skip to avoid FK crash
      if (systemUser) {
        await tx.statusEvent.create({
          data: {
            batchId: batch.id,
            changedById: systemUser.id, // NOT changedBy: 'SYSTEM'
            previousStatus: 'OPEN',
            newStatus,
            note: isSuccess
              ? `Deadline reached. Pooled ${pooled} >= minimum ${minimumRequired} (${minimumPercentage}%). Batch pooled.`
              : `Deadline reached. Pooled ${pooled} < minimum ${minimumRequired} (${minimumPercentage}%). Batch released.`,
          },
        });
      }
    });

    console.log(`${newStatus} batch ${batch.id} - pooled ${pooled} / target ${target}`);
  }
}

// Optional: run every hour from server.js
// import cron from 'node-cron';
// cron.schedule('0 * * * *', checkDeadlines);