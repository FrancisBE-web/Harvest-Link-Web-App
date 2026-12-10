import bcrypt from "bcryptjs";
import Joi from "joi";
import jwt from "jsonwebtoken";
import userModel from "../models/user.models.js";

const signupSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required(),
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid("BUYER", "SUPPLIER").required(),
  zoneId: Joi.string().guid().allow(null),
});

export async function signup(req, res) {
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

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication is not configured",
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

  const token = jwt.sign(
    { role: user.role },
    jwtSecret,
    { subject: user.id, expiresIn: "1h" },
  );

  return res.status(201).json({
    success: true,
    data: { user, token },
  });
}
