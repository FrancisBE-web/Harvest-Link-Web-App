import jwt from "jsonwebtoken";

export function authenticateToken(req, res, next) {
  const authorization = req.get("authorization");
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({
      success: false,
      message: "Authentication token is required",
    });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication is not configured",
    });
  }

  let payload;
  try {
    payload = jwt.verify(match[1], jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    typeof payload.role !== "string"
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid authentication token",
    });
  }

  req.user = {
    id: payload.sub,
    role: payload.role,
  };

  return next();
}
