import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { fileURLToPath } from "node:url";
import authRouter from "./modules/auth/auth.routes.js";
import userRouter from "./modules/users/user.routes.js";
import zoneRouter from "./modules/zones/zone.routes.js";
import produceRouter from "./modules/produce/produce.routes.js";
import marketplaceRouter from "./modules/marketplace/marketplace.routes.js";

import batchRoutes from "./modules/batches/batch.routes.js";
import reservationRoutes from "./modules/reservations/reservation.routes.js";

const app = express();

// Security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

const frontendDirectory = fileURLToPath(new URL("../../frontend/", import.meta.url));
app.use(express.static(frontendDirectory));
app.use("/api/auth", authRouter);
app.use("/api/users", userRouter);
app.use("/api/zones", zoneRouter);
app.use("/api/produce", produceRouter);
app.use("/api/marketplace", marketplaceRouter);
app.use("/api", batchRoutes);
app.use("/api", reservationRoutes);

// Test route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});



export default app;