import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { verifyToken } from '../lib/jwt.js';

/**
 * Middleware: Verify Bearer JWT token in Authorization header
 */
export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  try {
    const payload = verifyToken(token);
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

/**
 * Middleware: Optionally extract token if present, but do not reject if absent
 */
export const optionalAuthenticateToken = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (token) {
    try {
      req.user = verifyToken(token);
    } catch {
      // Ignore invalid token in optional auth
    }
  }
  next();
};

/**
 * Middleware: Role-Based Access Control (RBAC)
 */
export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden: You do not have permission to access this resource.',
        requiredRoles: allowedRoles,
        userRole: req.user.role,
      });
      return;
    }

    next();
  };
};

/**
 * Middleware: Check if user belongs to an organization (Manager or Staff)
 */
export const requireOrgMember = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (
    req.user.role !== Role.ORG_MANAGER &&
    req.user.role !== Role.ORG_STAFF
  ) {
    res.status(403).json({ error: 'Access restricted to organization members.' });
    return;
  }

  if (!req.user.organizationId) {
    res.status(403).json({ error: 'User is not linked to any organization.' });
    return;
  }

  next();
};
