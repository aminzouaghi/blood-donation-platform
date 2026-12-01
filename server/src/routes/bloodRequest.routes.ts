import { Router } from 'express';
import {
  cancelBloodRequestHandler,
  createBloodRequestHandler,
  getBloodRequestByIdHandler,
  listBloodRequestsHandler,
} from '../controllers/bloodRequest.controller.js';
import { authenticateToken, requireOrgMember } from '../middleware/auth.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middleware/validate.js';
import {
  bloodRequestIdParamSchema,
  cancelBloodRequestSchema,
  createBloodRequestSchema,
  listBloodRequestsQuerySchema,
} from '../schemas/bloodRequest.schemas.js';

const router = Router();

// All blood request routes require an authenticated organization member (ORG_MANAGER or ORG_STAFF)
router.use(authenticateToken, requireOrgMember);

router.post(
  '/',
  validateBody(createBloodRequestSchema),
  createBloodRequestHandler
);

router.get(
  '/',
  validateQuery(listBloodRequestsQuerySchema),
  listBloodRequestsHandler
);

router.get(
  '/:id',
  validateParams(bloodRequestIdParamSchema),
  getBloodRequestByIdHandler
);

router.patch(
  '/:id/cancel',
  validateParams(bloodRequestIdParamSchema),
  validateBody(cancelBloodRequestSchema),
  cancelBloodRequestHandler
);

export default router;
