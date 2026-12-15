import { Router } from "express";
import {
  getMyProfile,
  updateMyPassword,
  updateMyProfile,
} from "./user.controllers.js";
import { authenticateToken } from "../../middlewares/auth.middleware.js";

const userRouter = Router();

userRouter.get("/me", authenticateToken, getMyProfile);
userRouter.patch("/me", authenticateToken, updateMyProfile);
userRouter.patch("/me/password", authenticateToken, updateMyPassword);

export default userRouter;
