import {
  signupSchema,
  loginSchema,
  phoneSchema,
  verifyPhoneSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
  acceptInviteSchema,
  createInvitationSchema,
} from "./auth.validation.js";

import {
  registerUser,
  loginUser,
  verifyPhoneNumber,
  resendVerificationOtp,
  requestPasswordReset,
  verifyPasswordResetOtp,
  resetUserPassword,
  acceptCoordinatorInvite,
  createCoordinatorInvite,
} from "./auth.service.js";

// =====================================
// SHARED HELPERS
// =====================================

function validateRequest(schema, body, res) {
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

function handleError(error, res, next) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  return next(error);
}

// =====================================
// REGISTER
// =====================================

export async function register(req, res, next) {
  const value = validateRequest(signupSchema, req.body, res);
  if (!value) return;

  try {
    const user = await registerUser(value);

    return res.status(201).json({
      success: true,
      message: "Registration successful. Verify the phone number with the OTP.",
      data: { user },
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export const signup = register;

// =====================================
// LOGIN
// =====================================

export async function login(req, res, next) {
  const value = validateRequest(loginSchema, req.body, res);
  if (!value) return;

  try {
    const data = await loginUser(value);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// LOGOUT
// =====================================

export async function logout(req, res) {
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
}

// =====================================
// VERIFY PHONE
// =====================================

export async function verifyPhone(req, res, next) {
  const value = validateRequest(verifyPhoneSchema, req.body, res);
  if (!value) return;

  try {
    await verifyPhoneNumber(value.phoneNumber, value.code);

    return res.status(200).json({
      success: true,
      message: "Phone number verified successfully",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// RESEND OTP
// =====================================

export async function resendOtp(req, res, next) {
  const value = validateRequest(phoneSchema, req.body, res);
  if (!value) return;

  try {
    await resendVerificationOtp(value.phoneNumber);

    return res.status(200).json({
      success: true,
      message: "Verification OTP sent",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// FORGOT PASSWORD
// =====================================

export async function forgotPassword(req, res, next) {
  const value = validateRequest(phoneSchema, req.body, res);
  if (!value) return;

  try {
    await requestPasswordReset(value.phoneNumber);

    return res.status(200).json({
      success: true,
      message: "If the phone number is registered, a password reset OTP was sent",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// VERIFY RESET OTP
// =====================================

export async function verifyResetOtp(req, res, next) {
  const value = validateRequest(verifyResetOtpSchema, req.body, res);
  if (!value) return;

  try {
    const data = await verifyPasswordResetOtp(
      value.phoneNumber,
      value.code
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// RESET PASSWORD
// =====================================

export async function resetPassword(req, res, next) {
  const value = validateRequest(resetPasswordSchema, req.body, res);
  if (!value) return;

  try {
    await resetUserPassword(value);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// ACCEPT COORDINATOR INVITATION
// =====================================

export async function acceptInvite(req, res, next) {
  const value = validateRequest(acceptInviteSchema, req.body, res);
  if (!value) return;

  try {
    const user = await acceptCoordinatorInvite(value);

    return res.status(201).json({
      success: true,
      message: "Invitation accepted",
      data: { user },
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// =====================================
// CREATE COORDINATOR INVITATION
// =====================================

export async function createInvitation(req, res, next) {
  const value = validateRequest(createInvitationSchema, req.body, res);
  if (!value) return;

  try {
    const data = await createCoordinatorInvite(
      value.phoneNumber,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Invitation created. Share the token with the invited user.",
      data,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}