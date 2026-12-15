import Joi from "joi";
import prisma from "../../config/prisma.js";

const produceNames = ["TOMATO", "PEPPER"];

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

export async function getAvailableBatches(req, res) {
  const filtersSchema = Joi.object({
    produceName: Joi.string().valid(...produceNames),
    zoneId: Joi.string().guid(),
  }).unknown(false);
  const { error, value } = filtersSchema.validate(req.query);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  const batches = await prisma.batch.findMany({
    where: {
      status: "OPEN",
      reservationsPaused: false,
      deadline: { gt: new Date() },
      listing: {
        status: "ACTIVE",
        ...(value.produceName ? { produceName: value.produceName } : {}),
      },
      ...(value.zoneId ? { zoneId: value.zoneId } : {}),
    },
    select: batchSelect,
    orderBy: { deadline: "asc" },
  });

  const availableBatches = batches
    .map(addRemainingQuantity)
    .filter((batch) => decimalNumber(batch.remainingQuantity) > 0);

  return res.status(200).json({
    success: true,
    data: { batches: availableBatches },
  });
}

export async function getAvailableBatch(req, res) {
  const batch = await prisma.batch.findFirst({
    where: {
      id: req.params.batchId,
      status: "OPEN",
      reservationsPaused: false,
      deadline: { gt: new Date() },
      listing: { status: "ACTIVE" },
    },
    select: batchSelect,
  });

  if (!batch) {
    return res.status(404).json({
      success: false,
      message: "Available batch not found",
    });
  }

  const availableBatch = addRemainingQuantity(batch);
  if (decimalNumber(availableBatch.remainingQuantity) <= 0) {
    return res.status(404).json({
      success: false,
      message: "Available batch not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: { batch: availableBatch },
  });
}
