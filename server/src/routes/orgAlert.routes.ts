import { Router } from 'express';
import {
  listOrgAlertsHandler,
  markOrgAlertReadHandler,
  respondToOrgAlertHandler,
} from '../controllers/orgAlert.controller.js';
import { authenticateToken, requireOrgMember } from '../middleware/auth.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import {
  orgAlertIdParamSchema,
  respondToOrgAlertSchema,
} from '../schemas/orgAlert.schemas.js';

const router = Router();

router.use(authenticateToken, requireOrgMember);

router.get(
  '/',
  rateLimiter(15 * 60 * 1000, 60),
  listOrgAlertsHandler
);

router.post(
  '/:alertId/read',
  rateLimiter(15 * 60 * 1000, 60),
  validateParams(orgAlertIdParamSchema),
  markOrgAlertReadHandler
);

router.post(
  '/:alertId/respond',
  rateLimiter(15 * 60 * 1000, 30),
  validateParams(orgAlertIdParamSchema),
  validateBody(respondToOrgAlertSchema),
  respondToOrgAlertHandler
);

export default router;
