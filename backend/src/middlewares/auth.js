import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';

// Protects routes: checks JWT, sets req.user
export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // decoded should contain user id from login
    // Try to get user from DB so we have role
    const user = await prisma.user.findUnique({
      where: { id: decoded.id || decoded.userId },
      select: { id: true, role: true, email: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

// Optional: only allow certain roles, e.g. COORDINATOR
export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: not allowed' });
    }
    next();
  };
}