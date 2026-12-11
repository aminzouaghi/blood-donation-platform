import { z } from 'zod';
import { BloodType } from '@prisma/client';

// Algerian mobile phone regex: 05, 06, 07 followed by 8 digits, or with +213 / 00213 prefix
const algerianPhoneRegex = /^(?:\+213|00213|0)(5|6|7)[0-9]{8}$/;

export const loginSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
});

const verificationCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, { message: 'Verification code must be 6 digits' });

const strongPasswordSchema = z
  .string()
  .min(8, { message: 'Password must be at least 8 characters' })
  .regex(/[A-Za-z]/, { message: 'Password must contain at least one letter' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number' });

export const sendRegistrationCodeSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
  purpose: z.enum(['REGISTER_DONOR', 'REGISTER_ORG']),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
});

export const verifyResetCodeSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
  code: verificationCodeSchema,
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
  code: verificationCodeSchema,
  newPassword: strongPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, { message: 'Current password is required' }),
  newPassword: strongPasswordSchema,
});

export const donorRegisterSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid email address' }),
  verificationCode: verificationCodeSchema,
  password: strongPasswordSchema,
  bloodType: z.nativeEnum(BloodType, {
    errorMap: () => ({ message: 'Invalid blood type' }),
  }),
  wilayaCode: z
    .number()
    .int()
    .min(1, { message: 'Wilaya code must be between 1 and 58' })
    .max(58, { message: 'Wilaya code must be between 1 and 58' }),
  lat: z.number().min(18).max(38, { message: 'Latitude must be within Algerian territory' }),
  lng: z.number().min(-9).max(12, { message: 'Longitude must be within Algerian territory' }),
  phone: z
    .string()
    .trim()
    .regex(algerianPhoneRegex, {
      message: 'Invalid Algerian mobile number. Format: 05/06/07XXXXXXXX or +2135/6/7XXXXXXXX',
    }),
});

export const updateDonorProfileSchema = z.object({
  isAvailable: z.boolean().optional(),
  emailAlertsEnabled: z.boolean().optional(),
  phone: z
    .string()
    .trim()
    .regex(algerianPhoneRegex, { message: 'Invalid Algerian mobile number' })
    .optional(),
  lat: z.number().min(18).max(38).optional(),
  lng: z.number().min(-9).max(12).optional(),
  wilayaCode: z.number().int().min(1).max(58).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SendRegistrationCodeInput = z.infer<typeof sendRegistrationCodeSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type VerifyResetCodeInput = z.infer<typeof verifyResetCodeSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type DonorRegisterInput = z.infer<typeof donorRegisterSchema>;
export type UpdateDonorProfileInput = z.infer<typeof updateDonorProfileSchema>;
