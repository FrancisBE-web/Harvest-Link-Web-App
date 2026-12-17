import prisma from "../../config/prisma.js";

const listingSelect = {
  id: true,
  supplierId: true,
  produceName: true,
  description: true,
  quantityAvailable: true,
  allocatedQuantity: true,
  unit: true,
  pricePerUnit: true,
  harvestDate: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  supplier: {
    select: {
      id: true,
      fullName: true,
      businessName: true,
      zone: { select: { id: true, name: true } },
    },
  },
};

export function createListingRecord(supplierId, listingData) {
  return prisma.produceListing.create({
    data: {
      ...listingData,
      supplierId,
    },
    select: listingSelect,
  });
}

export function findActiveListings({ produceName, zoneId }) {
  return prisma.produceListing.findMany({
    where: {
      status: "ACTIVE",
      ...(produceName ? { produceName } : {}),
      ...(zoneId ? { supplier: { zoneId } } : {}),
    },
    select: listingSelect,
    orderBy: { createdAt: "desc" },
  });
}

export function findSupplierListings(supplierId, { produceName, status }) {
  return prisma.produceListing.findMany({
    where: {
      supplierId,
      ...(produceName ? { produceName } : {}),
      ...(status ? { status } : {}),
    },
    select: listingSelect,
    orderBy: { createdAt: "desc" },
  });
}

export function findActiveListingById(listingId) {
  return prisma.produceListing.findFirst({
    where: { id: listingId, status: "ACTIVE" },
    select: listingSelect,
  });
}

export function findListingForSupplierAction(listingId) {
  return prisma.produceListing.findUnique({
    where: { id: listingId },
    select: { id: true, supplierId: true, status: true },
  });
}

export function updateListingRecord(listingId, listingData) {
  return prisma.produceListing.update({
    where: { id: listingId },
    data: listingData,
    select: listingSelect,
  });
}

export function deactivateListingRecord(listingId) {
  return prisma.produceListing.update({
    where: { id: listingId },
    data: { status: "INACTIVE" },
    select: listingSelect,
  });
}