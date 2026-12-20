import prisma from "../../config/prisma.js";
import { Prisma } from "@prisma/client";

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const createBatch = async ({
  listingId,
  supplierId,
  zoneId,
  targetQuantity,
  pricePerUnit,
  deadline,
  pickupDate,
}) => {
  // 1. Validate the target quantity
  if (
    targetQuantity === undefined ||
    !Number.isFinite(Number(targetQuantity)) ||
    Number(targetQuantity) <= 0
  ) {
    throw createError("Target quantity must be greater than zero", 400);
  }

  const target = new Prisma.Decimal(targetQuantity);

  // 2. Validate the dates
  const batchDeadline = new Date(deadline);
  const batchPickupDate = new Date(pickupDate);

  if (
    !deadline ||
    !pickupDate ||
    Number.isNaN(batchDeadline.getTime()) ||
    Number.isNaN(batchPickupDate.getTime())
  ) {
    throw createError("Valid deadline and pickup date are required", 400);
  }

  const now = new Date();
  const twentyFourHours = 24 * 60 * 60 * 1000;

  if (batchDeadline <= now) {
    throw createError("Batch deadline must be in the future", 400);
  }

  if (batchPickupDate <= batchDeadline + twentyFourHours) {
    throw createError(
      "Pickup date must be at least 24 hours after the deadline",
      400
    );
  }

  // 3. Run related database operations in one transaction
  return await prisma.$transaction(
    async (tx) => {
      // Find the produce listing
      const listing = await tx.produceListing.findUnique({
        where: { id: listingId },
      });

      if (!listing) {
        throw createError("Produce listing not found", 404);
      }

      // Confirm supplier ownership
      if (listing.supplierId !== supplierId) {
        throw createError(
          "You are not authorized to create a batch from this listing",
          403
        );
      }

      if (listing.status !== "ACTIVE") {
        throw createError("This produce listing is not active", 400);
      }

      // Confirm delivery zone
      const zone = await tx.zone.findUnique({
        where: { id: zoneId },
      });

      if (!zone || !zone.isActive) {
        throw createError("Delivery zone not found or inactive", 404);
      }

      // 4. Check remaining listing quantity
      const remainingQuantity = listing.quantityAvailable.minus(
        listing.allocatedQuantity
      );

      if (target.gt(remainingQuantity)) {
        throw createError(
          `Only ${remainingQuantity.toString()} units are available`,
          400
        );
      }

      // 5. Use batch price or fall back to listing price
      const batchPrice =
        pricePerUnit === undefined || pricePerUnit === null
          ? listing.pricePerUnit
          : new Prisma.Decimal(pricePerUnit);

      if (!batchPrice.isFinite() || batchPrice.lte(0)) {
        throw createError("Price per unit must be greater than zero", 400);
      }

      // 6. Update allocated quantity safely
      const newAllocatedQuantity =
        listing.allocatedQuantity.plus(target);

      const isSoldOut = newAllocatedQuantity.gte(
        listing.quantityAvailable
      );

      const allocation = await tx.produceListing.updateMany({
        where: {
          id: listingId,
          supplierId,
          status: "ACTIVE",
          allocatedQuantity: listing.allocatedQuantity,
        },
        data: {
          allocatedQuantity: { increment: target },
          ...(isSoldOut ? { status: "SOLD_OUT" } : {}),
        },
      });

      if (allocation.count === 0) {
        throw createError(
          "Listing availability changed. Please try again",
          409
        );
      }

      // 7. Create the batch
      const batch = await tx.batch.create({
        data: {
          listingId,
          zoneId,
          targetQuantity: target,
          pricePerUnit: batchPrice,
          deadline: batchDeadline,
          pickupDate: batchPickupDate,
        },
        include: {
          listing: true,
          zone: true,
        },
      });

// 8. Record initial batch status
      await tx.statusEvent.create({
        data: {
          batchId: batch.id,
          previousStatus: null,
          newStatus: "OPEN",
          note: "Batch created",
          changedById: supplierId,
        },
      });

      return batch;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
};



export const getBatches = async ({ zoneId, produceName }) => {
  const where = {
    status: {
      in: ["OPEN", "POOLED"],
    },
  };

  if (zoneId) {
    where.zoneId = zoneId;
  }

  if (produceName) {
    where.listing = {
      produceName,
    };
  }

  const batches = await prisma.batch.findMany({
    where,
    include: {
      listing: true,
      zone: true,
    },
    orderBy: {
      deadline: "asc",
    },
  });

  return batches;
};



export const getBatchById = async (batchId) => {
  const batch = await prisma.batch.findUnique({
    where: {
      id: batchId,
    },
    include: {
      listing: true,
      zone: true,
    },
  });

  if (!batch) {
    throw createError("Batch not found", 404);
  }

  return batch;
};



export const getSupplierBatches = async (supplierId) => {
  const batches = await prisma.batch.findMany({
    where: {
      listing: {
        supplierId,
      },
    },
    include: {
      listing: true,
      zone: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return batches;
};



export const updateBatch = async (batchId, supplierId, updates) => {
  const allowedFields = [
    "zoneId",
    "pricePerUnit",
    "deadline",
    "pickupDate",
  ];

  const suppliedFields = Object.keys(updates);

  if (
    suppliedFields.length === 0 ||
    suppliedFields.some((field) => !allowedFields.includes(field))
  ) {
    throw createError("Invalid or empty batch update fields", 400);
  }

  return await prisma.$transaction(async (tx) => {
    const batch = await tx.batch.findUnique({
      where: { id: batchId },
      include: {
        listing: true,
      },
    });

    if (!batch) {
      throw createError("Batch not found", 404);
    }

    if (batch.listing.supplierId !== supplierId) {
      throw createError("You are not authorized to update this batch", 403);
    }

    if (batch.status !== "OPEN") {
      throw createError("Only open batches can be updated", 400);
    }

    if (batch.reservedQuantity.gt(0)) {
      throw createError(
        "This batch cannot be updated because buyers have already made reservations",
        400
      );
    }

    const data = {};

    if (updates.zoneId !== undefined) {
      const zone = await tx.zone.findUnique({
        where: { id: updates.zoneId },
      });

      if (!zone || !zone.isActive) {
        throw createError("Delivery zone not found or inactive", 404);
      }

      data.zoneId = updates.zoneId;
    }

    if (updates.pricePerUnit !== undefined) {
      const price = Number(updates.pricePerUnit);

      if (!Number.isFinite(price) || price <= 0) {
        throw createError("Price per unit must be greater than zero", 400);
      }

      data.pricePerUnit = new Prisma.Decimal(price);
    }

    const deadline =
      updates.deadline !== undefined
        ? new Date(updates.deadline)
        : batch.deadline;

    const pickupDate =
      updates.pickupDate !== undefined
        ? new Date(updates.pickupDate)
        : batch.pickupDate;

    if (
      (updates.deadline !== undefined &&
        Number.isNaN(deadline.getTime())) ||
      (updates.pickupDate !== undefined &&
        Number.isNaN(pickupDate.getTime()))
    ) {
      throw createError("Invalid deadline or pickup date", 400);
    }

    if (updates.deadline !== undefined && deadline <= new Date()) {
      throw createError("Batch deadline must be in the future", 400);
    }

    if (pickupDate <= new Date(deadline.getTime() + 24 * 60 * 60 * 1000)) {
      throw createError(
        "Pickup date must be at least 24 hours after the deadline",
        400
      );
    }

    if (updates.deadline !== undefined) {
      data.deadline = deadline;
    }

    if (updates.pickupDate !== undefined) {
      data.pickupDate = pickupDate;
    }

    return await tx.batch.update({
      where: { id: batchId },
      data,
      include: {
        listing: true,
        zone: true,
      },
    });
  });
};


export const pauseBatchReservations = async (batchId, supplierId) => {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: {
      listing: true,
    },
  });

  if (!batch) {
    throw createError("Batch not found", 404);
  }

  if (batch.listing.supplierId !== supplierId) {
    throw createError(
      "You are not authorized to manage this batch",
      403
    );
  }

  if (!["OPEN", "POOLED"].includes(batch.status)) {
    throw createError(
      "Reservations cannot be paused for this batch",
      400
    );
  }

  if (batch.reservationsPaused) {
    throw createError("Reservations are already paused", 400);
  }

  return await prisma.batch.update({
    where: { id: batchId },
    data: {
      reservationsPaused: true,
    },
  });
};

export const resumeBatchReservations = async (batchId, supplierId) => {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: {
      listing: true,
    },
  });

  if (!batch) {
    throw createError("Batch not found", 404);
  }

  if (batch.listing.supplierId !== supplierId) {
    throw createError(
      "You are not authorized to manage this batch",
      403
    );
  }

  if (!["OPEN", "POOLED"].includes(batch.status)) {
    throw createError(
      "Reservations cannot be resumed for this batch",
      400
    );
  }

  if (!batch.reservationsPaused) {
    throw createError("Reservations are not paused", 400);
  }

  return await prisma.batch.update({
    where: { id: batchId },
    data: {
      reservationsPaused: false,
    },
  });
};


export const confirmBatchSupply = async ({
  batchId,
  supplierId,
  confirmedQuantity,
}) => {
  if (
    confirmedQuantity === undefined ||
    !Number.isFinite(Number(confirmedQuantity)) ||
    Number(confirmedQuantity) <= 0
  ) {
    throw createError(
      "Confirmed quantity must be greater than zero",
      400
    );
  }

  const confirmed = new Prisma.Decimal(confirmedQuantity);

  return await prisma.$transaction(async (tx) => {
    const batch = await tx.batch.findUnique({
      where: { id: batchId },
      include: {
        listing: true,
      },
    });

    if (!batch) {
      throw createError("Batch not found", 404);
    }

    if (batch.listing.supplierId !== supplierId) {
      throw createError(
        "You are not authorized to confirm this batch",
        403
      );
    }

    if (batch.status !== "POOLED") {
      throw createError(
        "Only pooled batches can have their supply confirmed",
        400
      );
    }

    if (batch.supplierConfirmedAt) {
      throw createError(
        "Supply has already been confirmed for this batch",
        400
      );
    }

    // Confirmed quantity must be within 10% of reserved quantity.
    const minimumQuantity = batch.reservedQuantity.mul(
      new Prisma.Decimal("0.9")
    );

    const maximumQuantity = batch.reservedQuantity.mul(
      new Prisma.Decimal("1.1")
    );

    if (
      confirmed.lt(minimumQuantity) ||
      confirmed.gt(maximumQuantity)
    ) {
      throw createError(
        "Confirmed quantity must be within 10% of the reserved quantity",
        400
      );
    }

    const updated = await tx.batch.updateMany({
      where: {
        id: batchId,
        status: "POOLED",
        supplierConfirmedAt: null,
      },
      data: {
        confirmedQuantity: confirmed,
        supplierConfirmedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      throw createError(
        "Batch supply confirmation has already changed. Please try again",
        409
      );
    }

    return await tx.batch.findUnique({
      where: { id: batchId },
      include: {
        listing: true,
        zone: true,
      },
    });
  });
};
