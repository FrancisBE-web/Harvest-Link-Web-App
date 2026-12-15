import { Router } from "express";
import {
  createProduceListing,
  deactivateProduceListing,
  getProduceListing,
  getMyProduceListings,
  getProduceListings,
  updateProduceListing,
} from "./produce.controllers.js";
import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const produceRouter = Router();

produceRouter.post(
  "/",
  authenticateToken,
  requireRole("SUPPLIER"),
  createProduceListing,
);
produceRouter.get("/", getProduceListings);
produceRouter.get(
  "/mine",
  authenticateToken,
  requireRole("SUPPLIER"),
  getMyProduceListings,
);
produceRouter.get(
  "/my-listings",
  authenticateToken,
  requireRole("SUPPLIER"),
  getMyProduceListings,
);
produceRouter.patch(
  "/:listingId/deactivate",
  authenticateToken,
  requireRole("SUPPLIER"),
  deactivateProduceListing,
);
produceRouter.get("/:listingId", getProduceListing);
produceRouter.patch(
  "/:listingId",
  authenticateToken,
  requireRole("SUPPLIER"),
  updateProduceListing,
);

export default produceRouter;
