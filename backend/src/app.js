import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import ordersRoutes from './modules/orders/orders.routes.js';
import coordinatorRoutes from './modules/coordinator/coordinator.routes.js';

const app = express();

// Security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));
app.use('/api/orders', ordersRoutes);
app.use('/api/coordinator', coordinatorRoutes);

// Test route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

export default app;