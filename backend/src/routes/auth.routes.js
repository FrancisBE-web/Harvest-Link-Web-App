import { Router } from "express";
import { signup } from "../controllers/user.controllers.js";

const authRouter = Router();

authRouter.post("/signup", signup);

export default authRouter;
