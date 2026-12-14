import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import ordersRoutes from './modules/orders/orders.routes.js';
import coordinatorRoutes from './modules/coordinator/coordinator.routes.js';
import batchRoutes from './modules/batches/batch.routes.js'; // <- THEIR ROUTE, now imported

const app = express();

// Security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// --- ALL API ROUTES MUST BE HERE, BEFORE 404 ---
app.use('/api/orders', ordersRoutes);
app.use('/api/coordinator', coordinatorRoutes);
app.use("/api/produce", batchRoutes); // <- MOVED UP HERE

// Test route - keep /api/health (your team uses /api prefix)
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

app.use("/api/produce", batchRoutes);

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