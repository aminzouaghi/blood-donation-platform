import { Router } from 'express';
import { Role } from '@prisma/client';
import { listAdminBloodRequestsHandler } from '../controllers/bloodRequest.controller.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { validateQuery } from '../middleware/validate.js';
import { listAdminBloodRequestsQuerySchema } from '../schemas/bloodRequest.schemas.js';

const router = Router();

router.use(authenticateToken, requireRole(Role.SUPER_ADMIN));

router.get(
  '/blood-requests',
  rateLimiter(15 * 60 * 1000, 60),
  validateQuery(listAdminBloodRequestsQuerySchema),
  listAdminBloodRequestsHandler
);

export default router;
