import {
  createBatch,
  getBatches,
  getBatchById,
  getSupplierBatches,
  updateBatch,
  pauseBatchReservations,
  resumeBatchReservations,
  confirmBatchSupply,
} from "./batch.services.js";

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



export const getBatchesController = async (req, res, next) => {
  try {
    const { zoneId, produceName } = req.query;

    const batches = await getBatches({
      zoneId,
      produceName,
    });

    return res.status(200).json({
      success: true,
      message: "Batches retrieved successfully",
      data: batches,
    });
  } catch (error) {
    next(error);
  }
};


export const getBatchByIdController = async (req, res, next) => {
  try {
    const { batchId } = req.params;

    const batch = await getBatchById(batchId);

    return res.status(200).json({
      success: true,
      message: "Batch retrieved successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};


export const getSupplierBatchesController = async (req, res, next) => {
  try {
    const supplierId = req.user.id;

    const batches = await getSupplierBatches(supplierId);

    return res.status(200).json({
      success: true,
      message: "Your batches retrieved successfully",
      data: batches,
    });
  } catch (error) {
    next(error);
  }
};



export const updateBatchController = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const supplierId = req.user.id;

    const batch = await updateBatch(
      batchId,
      supplierId,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Batch updated successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};



export const pauseBatchController = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const supplierId = req.user.id;

    const batch = await pauseBatchReservations(batchId, supplierId);

    return res.status(200).json({
      success: true,
      message: "Batch reservations paused successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};

export const resumeBatchController = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const supplierId = req.user.id;

    const batch = await resumeBatchReservations(batchId, supplierId);

    return res.status(200).json({
      success: true,
      message: "Batch reservations resumed successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};



export const confirmBatchSupplyController = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    const supplierId = req.user.id;
    const { confirmedQuantity } = req.body;

    const batch = await confirmBatchSupply({
      batchId,
      supplierId,
      confirmedQuantity,
    });

    return res.status(200).json({
      success: true,
      message: "Batch supply confirmed successfully",
      data: batch,
    });
  } catch (error) {
    next(error);
  }
};