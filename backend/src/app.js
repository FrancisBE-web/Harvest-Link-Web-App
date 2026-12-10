import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { fileURLToPath } from "node:url";
import authRouter from "./routes/auth.routes.js";

const app = express();

// Security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

const frontendDirectory = fileURLToPath(new URL("../../frontend/", import.meta.url));
app.use(express.static(frontendDirectory));
app.use("/api/auth", authRouter);

// Test route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HarvestLink API is running",
  });
});

export default app;