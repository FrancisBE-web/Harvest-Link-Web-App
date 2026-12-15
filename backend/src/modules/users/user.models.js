import prisma from "../../config/prisma.js";

const profileSelect = {
  id: true,
  fullName: true,
  businessName: true,
  phoneNumber: true,
  role: true,
  isActive: true,
  phoneVerifiedAt: true,
  zoneId: true,
  zone: {
    select: {
      id: true,
      name: true,
      description: true,
    },
  },
  createdAt: true,
  updatedAt: true,
};

const userModel = {
  findCredentialsByPhoneNumber(phoneNumber) {
    return prisma.user.findUnique({
      where: { phoneNumber },
      select: {
        id: true,
        phoneNumber: true,
        passwordHash: true,
        role: true,
        isActive: true,
        phoneVerifiedAt: true,
      },
    });
  },

  findCredentialsById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
      },
    });
  },

  create({ fullName, businessName, phoneNumber, passwordHash, role, zoneId }) {
    return prisma.user.create({
      data: {
        fullName,
        businessName,
        phoneNumber,
        passwordHash,
        role,
        zoneId,
      },
      select: profileSelect,
    });
  },

  findProfileById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: profileSelect,
    });
  },

  updateProfile(id, { fullName, businessName, phoneNumber, zoneId }) {
    const data = {};

    if (fullName !== undefined) data.fullName = fullName;
    if (businessName !== undefined) data.businessName = businessName;
    if (phoneNumber !== undefined) data.phoneNumber = phoneNumber;
    if (zoneId !== undefined) data.zoneId = zoneId;

    return prisma.user.update({
      where: { id },
      data,
      select: profileSelect,
    });
  },

  markPhoneVerified(id) {
    return prisma.user.update({
      where: { id },
      data: { phoneVerifiedAt: new Date() },
      select: profileSelect,
    });
  },

  updatePassword(id, passwordHash) {
    return prisma.user.update({
      where: { id },
      data: { passwordHash },
      select: profileSelect,
    });
  },
};

export default userModel;