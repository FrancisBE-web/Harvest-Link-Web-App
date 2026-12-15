import express from "express";
import { createBatchController, getBatchByIdController, getBatchesController, getSupplierBatchesController, pauseBatchController, resumeBatchController, updateBatchController } from "./batch.controller.js";
import { authenticationToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const router = express.Router();

// POST /api/produce/:listingId/batches
router.post("/:listingId/batches", authenticationToken , requireRole("SUPPLIER"), createBatchController);
router.get("/batches", getBatchesController);
router.get("/batches/:batchId", getBatchByIdController);
router.get("/supplier/batches", authenticationToken, requireRole("SUPPLIER"), getSupplierBatchesController);
router.patch("/batches/:batchId", authenticationToken, requireRole("SUPPLIER"), updateBatchController);
router.patch("/batches/:batchId/pause", authenticationToken, requireRole("SUPPLIER"), pauseBatchController);
router.patch("/batches/:batchId/resume", authenticationToken, requireRole("SUPPLIER"), resumeBatchController);


export default router;