import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  registerOrganization,
  getOrganizations,
  getOrganizationById,
  verifyOrganization,
  archiveOrganization,
  restoreOrganization,
  getOrganizationStaff,
  createStaffMember,
  updateOrganization,
} from '../controllers/organization.controller.js';
import {
  authenticateToken,
  optionalAuthenticateToken,
  requireRole,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import {
  registerOrganizationSchema,
  verifyOrganizationSchema,
  archiveOrganizationSchema,
  createStaffSchema,
  updateOrganizationSchema,
} from '../schemas/organization.schemas.js';

const router = Router();

// 1. Register a new hospital or CTS (Public, rate limited)
router.post(
  '/register',
  rateLimiter(15 * 60 * 1000, 10),
  validateBody(registerOrganizationSchema),
  registerOrganization
);

// 2. List organizations (Optional auth: Super admin sees all, others see verified only)
router.get('/', optionalAuthenticateToken, getOrganizations);

// 3. Get single organization details
router.get('/:id', optionalAuthenticateToken, getOrganizationById);

// 4. Super Admin: Verify or revoke organization
router.patch(
  '/:id/verify',
  authenticateToken,
  requireRole(Role.SUPER_ADMIN),
  validateBody(verifyOrganizationSchema),
  verifyOrganization
);

// 4b. Super Admin: Archive organization (soft delete / reject)
router.patch(
  '/:id/archive',
  authenticateToken,
  requireRole(Role.SUPER_ADMIN),
  validateBody(archiveOrganizationSchema),
  archiveOrganization
);

// 4c. Super Admin: Restore archived organization
router.patch(
  '/:id/restore',
  authenticateToken,
  requireRole(Role.SUPER_ADMIN),
  restoreOrganization
);

// 5. Staff management: List staff of an organization
router.get('/:id/staff', authenticateToken, getOrganizationStaff);

// 6. Staff management: Add staff member to an organization
router.post(
  '/:id/staff',
  authenticateToken,
  validateBody(createStaffSchema),
  createStaffMember
);

// 7. Update organization details
router.patch(
  '/:id',
  authenticateToken,
  validateBody(updateOrganizationSchema),
  updateOrganization
);

export default router;
