import { Router } from "express";
import {
  acceptInvite,
  forgotPassword,
  login,
  register,
  resendOtp,
  resetPassword,
  verifyPhone,
  verifyResetOtp,
} from "../controllers/user.controllers.js";

const authRouter = Router();

authRouter.post("/register", register);
authRouter.post("/signup", register);
authRouter.post("/login", login);
authRouter.post("/verify-phone", verifyPhone);
authRouter.post("/resend-otp", resendOtp);
authRouter.post("/forgot-password", forgotPassword);
authRouter.post("/verify-reset-otp", verifyResetOtp);
authRouter.post("/reset-password", resetPassword);
authRouter.post("/accept-invite", acceptInvite);

export default authRouter;
