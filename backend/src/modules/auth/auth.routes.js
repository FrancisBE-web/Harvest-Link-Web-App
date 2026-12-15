import { Router } from "express";
import {
  acceptInvite,
  createInvitation,
  forgotPassword,
  login,
  logout,
  register,
  resendOtp,
  resetPassword,
  verifyPhone,
  verifyResetOtp,
} from "../controllers/user.controllers.js";
import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

const authRouter = Router();

authRouter.post("/register", register);
authRouter.post("/signup", register);
authRouter.post("/login", login);
authRouter.post("/logout", authenticateToken, logout);
authRouter.post("/verify-phone", verifyPhone);
authRouter.post("/resend-otp", resendOtp);
authRouter.post("/forgot-password", forgotPassword);
authRouter.post("/verify-reset-otp", verifyResetOtp);
authRouter.post("/reset-password", resetPassword);
authRouter.post("/accept-invite", acceptInvite);
authRouter.post(
  "/invitations",
  authenticateToken,
  requireRole("COORDINATOR"),
  createInvitation,
);

export default authRouter;
