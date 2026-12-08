import { Router, Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { listAdminBloodRequestsHandler } from '../controllers/bloodRequest.controller.js';
import { getAdminAnalytics } from '../services/adminAnalytics.service.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { validateQuery } from '../middleware/validate.js';
import {
  adminAnalyticsQuerySchema,
  listAdminBloodRequestsQuerySchema,
} from '../schemas/bloodRequest.schemas.js';

const router = Router();

router.use(authenticateToken, requireRole(Role.SUPER_ADMIN));

router.get(
  '/analytics',
  rateLimiter(15 * 60 * 1000, 60),
  validateQuery(adminAnalyticsQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const days = Number(req.query.days) || 14;
      const analytics = await getAdminAnalytics(days);
      res.json(analytics);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/blood-requests',
  rateLimiter(15 * 60 * 1000, 60),
  validateQuery(listAdminBloodRequestsQuerySchema),
  listAdminBloodRequestsHandler
);

export default router;
