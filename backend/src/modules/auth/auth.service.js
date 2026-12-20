import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import prisma from "../../config/prisma.js";
import userModel from "../users/user.models.js";

const OTP_TTL_MINUTES = 10;
const RESET_TOKEN_TTL_MINUTES = 15;
const INVITATION_TTL_HOURS = 48;

// =====================================
// SHARED HELPERS
// =====================================

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

function hashSecret(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function createOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

// =====================================
// OTP SERVICES
// =====================================

export async function createAuthOtp(phoneNumber, purpose) {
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

export async function getValidOtp(phoneNumber, purpose, code) {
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

// =====================================
// REGISTRATION
// =====================================

export async function registerUser(value) {
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    throw createError("Password must not exceed 72 bytes", 400);
  }

  const existingUser = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber
  );

  if (existingUser) {
    throw createError("Phone number is already registered", 409);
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
      throw createError("Phone number is already registered", 409);
    }

    throw error;
  }

  await createAuthOtp(value.phoneNumber, "PHONE_VERIFICATION");

  return user;
}

// =====================================
// LOGIN
// =====================================

export async function loginUser(value) {
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    throw createError("Password must not exceed 72 bytes", 400);
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw createError("Authentication is not configured", 500);
  }

  const credentials = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber
  );

  const passwordMatches =
    credentials &&
    (await bcrypt.compare(value.password, credentials.passwordHash));

  if (!credentials || !passwordMatches || !credentials.isActive) {
    throw createError("Invalid phone number or password", 401);
  }
  if (!credentials.phoneVerifiedAt) {
    throw createError("Phone number has not been verified", 403);
  }

  const user = await userModel.findProfileById(credentials.id);

  if (!user) {
    throw createError("Invalid phone number or password", 401);
  }

  const token = jwt.sign(
    { role: user.role },
    jwtSecret,
    { subject: user.id, expiresIn: "1h" }
  );

  return { user, token };
}

// =====================================
// PHONE VERIFICATION
// =====================================

export async function verifyPhoneNumber(phoneNumber, code) {
  const otp = await getValidOtp(
    phoneNumber,
    "PHONE_VERIFICATION",
    code
  );

  if (!otp) {
    throw createError("Invalid or expired OTP", 400);
  }

  const user = await userModel.findCredentialsByPhoneNumber(phoneNumber);

  if (!user) {
    throw createError("User not found", 404);
  }

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });

  await userModel.markPhoneVerified(user.id);
}

// =====================================
// RESEND OTP
// =====================================

export async function resendVerificationOtp(phoneNumber) {
  const user = await userModel.findCredentialsByPhoneNumber(phoneNumber);

  if (!user) {
    throw createError("User not found", 404);
  }

  if (user.phoneVerifiedAt) {
    throw createError("Phone number is already verified", 409);
  }

  await createAuthOtp(phoneNumber, "PHONE_VERIFICATION");
}

// =====================================
// FORGOT PASSWORD
// =====================================

export async function requestPasswordReset(phoneNumber) {
  const user = await userModel.findCredentialsByPhoneNumber(phoneNumber);

  if (user) {
    await createAuthOtp(phoneNumber, "PASSWORD_RESET");
  }
}

// =====================================
// VERIFY PASSWORD RESET OTP
// =====================================

export async function verifyPasswordResetOtp(phoneNumber, code) {
  const otp = await getValidOtp(
    phoneNumber,
    "PASSWORD_RESET",
    code
  );

  if (!otp) {
    throw createError("Invalid or expired OTP", 400);
  }

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: {
      expiresAt: new Date(
        Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000
      ),
    },
  });

  return { resetToken: code };
}

// =====================================
// RESET PASSWORD
// =====================================

export async function resetUserPassword(value) {
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    throw createError("Password must not exceed 72 bytes", 400);
  }

  const otp = await getValidOtp(
    value.phoneNumber,
    "PASSWORD_RESET",
    value.resetToken
  );

  if (!otp) {
    throw createError("Invalid or expired reset token", 400);
  }

  const user = await userModel.findCredentialsByPhoneNumber(
    value.phoneNumber
  );

  if (!user) {
    throw createError("User not found", 404);
  }

  const passwordHash = await bcrypt.hash(value.password, 12);

  await userModel.updatePassword(user.id, passwordHash);

  await prisma.otpCode.update({
    where: { id: otp.id },
    data: { consumedAt: new Date() },
  });
}

// =====================================
// ACCEPT COORDINATOR INVITATION
// =====================================

export async function acceptCoordinatorInvite(value) {
  if (Buffer.byteLength(value.password, "utf8") > 72) {
    throw createError("Password must not exceed 72 bytes", 400);
  }

  const invitation = await prisma.coordinatorInvite.findFirst({
    where: { tokenHash: hashSecret(value.token) },
  });

  if (
    !invitation ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    throw createError("Invalid or expired invitation", 400);
  }

  const existingUser = await userModel.findCredentialsByPhoneNumber(
    invitation.phoneNumber
  );

  if (existingUser) {
    throw createError("Phone number is already registered", 409);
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
  } catch (error) {
    if (error?.code === "P2002") {
      throw createError("Phone number is already registered", 409);
    }

    throw error;
  }

  await prisma.coordinatorInvite.update({
    where: { id: invitation.id },
    data: {
      acceptedAt: new Date(),
      acceptedUserId: user.id,
    },
  });

  await userModel.markPhoneVerified(user.id);

  return user;
}

// =====================================
// CREATE COORDINATOR INVITATION
// =====================================

export async function createCoordinatorInvite(phoneNumber, invitedById) {
  const existingUser = await userModel.findCredentialsByPhoneNumber(
    phoneNumber
  );

  if (existingUser) {
    throw createError("Phone number is already registered", 409);
  }

  const token = crypto.randomBytes(32).toString("hex");

  const expiresAt = new Date(
    Date.now() + INVITATION_TTL_HOURS * 60 * 60 * 1000
  );

  const existingInvitation = await prisma.coordinatorInvite.findFirst({
    where: { phoneNumber },
    select: { id: true },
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
          phoneNumber,
          tokenHash: hashSecret(token),
          invitedById,
          expiresAt,
        },
      });

  return { invitation, token };
}