import { Router } from 'express';
import {
  authorizeStockRead,
  authorizeStockWrite,
  getOrganizationStock,
  updateOrganizationStock,
} from '../controllers/stock.controller.js';
import { authenticateToken } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import {
  orgIdParamSchema,
  stockParamsSchema,
  updateStockSchema,
} from '../schemas/stock.schemas.js';

const router = Router();

// GET /api/organizations/:id/stock (Read-only for SUPER_ADMIN and org members)
router.get(
  '/:id/stock',
  authenticateToken,
  validateParams(orgIdParamSchema),
  authorizeStockRead,
  getOrganizationStock
);

// PATCH /api/organizations/:id/stock/:bloodType (Atomic delta or manager-only set; no PUT batch)
router.patch(
  '/:id/stock/:bloodType',
  authenticateToken,
  validateParams(stockParamsSchema),
  authorizeStockWrite,
  validateBody(updateStockSchema),
  updateOrganizationStock
);

export default router;
