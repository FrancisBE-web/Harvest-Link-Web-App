import Joi from "joi";
import {
  findAvailableBatch,
  findAvailableBatches,
} from "./marketplace.service.js";

const produceNames = ["TOMATO", "PEPPER"];

export async function getAvailableBatches(req, res) {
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

  const availableBatches = await findAvailableBatches(value);

  return res.status(200).json({
    success: true,
    data: { batches: availableBatches },
  });
}

export async function getAvailableBatch(req, res) {
  const batch = await findAvailableBatch(req.params.batchId);
  if (!batch) {
    return res.status(404).json({
      success: false,
      message: "Available batch not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: { batch },
  });
}
