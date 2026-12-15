import { Router } from "express";
import { getZones } from "../controllers/zone.controllers.js";

const zoneRouter = Router();

zoneRouter.get("/", getZones);

export default zoneRouter;
