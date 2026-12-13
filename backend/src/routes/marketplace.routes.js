import { Router } from "express";
import {
  getAvailableBatch,
  getAvailableBatches,
} from "../controllers/marketplace.controllers.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const marketplaceRouter = Router();

marketplaceRouter.get(
  "/batches",
  authenticateToken,
  requireRole("BUYER"),
  getAvailableBatches,
);
marketplaceRouter.get(
  "/batches/:batchId",
  authenticateToken,
  requireRole("BUYER"),
  getAvailableBatch,
);

export default marketplaceRouter;
