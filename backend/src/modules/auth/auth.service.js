import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import prisma from "../../config/prisma.js";

const OTP_TTL_MINUTES = 10;

function createOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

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