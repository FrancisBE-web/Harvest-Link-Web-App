import express from "express";
import { createBatchController } from "./batch.controller.js";

const router = express.Router();

// POST /api/produce/:listingId/batches
router.post("/:listingId/batches", createBatchController);

export default router;