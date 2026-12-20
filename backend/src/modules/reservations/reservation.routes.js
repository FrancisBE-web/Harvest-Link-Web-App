import express from "express";

import { createReservationController, getMyReservationsController,releaseReservationController,rolloverReservationController } from "./reservation.controller.js";

import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const router = express.Router();

router.post("/batches/:batchId/reservations",authenticateToken, requireRole("BUYER"),createReservationController);
router.get("/reservations/me",authenticateToken, requireRole("BUYER"),getMyReservationsController);
router.post("/reservations/:reservationId/rollover",authenticateToken, requireRole("BUYER"),rolloverReservationController);
router.post("/reservations/:reservationId/release",authenticateToken, requireRole("BUYER"),releaseReservationController);


export default router;