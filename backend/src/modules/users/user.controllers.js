import bcrypt from "bcryptjs";
import Joi from "joi";
import userModel from "./user.models.js";
import prisma from "../../config/prisma.js";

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
