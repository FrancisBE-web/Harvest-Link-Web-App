import prisma from "../../config/prisma.js";
import { Prisma } from "@prisma/client";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const createReservation = async ({
  batchId,
  buyerId,
  quantity,
}) => {
  if (
    quantity === undefined ||
    !Number.isFinite(Number(quantity)) ||
    Number(quantity) <= 0
  ) {
    throw createError("Reservation quantity must be greater than zero", 400);
  }

  const requestedQuantity = new Prisma.Decimal(quantity);

  return await prisma.$transaction(
    async (tx) => {
      const batch = await tx.batch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        throw createError("Batch not found", 404);
      }

      if (!["OPEN", "POOLED"].includes(batch.status)) {
        throw createError("This batch is not accepting reservations", 400);
      }

      if (batch.reservationsPaused) {
        throw createError("Reservations are currently paused", 400);
      }

      if (batch.deadline <= new Date()) {
        throw createError("The reservation deadline has passed", 400);
      }

      const remainingQuantity = batch.targetQuantity.minus(
        batch.reservedQuantity
      );

      if (requestedQuantity.gt(remainingQuantity)) {
        throw createError(
          `Only ${remainingQuantity.toString()} units are available`,
          400
        );
      }

      const newReservedQuantity = batch.reservedQuantity.plus(
        requestedQuantity
      );

      const targetReached = newReservedQuantity.gte(
        batch.targetQuantity
      );

      const thresholdReached = newReservedQuantity
        .mul(100)
        .gte(batch.targetQuantity.mul(batch.minimumPercentage));

      const updated = await tx.batch.updateMany({
        where: {
          id: batchId,
          reservedQuantity: batch.reservedQuantity,
          reservationsPaused: false,
          status: {
            in: ["OPEN", "POOLED"],
          },
          deadline: {
            gt: new Date(),
          },
        },
        data: {
          reservedQuantity: {
            increment: requestedQuantity,
          },
          ...(thresholdReached ? { status: "POOLED" } : {}),
          ...(targetReached ? { reservationsPaused: true } : {}),
        },
      });

      if (updated.count === 0) {
        throw createError(
          "Batch availability changed. Please try again",
          409
        );
      }

      const totalPrice = requestedQuantity.mul(
        batch.pricePerUnit
      );

      const reservation = await tx.batchOrder.create({
        data: {
          batchId,
          buyerId,
          quantity: requestedQuantity,
          unitPriceAtReservation: batch.pricePerUnit,
          totalPrice,
        },
      });

      return reservation;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
};



export const getMyReservations = async (buyerId) => {
  const reservations = await prisma.batchOrder.findMany({
    where: {
      buyerId,
    },
    include: {
      batch: {
        include: {
          listing: true,
          zone: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return reservations;
};



export const rolloverReservation = async (reservationId, buyerId) => {
  return await prisma.$transaction(
    async (tx) => {
      const reservation = await tx.batchOrder.findUnique({
        where: {
          id: reservationId,
        },
        include: {
          batch: {
            include: {
              listing: true,
            },
          },
        },
      });

      if (!reservation) {
        throw createError("Reservation not found", 404);
      }

      if (reservation.buyerId !== buyerId) {
        throw createError(
          "You are not authorized to rollover this reservation",
          403
        );
      }

      if (reservation.status !== "ACTION_REQUIRED") {
        throw createError(
          "This reservation is not eligible for rollover",
          400
        );
      }

      if (reservation.batch.status !== "RELEASED") {
        throw createError(
          "The original batch has not been released",
          400
        );
      }

      const now = new Date();

      // Find eligible batches for the same produce and zone.
      const candidateBatches = await tx.batch.findMany({
        where: {
          id: {
            not: reservation.batchId,
          },
          zoneId: reservation.batch.zoneId,
          status: {
            in: ["OPEN", "POOLED"],
          },
          reservationsPaused: false,
          deadline: {
            gt: now,
          },
          listing: {
            is: {
              produceName: reservation.batch.listing.produceName,
            },
          },
        },
        include: {
          listing: true,
          zone: true,
        },
        orderBy: [
          { pickupDate: "asc" },
          { deadline: "asc" },
        ],
      });

      // Select the next batch with enough capacity.
      const destinationBatch = candidateBatches.find((batch) => {
        const remainingQuantity = batch.targetQuantity.minus(
          batch.reservedQuantity
        );

        return remainingQuantity.gte(reservation.quantity);
      });

      if (!destinationBatch) {
        throw createError(
          "No eligible batch currently has enough capacity for this reservation",
          409
        );
      }

      const newReservedQuantity =
        destinationBatch.reservedQuantity.plus(reservation.quantity);

      const thresholdReached = newReservedQuantity
        .mul(100)
        .gte(
          destinationBatch.targetQuantity.mul(
            destinationBatch.minimumPercentage
          )
        );

      const targetReached = newReservedQuantity.gte(
        destinationBatch.targetQuantity
      );

      // Safely reserve capacity in the destination batch.
      const allocation = await tx.batch.updateMany({
        where: {
          id: destinationBatch.id,
          reservedQuantity: destinationBatch.reservedQuantity,
          reservationsPaused: false,
          status: {
            in: ["OPEN", "POOLED"],
          },
          deadline: {
            gt: now,
          },
        },
        data: {
          reservedQuantity: {
            increment: reservation.quantity,
          },
          ...(thresholdReached ? { status: "POOLED" } : {}),
          ...(targetReached ? { reservationsPaused: true } : {}),
        },
      });

      if (allocation.count === 0) {
        throw createError(
          "Destination batch availability changed. Please try again",
          409
        );
      }

      // Create the replacement reservation.
      const newReservation = await tx.batchOrder.create({
        data: {
          batchId: destinationBatch.id,
          buyerId,
          quantity: reservation.quantity,
          unitPriceAtReservation: destinationBatch.pricePerUnit,
          totalPrice: reservation.quantity.mul(
            destinationBatch.pricePerUnit
          ),
          replacedReservationId: reservation.id,
        },
        include: {
          batch: {
            include: {
              listing: true,
              zone: true,
            },
          },
        },
      });

      // Mark the original reservation as rolled over.
      await tx.batchOrder.update({
        where: {
          id: reservation.id,
        },
        data: {
          status: "ROLLED_OVER",
        },
      });

      return newReservation;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
};




export const releaseReservation = async (reservationId, buyerId) => {
  return await prisma.$transaction(async (tx) => {
    const reservation = await tx.batchOrder.findUnique({
      where: { id: reservationId },
      include: {
        batch: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!reservation) {
      throw createError("Reservation not found", 404);
    }

    if (reservation.buyerId !== buyerId) {
      throw createError(
        "You are not authorized to release this reservation",
        403
      );
    }

    if (reservation.status !== "ACTION_REQUIRED") {
      throw createError(
        "This reservation is not awaiting your decision",
        400
      );
    }

    if (reservation.batch.status !== "RELEASED") {
      throw createError(
        "This batch has not been released",
        400
      );
    }

    const updated = await tx.batchOrder.updateMany({
      where: {
        id: reservationId,
        buyerId,
        status: "ACTION_REQUIRED",
      },
      data: {
        status: "RELEASED",
      },
    });

    if (updated.count === 0) {
      throw createError(
        "Reservation status has changed. Please try again",
        409
      );
    }

    await tx.reservationStatusEvent.create({
      data: {
        batchOrderId: reservationId,
        previousStatus: "ACTION_REQUIRED",
        newStatus: "RELEASED",
        note: "Buyer released reservation after batch failure",
        changedById: buyerId,
      },
    });

    return await tx.batchOrder.findUnique({
      where: { id: reservationId },
    });
  });
};