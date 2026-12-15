import bcrypt from "bcryptjs";
import Joi from "joi";
import jwt from "jsonwebtoken";
import userModel from "../models/user.models.js";
import prisma from "../config/prisma.js";
import crypto from "node:crypto";

const OTP_TTL_MINUTES = 10;
const RESET_TOKEN_TTL_MINUTES = 15;
const INVITATION_TTL_HOURS = 48;

function createOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashSecret(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function createAuthOtp(phoneNumber, purpose) {
  const code = createOtp();
  const user = await prisma.user.findUnique({
    where: { phoneNumber },
    select: { id: true },
  });
  if (!user) return null;

  await prisma.otpCode.updateMany({
    where: {
      userId: user.id,
      purpose,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { consumedAt: new Date() },
  });
  await prisma.otpCode.create({
    data: {
      userId: user.id,
      purpose,
      codeHash: await bcrypt.hash(code, 10),
      expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
    },
  });

  if (process.env.NODE_ENV !== "production") {
    console.log(`[HarvestLink OTP] ${phoneNumber}: ${code}`);
  }

  return code;
}

async function getValidOtp(phoneNumber, purpose, code) {
  const user = await prisma.user.findUnique({
    where: { phoneNumber },
    select: { id: true },
  });
  if (!user) return null;

  const otp = await prisma.otpCode.findFirst({
    where: {
      userId: user.id,
      purpose,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!otp || otp.attempts >= 5) return null;

  const matches = await bcrypt.compare(code, otp.codeHash);
  if (!matches) {
    await prisma.otpCode.update({
      where: { id: otp.id },
      data: { attempts: { increment: 1 } },
    });
    return null;
  }

  return otp;
}

const signupSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required(),
  businessName: Joi.string().trim().max(150).allow(null, ""),
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid("BUYER", "SUPPLIER").required(),
  zoneId: Joi.string().guid().allow(null),
});

const loginSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  password: Joi.string().min(8).max(72).required(),
});

const phoneSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
});

const verifyPhoneSchema = phoneSchema.concat(
  Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }),
);

const verifyResetOtpSchema = verifyPhoneSchema;

const resetPasswordSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  resetToken: Joi.string().required(),
  password: Joi.string().min(8).max(72).required(),
});

const acceptInviteSchema = Joi.object({
  token: Joi.string().required(),
  fullName: Joi.string().trim().min(2).max(100).required(),
  businessName: Joi.string().trim().max(150).allow(null, ""),
  password: Joi.string().min(8).max(72).required(),
  zoneId: Joi.string().guid().allow(null),
});

const createInvitationSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
}).unknown(false);

const updateProfileSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100),
  businessName: Joi.string().trim().max(150).allow(null, ""),
  zoneId: Joi.string().guid().allow(null),
})
  .or("fullName", "businessName", "zoneId")
  .unknown(false);

const updateMyPasswordSchema = Joi.object({
  currentPassword: Joi.string().min(8).max(72).required(),
  newPassword: Joi.string().min(8).max(72).required(),
})
  .with("currentPassword", "newPassword")
  .unknown(false);

export async function register(req, res) {
  const { error, value } = signupSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  if (Buffer.byteLength(value.password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must not exceed 72 bytes",
    });
  }

  const existingUser = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber,
  );
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "Phone number is already registered",
    });
  }

  const passwordHash = await bcrypt.hash(value.password, 12);
  let user;

  try {
    user = await userModel.create({
      fullName: value.fullName,
      businessName: value.businessName ?? null,
      phoneNumber: value.phoneNumber,
      passwordHash,
      role: value.role,
      zoneId: value.zoneId,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Phone number is already registered",
      });
    }
    throw error;
  }

  await createAuthOtp(value.phoneNumber, "PHONE_VERIFICATION");

  return res.status(201).json({
    success: true,
    message: "Registration successful. Verify the phone number with the OTP.",
    data: { user },
  });
}

export const signup = register;

export async function getMyProfile(req, res) {
  const user = await userModel.findProfileById(req.user.id);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User profile not found",
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      message: "User account is inactive",
    });
  }

  return res.status(200).json({
    success: true,
    data: { user },
  });
}

export async function updateMyProfile(req, res) {
  const { error, value } = updateProfileSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  if (value.zoneId) {
    const zone = await prisma.zone.findFirst({
      where: { id: value.zoneId, isActive: true },
      select: { id: true },
    });

    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Active delivery zone not found",
      });
    }
  }

  let user;
  try {
    user = await userModel.updateProfile(req.user.id, value);
  } catch (updateError) {
    if (updateError?.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      });
    }
    throw updateError;
  }

  return res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    data: { user },
  });
}

export async function updateMyPassword(req, res) {
  const { error, value } = updateMyPasswordSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  if (
    Buffer.byteLength(value.currentPassword, "utf8") > 72 ||
    Buffer.byteLength(value.newPassword, "utf8") > 72
  ) {
    return res.status(400).json({
      success: false,
      message: "Passwords must not exceed 72 bytes",
    });
  }

  const credentials = await userModel.findCredentialsById(req.user.id);
  if (!credentials || !credentials.isActive) {
    return res.status(404).json({
      success: false,
      message: "Active user profile not found",
    });
  }

  const currentPasswordMatches = await bcrypt.compare(
    value.currentPassword,
    credentials.passwordHash,
  );
  if (!currentPasswordMatches) {
    return res.status(400).json({
      success: false,
      message: "Current password is incorrect",
    });
  }

  const passwordHash = await bcrypt.hash(value.newPassword, 12);
  await userModel.updatePassword(req.user.id, passwordHash);

  return res.status(200).json({
    success: true,
    message: "Password updated successfully",
  });
}

export async function login(req, res) {
  const { error, value } = loginSchema.validate(req.body);

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  if (Buffer.byteLength(value.password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must not exceed 72 bytes",
    });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication is not configured",
    });
  }

  const credentials = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber,
  );
  const passwordMatches =
    credentials &&
    (await bcrypt.compare(value.password, credentials.passwordHash));

  if (!credentials || !passwordMatches || !credentials.isActive) {
    return res.status(401).json({
      success: false,
      message: "Invalid phone number or password",
    });
  }

  if (!credentials.phoneVerifiedAt) {
    return res.status(403).json({
      success: false,
      message: "Phone number has not been verified",
    });
  }

  const user = await userModel.findProfileById(credentials.id);
  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Invalid phone number or password",
    });
  }

  const token = jwt.sign(
    { role: user.role },
    jwtSecret,
    { subject: user.id, expiresIn: "1h" },
  );

  return res.status(200).json({
    success: true,
    data: { user, token },
  });
}

export async function logout(req, res) {
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
}

export async function verifyPhone(req, res) {
  const { error, value } = verifyPhoneSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }

  const otp = await getValidOtp(value.phoneNumber, "PHONE_VERIFICATION", value.code);
  if (!otp) {
    return res.status(400).json({ success: false, message: "Invalid or expired OTP" });
  }

  const user = await userModel.findCredentialsByPhoneNumber(value.phoneNumber);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });
  await userModel.markPhoneVerified(user.id);

  return res.status(200).json({
    success: true,
    message: "Phone number verified successfully",
  });
}

export async function resendOtp(req, res) {
  const { error, value } = phoneSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }

  const user = await userModel.findCredentialsByPhoneNumber(value.phoneNumber);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }
  if (user.phoneVerifiedAt) {
    return res.status(409).json({ success: false, message: "Phone number is already verified" });
  }

  await createAuthOtp(value.phoneNumber, "PHONE_VERIFICATION");
  return res.status(200).json({
    success: true,
    message: "Verification OTP sent",
  });
}

export async function forgotPassword(req, res) {
  const { error, value } = phoneSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }

  const user = await userModel.findCredentialsByPhoneNumber(value.phoneNumber);
  if (user) {
    await createAuthOtp(value.phoneNumber, "PASSWORD_RESET");
  }

  return res.status(200).json({
    success: true,
    message: "If the phone number is registered, a password reset OTP was sent",
  });
}

export async function verifyResetOtp(req, res) {
  const { error, value } = verifyResetOtpSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }

  const otp = await getValidOtp(value.phoneNumber, "PASSWORD_RESET", value.code);
  if (!otp) {
    return res.status(400).json({ success: false, message: "Invalid or expired OTP" });
  }

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: {
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
    },
  });

  return res.status(200).json({
    success: true,
    data: { resetToken: value.code },
  });
}

export async function resetPassword(req, res) {
  const { error, value } = resetPasswordSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must not exceed 72 bytes",
    });
  }

  const otp = await getValidOtp(
    value.phoneNumber,
    "PASSWORD_RESET",
    value.resetToken,
  );
  if (!otp) {
    return res.status(400).json({ success: false, message: "Invalid or expired reset token" });
  }

  const user = await userModel.findCredentialsByPhoneNumber(value.phoneNumber);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  const passwordHash = await bcrypt.hash(value.password, 12);
  await userModel.updatePassword(user.id, passwordHash);
  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

  return res.status(200).json({
    success: true,
    message: "Password reset successfully",
  });
}

export async function acceptInvite(req, res) {
  const { error, value } = acceptInviteSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, message: error.details[0].message });
  }
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    return res.status(400).json({
      success: false,
      message: "Password must not exceed 72 bytes",
    });
  }

  const invitation = await prisma.coordinatorInvite.findFirst({
    where: { tokenHash: hashSecret(value.token) },
  });
  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    return res.status(400).json({ success: false, message: "Invalid or expired invitation" });
  }

  const existingUser = await userModel.findCredentialsByPhoneNumber(invitation.phoneNumber);
  if (existingUser) {
    return res.status(409).json({ success: false, message: "Phone number is already registered" });
  }

  const passwordHash = await bcrypt.hash(value.password, 12);
  let user;
  try {
    user = await userModel.create({
      fullName: value.fullName,
      businessName: value.businessName ?? null,
      phoneNumber: invitation.phoneNumber,
      passwordHash,
      role: "COORDINATOR",
      zoneId: value.zoneId ?? null,
    });
  } catch (inviteError) {
    if (inviteError?.code === "P2002") {
      return res.status(409).json({ success: false, message: "Phone number is already registered" });
    }
    throw inviteError;
  }

  await prisma.coordinatorInvite.update({
    where: { id: invitation.id },
    data: {
      acceptedAt: new Date(),
      acceptedUserId: user.id,
    },
  });
  await userModel.markPhoneVerified(user.id);

  return res.status(201).json({
    success: true,
    message: "Invitation accepted",
    data: { user },
  });
}

export async function createInvitation(req, res) {
  const { error, value } = createInvitationSchema.validate(req.body);
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  const existingUser = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber,
  );
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "Phone number is already registered",
    });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + INVITATION_TTL_HOURS * 60 * 60 * 1000);
  const existingInvitation = await prisma.coordinatorInvite.findFirst({
    where: { phoneNumber: value.phoneNumber },
    select: {
      id: true,
    },
  });
  const invitation = existingInvitation
    ? await prisma.coordinatorInvite.update({
        where: { id: existingInvitation.id },
        data: {
          tokenHash: hashSecret(token),
          expiresAt,
          acceptedAt: null,
          acceptedUserId: null,
        },
      })
    : await prisma.coordinatorInvite.create({
        data: {
          phoneNumber: value.phoneNumber,
          tokenHash: hashSecret(token),
          invitedById: req.user.id,
          expiresAt,
        },
      });

  return res.status(201).json({
    success: true,
    message: "Invitation created. Share the token with the invited user.",
    data: { invitation, token },
  });
}
