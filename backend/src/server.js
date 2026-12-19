import "dotenv/config";
import app from "./app.js";
import prisma from "./config/prisma.js";
import { checkDeadlines } from "./modules/jobs/batchDeadline.job.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to PostgreSQL
    await prisma.$connect();
    console.log("Database connected successfully");

    // Run deadline check once on startup
    checkDeadlines().catch((error) => {
      console.error("[JOB] Initial check failed:", error.message);
    });

    // Run deadline check every hour
    setInterval(async () => {
      try {
        await checkDeadlines();
      } catch (error) {
        console.error("[JOB] checkDeadlines failed:", error.message);
      }
    }, 60 * 60 * 1000);

    // Start the server
    app.listen(PORT, () => {
      console.log(`HarvestLink server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();