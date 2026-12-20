import Joi from "joi";

export const signupSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(100).required(),
  businessName: Joi.string().trim().min(2).max(150).required(),
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid("BUYER", "SUPPLIER").required(),
  zoneId: Joi.when("role", {
  is : "BUYER",
  then : Joi.string().guid().required(),otherwise:
  Joi.string().guid().allow(null).optional(),
  }),
});

export const loginSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  password: Joi.string().min(8).max(72).required(),
});

export const phoneSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
});

export const verifyPhoneSchema = phoneSchema.concat(
  Joi.object({
    code: Joi.string().pattern(/^\d{6}$/).required(),
  })
);

export const verifyResetOtpSchema = verifyPhoneSchema;

export const resetPasswordSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
  resetToken: Joi.string().required(),
  password: Joi.string().min(8).max(72).required(),
});

export const acceptInviteSchema = Joi.object({
  token: Joi.string().required(),
  fullName: Joi.string().trim().min(2).max(100).required(),
  businessName: Joi.string().trim().max(150).allow(null, ""),
  password: Joi.string().min(8).max(72).required(),
  zoneId: Joi.string().guid().allow(null),
});

export const createInvitationSchema = Joi.object({
  phoneNumber: Joi.string().trim().min(7).max(25).required(),
}).unknown(false);