import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { fileURLToPath } from "node:url";

// Orders and coordinator routes
import ordersRoutes from "./modules/orders/orders.routes.js";
import coordinatorRoutes from "./modules/coordinator/coordinator.routes.js";

// Authentication and application routes
import authRouter from "./modules/auth/auth.routes.js";
import userRouter from "./modules/users/user.routes.js";
import zoneRouter from "./modules/zones/zone.routes.js";
import produceRouter from "./modules/produce/produce.routes.js";
import marketplaceRouter from "./modules/marketplace/marketplace.routes.js";
import batchRoutes from "./modules/batches/batch.routes.js";
import reservationRoutes from "./modules/reservations/reservation.routes.js";

const app = express();

app.use(helmet());
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://harvest-link-web-app.vercel.app",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());
app.use(morgan("dev"));

// Frontend static files
const frontendDirectory = fileURLToPath(
  new URL("../../frontend/", import.meta.url)
);
app.use(express.static(frontendDirectory));

// Authentication and application routes
app.use("/api/auth", authRouter);
app.use("/api/users", userRouter);
app.use("/api/zones", zoneRouter);
app.use("/api/produce", produceRouter);
app.use("/api/marketplace", marketplaceRouter);
app.use("/api", batchRoutes);
app.use("/api", reservationRoutes);

// Orders and coordinator routes
app.use("/api/orders", ordersRoutes);
app.use("/api/coordinator", coordinatorRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

// 404 handler - must be after all routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler - must be last
app.use((err, req, res, next) => {
  console.error(err);

  const statusCode = err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: statusCode === 500
      ? "Internal server error"
      : err.message,
  });
});

export default app;