import prisma from "./src/config/prisma.js";

try {
  await prisma.$connect();

  console.log("HarvestLink database connected successfully!");

  const zoneCount = await prisma.zone.count();

  console.log("Current number of zones:", zoneCount);
} catch (error) {
  console.error("Database connection failed:", error);
} finally {
  await prisma.$disconnect();
}