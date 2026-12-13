import { Router } from "express";
import {
  createProduceListing,
  getProduceListing,
  getProduceListings,
  updateProduceListing,
} from "../controllers/produce.controllers.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const produceRouter = Router();

produceRouter.post(
  "/",
  authenticateToken,
  requireRole("SUPPLIER"),
  createProduceListing,
);
produceRouter.get("/", getProduceListings);
produceRouter.get("/:listingId", getProduceListing);
produceRouter.patch(
  "/:listingId",
  authenticateToken,
  requireRole("SUPPLIER"),
  updateProduceListing,
);

export default produceRouter;
