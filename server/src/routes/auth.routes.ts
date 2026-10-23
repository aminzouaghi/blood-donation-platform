import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  registerDonor,
  login,
  getMe,
  updateDonorProfile,
} from '../controllers/auth.controller.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import {
  loginSchema,
  donorRegisterSchema,
  updateDonorProfileSchema,
} from '../schemas/auth.schemas.js';

const router = Router();

// Public routes
router.post(
  '/register-donor',
  rateLimiter(15 * 60 * 1000, 10),
  validateBody(donorRegisterSchema),
  registerDonor
);

router.post(
  '/login',
  rateLimiter(15 * 60 * 1000, 20),
  validateBody(loginSchema),
  login
);

// Authenticated routes
router.get('/me', authenticateToken, getMe);

router.patch(
  '/donor-profile',
  authenticateToken,
  requireRole(Role.DONOR),
  validateBody(updateDonorProfileSchema),
  updateDonorProfile
);

export default router;
