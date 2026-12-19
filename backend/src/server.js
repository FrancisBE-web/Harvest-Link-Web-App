import "dotenv/config";
import app from "./app.js";
import prisma from "./config/prisma.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        // Connect to PostgreSQL
        await prisma.$connect();
        console.log("Database connected successfully");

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
  
