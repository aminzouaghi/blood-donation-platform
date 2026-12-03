import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  listDonorAlertsHandler,
  markDonorAlertReadHandler,
  respondToDonorAlertHandler,
} from '../controllers/donorAlert.controller.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import {
  donorAlertIdParamSchema,
  respondToDonorAlertSchema,
} from '../schemas/donorAlert.schemas.js';

const router = Router();

router.use(authenticateToken, requireRole(Role.DONOR));

router.get(
  '/alerts',
  rateLimiter(15 * 60 * 1000, 60),
  listDonorAlertsHandler
);

router.post(
  '/alerts/:alertId/read',
  rateLimiter(15 * 60 * 1000, 60),
  validateParams(donorAlertIdParamSchema),
  markDonorAlertReadHandler
);

router.post(
  '/alerts/:alertId/respond',
  rateLimiter(15 * 60 * 1000, 30),
  validateParams(donorAlertIdParamSchema),
  validateBody(respondToDonorAlertSchema),
  respondToDonorAlertHandler
);

export default router;
