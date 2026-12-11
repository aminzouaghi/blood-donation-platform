import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  sendRegistrationCode,
  registerDonor,
  login,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  getMe,
  updateDonorProfile,
  changePassword,
  deleteDonorAccount,
  restoreDonorAccount,
} from '../controllers/auth.controller.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { rateLimiter } from '../middleware/rateLimiter.js';
import {
  sendRegistrationCodeSchema,
  loginSchema,
  forgotPasswordSchema,
  verifyResetCodeSchema,
  resetPasswordSchema,
  changePasswordSchema,
  donorRegisterSchema,
  updateDonorProfileSchema,
} from '../schemas/auth.schemas.js';

const router = Router();

// Public routes
router.post(
  '/send-registration-code',
  rateLimiter(15 * 60 * 1000, 10),
  validateBody(sendRegistrationCodeSchema),
  sendRegistrationCode
);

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

router.post(
  '/restore-account',
  rateLimiter(15 * 60 * 1000, 15),
  validateBody(loginSchema),
  restoreDonorAccount
);

router.post(
  '/forgot-password',
  rateLimiter(15 * 60 * 1000, 10),
  validateBody(forgotPasswordSchema),
  forgotPassword
);

router.post(
  '/verify-reset-code',
  rateLimiter(15 * 60 * 1000, 15),
  validateBody(verifyResetCodeSchema),
  verifyResetCode
);

router.post(
  '/reset-password',
  rateLimiter(15 * 60 * 1000, 10),
  validateBody(resetPasswordSchema),
  resetPassword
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

router.patch(
  '/change-password',
  rateLimiter(15 * 60 * 1000, 10),
  authenticateToken,
  validateBody(changePasswordSchema),
  changePassword
);

router.delete(
  '/me',
  authenticateToken,
  requireRole(Role.DONOR),
  deleteDonorAccount
);

export default router;
