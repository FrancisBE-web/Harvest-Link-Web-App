import express from "express";
import {
  confirmBatchSupplyController,
  createBatchController,
  getBatchByIdController,
  getBatchesController,
  getSupplierBatchesController,
  pauseBatchController,
  resumeBatchController,
  updateBatchController,
} from "./batch.controller.js";

import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const router = express.Router();

// Create batch
router.post(
  "/:listingId/batches",
  authenticateToken,
  requireRole("SUPPLIER"),
  createBatchController
);

// Get all batches
router.get("/batches", getBatchesController);

// Get batch by ID
router.get("/batches/:batchId", getBatchByIdController);

// Get supplier batches
router.get(
  "/supplier/batches",
  authenticateToken,
  requireRole("SUPPLIER"),
  getSupplierBatchesController
);

// Update batch
router.patch(
  "/batches/:batchId",
  authenticateToken,
  requireRole("SUPPLIER"),
  updateBatchController
);

// Pause reservations
router.patch(
  "/batches/:batchId/pause",
  authenticateToken,
  requireRole("SUPPLIER"),
  pauseBatchController
);

// Resume reservations
router.patch(
  "/batches/:batchId/resume",
  authenticateToken,
  requireRole("SUPPLIER"),
  resumeBatchController
);

// Confirm supply
router.patch(
  "/batches/:batchId/confirm-supply",
  authenticateToken,
  requireRole("SUPPLIER"),
  confirmBatchSupplyController
);

export default router;