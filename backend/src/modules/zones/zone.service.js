import prisma from "../../config/prisma.js";

export function findActiveZones() {
  return prisma.zone.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
    },
    orderBy: { name: "asc" },
  });
}