import { findActiveZones } from "./zone.service.js";

export async function getZones(req, res) {
  const zones = await findActiveZones();

  return res.status(200).json({
    success: true,
    data: { zones },
  });
}
