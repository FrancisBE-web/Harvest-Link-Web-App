import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import batchRoutes from "./modules/batches/batch.routes.js";
import reservationRoutes from "./modules/reservations/reservation.routes.js";

const app = express();

// Security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Test route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

app.use("/api", batchRoutes);
app.use("/api", reservationRoutes);

export default app;