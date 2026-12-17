import { Router } from "express";
import {
  getAvailableBatch,
  getAvailableBatches,
} from "./marketplace.controllers.js";
import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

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
