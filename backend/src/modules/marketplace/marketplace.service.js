import prisma from "../../config/prisma.js";

const batchSelect = {
  id: true,
  targetQuantity: true,
  reservedQuantity: true,
  minimumPercentage: true,
  pricePerUnit: true,
  reservationsPaused: true,
  deadline: true,
  pickupDate: true,
  status: true,
  listing: {
    select: {
      id: true,
      produceName: true,
      description: true,
      quantityAvailable: true,
      allocatedQuantity: true,
      unit: true,
      pricePerUnit: true,
      harvestDate: true,
      status: true,
      supplier: {
        select: {
          id: true,
          fullName: true,
          businessName: true,
        },
      },
    },
  },
  zone: {
    select: {
      id: true,
      name: true,
      description: true,
    },
  },
};

function decimalNumber(value) {
  return Number(value?.toString() ?? 0);
}

function addRemainingQuantity(batch) {
  const targetQuantity = decimalNumber(batch.targetQuantity);
  const reservedQuantity = decimalNumber(batch.reservedQuantity);

  return {
    ...batch,
    targetQuantity: batch.targetQuantity.toString(),
    reservedQuantity: batch.reservedQuantity.toString(),
    remainingQuantity: (targetQuantity - reservedQuantity).toFixed(2),
  };
}

export async function findAvailableBatches({ produceName, zoneId }) {
  const batches = await prisma.batch.findMany({
    where: {
      status: "OPEN",
      reservationsPaused: false,
      deadline: { gt: new Date() },
      listing: {
        status: "ACTIVE",
        ...(produceName ? { produceName } : {}),
      },
      ...(zoneId ? { zoneId } : {}),
    },
    select: batchSelect,
    orderBy: { deadline: "asc" },
  });

  return batches
    .map(addRemainingQuantity)
    .filter((batch) => decimalNumber(batch.remainingQuantity) > 0);
}

export async function findAvailableBatch(batchId) {
  const batch = await prisma.batch.findFirst({
    where: {
      id: batchId,
      status: "OPEN",
      reservationsPaused: false,
      deadline: { gt: new Date() },
      listing: { status: "ACTIVE" },
    },
    select: batchSelect,
  });

  if (!batch) return null;

  const availableBatch = addRemainingQuantity(batch);
  return decimalNumber(availableBatch.remainingQuantity) > 0
    ? availableBatch
    : null;
}