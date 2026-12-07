import { Router } from 'express';
import {
  cancelBloodRequestHandler,
  createBloodRequestHandler,
  discloseDonorContactHandler,
  getBloodRequestByIdHandler,
  listBloodRequestsHandler,
  listRequestDonorResponsesHandler,
  listRequestOrgResponsesHandler,
  reserveOrgOfferHandler,
  retryBloodRequestAlertsHandler,
} from '../controllers/bloodRequest.controller.js';
import { authenticateToken, requireOrgMember } from '../middleware/auth.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../middleware/validate.js';
import {
  bloodRequestIdParamSchema,
  cancelBloodRequestSchema,
  createBloodRequestSchema,
  donorResponseContactParamsSchema,
  listBloodRequestsQuerySchema,
  orgResponseReserveParamsSchema,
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

router.post(
  '/:id/alerts/dispatch',
  rateLimiter(15 * 60 * 1000, 30),
  validateParams(bloodRequestIdParamSchema),
  retryBloodRequestAlertsHandler
);

router.get(
  '/:id/donor-responses',
  rateLimiter(15 * 60 * 1000, 60),
  validateParams(bloodRequestIdParamSchema),
  listRequestDonorResponsesHandler
);

router.post(
  '/:id/donor-responses/:responseId/contact',
  rateLimiter(15 * 60 * 1000, 30),
  validateParams(donorResponseContactParamsSchema),
  discloseDonorContactHandler
);

router.get(
  '/:id/org-responses',
  rateLimiter(15 * 60 * 1000, 60),
  validateParams(bloodRequestIdParamSchema),
  listRequestOrgResponsesHandler
);

router.post(
  '/:id/org-responses/:responseId/reserve',
  rateLimiter(15 * 60 * 1000, 30),
  validateParams(orgResponseReserveParamsSchema),
  reserveOrgOfferHandler
);

export default router;
