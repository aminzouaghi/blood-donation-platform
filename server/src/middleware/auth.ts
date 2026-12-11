import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { verifyToken } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';

/**
 * Middleware: Verify Bearer JWT token in Authorization header
 */
export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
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

    const currentUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { deletedAt: true },
    });

    if (!currentUser || currentUser.deletedAt) {
      res.status(403).json({
        code: 'ACCOUNT_DELETED',
        message: 'هذا الحساب قيد الحذف المؤقت. يمكنك استعادته عبر تسجيل الدخول خلال 30 يوماً.',
      });
      return;
    }

    // Check if organization member belongs to an archived organization
    if (
      (payload.role === Role.ORG_MANAGER || payload.role === Role.ORG_STAFF) &&
      payload.organizationId
    ) {
      const org = await prisma.organization.findUnique({
        where: { id: payload.organizationId },
        select: { archivedAt: true },
      });

      if (org?.archivedAt) {
        res.status(403).json({
          code: 'ORG_ARCHIVED',
          message: 'تم رفض طلب مؤسستك أو أرشفتها. للاستفسار تواصل مع إدارة المنصة.',
        });
        return;
      }
    }

    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

/**
 * Middleware: Optionally extract token if present, but do not reject if absent
 */
export const optionalAuthenticateToken = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (token) {
    try {
      const payload = verifyToken(token);
      req.user = payload;

      if (
        (payload.role === Role.ORG_MANAGER || payload.role === Role.ORG_STAFF) &&
        payload.organizationId
      ) {
        const org = await prisma.organization.findUnique({
          where: { id: payload.organizationId },
          select: { archivedAt: true },
        });

        if (org?.archivedAt) {
          req.user = undefined;
        }
      }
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
