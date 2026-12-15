import prisma from "../../config/prisma.js";

export async function getZones(req, res) {
  const zones = await prisma.zone.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
    },
    orderBy: { name: "asc" },
  });

  return res.status(200).json({
    success: true,
    data: { zones },
  });
}
