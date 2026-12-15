import Joi from "joi";
import prisma from "../../config/prisma.js";

const produceNames = ["TOMATO", "PEPPER"];
const produceUnits = ["CRATE", "BAG", "KG"];

const createListingSchema = Joi.object({
  produceName: Joi.string().valid(...produceNames).required(),
  description: Joi.string().trim().max(1000).allow("", null),
  quantityAvailable: Joi.number().positive().precision(2).required(),
  unit: Joi.string().valid(...produceUnits).required(),
  pricePerUnit: Joi.number().positive().precision(2).required(),
  harvestDate: Joi.date().iso().allow(null),
}).unknown(false);

const updateListingSchema = Joi.object({
  description: Joi.string().trim().max(1000).allow("", null),
  quantityAvailable: Joi.number().positive().precision(2),
  pricePerUnit: Joi.number().positive().precision(2),
  harvestDate: Joi.date().iso().allow(null),
  status: Joi.string().valid("ACTIVE", "INACTIVE"),
})
  .min(1)
  .unknown(false);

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

function validateListingInput(schema, body, res) {
  const { error, value } = schema.validate(body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
    return null;
  }
  return value;
}

export async function createProduceListing(req, res) {
  const value = validateListingInput(createListingSchema, req.body, res);
  if (!value) return;

  const listing = await prisma.produceListing.create({
    data: {
      ...value,
      supplierId: req.user.id,
    },
    select: listingSelect,
  });

  return res.status(201).json({
    success: true,
    message: "Produce listing created successfully",
    data: { listing },
  });
}

export async function getProduceListings(req, res) {
  const filtersSchema = Joi.object({
    produceName: Joi.string().valid(...produceNames),
    zoneId: Joi.string().guid(),
  }).unknown(false);
  const { error, value } = filtersSchema.validate(req.query);
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  const listings = await prisma.produceListing.findMany({
    where: {
      status: "ACTIVE",
      ...(value.produceName ? { produceName: value.produceName } : {}),
      ...(value.zoneId ? { supplier: { zoneId: value.zoneId } } : {}),
    },
    select: listingSelect,
    orderBy: { createdAt: "desc" },
  });

  return res.status(200).json({
    success: true,
    data: { listings },
  });
}

export async function getMyProduceListings(req, res) {
  const filtersSchema = Joi.object({
    produceName: Joi.string().valid(...produceNames),
    status: Joi.string().valid("ACTIVE", "INACTIVE", "SOLD_OUT"),
  }).unknown(false);
  const { error, value } = filtersSchema.validate(req.query);
  if (error) {
    return res.status(400).json({
      success: false,
      message: error.details[0].message,
    });
  }

  const listings = await prisma.produceListing.findMany({
    where: {
      supplierId: req.user.id,
      ...(value.produceName ? { produceName: value.produceName } : {}),
      ...(value.status ? { status: value.status } : {}),
    },
    select: listingSelect,
    orderBy: { createdAt: "desc" },
  });

  return res.status(200).json({
    success: true,
    data: { listings },
  });
}

export async function getProduceListing(req, res) {
  const listing = await prisma.produceListing.findFirst({
    where: { id: req.params.listingId, status: "ACTIVE" },
    select: listingSelect,
  });

  if (!listing) {
    return res.status(404).json({
      success: false,
      message: "Active produce listing not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: { listing },
  });
}

export async function updateProduceListing(req, res) {
  const value = validateListingInput(updateListingSchema, req.body, res);
  if (!value) return;

  const existingListing = await prisma.produceListing.findUnique({
    where: { id: req.params.listingId },
    select: { id: true, supplierId: true },
  });

  if (!existingListing) {
    return res.status(404).json({
      success: false,
      message: "Produce listing not found",
    });
  }
  if (existingListing.supplierId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "You can only update your own produce listings",
    });
  }

  const listing = await prisma.produceListing.update({
    where: { id: existingListing.id },
    data: value,
    select: listingSelect,
  });

  return res.status(200).json({
    success: true,
    message: "Produce listing updated successfully",
    data: { listing },
  });
}

export async function deactivateProduceListing(req, res) {
  const existingListing = await prisma.produceListing.findUnique({
    where: { id: req.params.listingId },
    select: { id: true, supplierId: true, status: true },
  });

  if (!existingListing) {
    return res.status(404).json({
      success: false,
      message: "Produce listing not found",
    });
  }
  if (existingListing.supplierId !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: "You can only deactivate your own produce listings",
    });
  }

  const listing = await prisma.produceListing.update({
    where: { id: existingListing.id },
    data: { status: "INACTIVE" },
    select: listingSelect,
  });

  return res.status(200).json({
    success: true,
    message: "Produce listing deactivated successfully",
    data: { listing },
  });
}
