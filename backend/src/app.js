import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { fileURLToPath } from "node:url";

// Your routes (from feature/orders)
import ordersRoutes from './modules/orders/orders.routes.js';
import coordinatorRoutes from './modules/coordinator/coordinator.routes.js';

// Dev routes
import authRouter from "./modules/auth/auth.routes.js";
import userRouter from "./modules/users/user.routes.js";
import zoneRouter from "./modules/zones/zone.routes.js";
import produceRouter from "./modules/produce/produce.routes.js";
import marketplaceRouter from "./modules/marketplace/marketplace.routes.js";
import batchRoutes from "./modules/batches/batch.routes.js";
import reservationRoutes from "./modules/reservations/reservation.routes.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Frontend static (from dev)
const frontendDirectory = fileURLToPath(new URL("../../frontend/", import.meta.url));
app.use(express.static(frontendDirectory));

// Dev routes
app.use("/api/auth", authRouter);
app.use("/api/users", userRouter);
app.use("/api/zones", zoneRouter);
app.use("/api/produce", produceRouter);
app.use("/api/marketplace", marketplaceRouter);

// Your routes
app.use('/api/orders', ordersRoutes);
app.use('/api/coordinator', coordinatorRoutes);

// Batch + Reservation (from dev) - keep on /api, NOT on /api/produce
// otherwise it would clash with produceRouter above
app.use("/api", batchRoutes);
app.use("/api", reservationRoutes);

// Test route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

// 404 - must be AFTER all routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler - must be LAST
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

export default app;