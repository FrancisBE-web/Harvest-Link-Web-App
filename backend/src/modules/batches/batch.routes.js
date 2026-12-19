import express from "express";
import { confirmBatchSupplyController, createBatchController, getBatchByIdController, getBatchesController, getSupplierBatchesController, pauseBatchController, resumeBatchController, updateBatchController } from "./batch.controller.js";
import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const router = express.Router();

// POST /api/produce/:listingId/batches
router.post("/:listingId/batches", authenticateToken , requireRole("SUPPLIER"), createBatchController);
router.get("/batches", getBatchesController);
router.get("/batches/:batchId", getBatchByIdController);
router.get("/supplier/batches", authenticateToken, requireRole("SUPPLIER"), getSupplierBatchesController);
router.patch("/batches/:batchId", authenticateToken, requireRole("SUPPLIER"), updateBatchController);
router.patch("/batches/:batchId/pause", authenticateToken, requireRole("SUPPLIER"), pauseBatchController);
router.patch("/batches/:batchId/resume", authenticateToken, requireRole("SUPPLIER"), resumeBatchController);
router.patch("/batches/:batchId/confirm-supply", authenticateToken, requireRole("SUPPLIER"), confirmBatchSupplyController);


export default router;