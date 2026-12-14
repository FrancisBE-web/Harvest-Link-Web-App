import { createBatch } from "./batch.services.js";

export const createBatchController = async (req, res, next) => {
  try {
    const { listingId } = req.params;

    const {
      zoneId,
      targetQuantity,
      pricePerUnit,
      deadline,
      pickupDate,
    } = req.body;

    // The supplier ID comes from the authenticated user
    const supplierId = req.user.id;

    const batch = await createBatch({
      listingId,
      supplierId,
      zoneId,
      targetQuantity,
      pricePerUnit,
      deadline,
      pickupDate,
    });

    return res.status(201).json({
      success: true,
      message: "Batch created successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};