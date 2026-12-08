import { z } from 'zod';
import { OrganizationType } from '@prisma/client';

// Algerian phone regex (fixed line or mobile):
// Fixed lines e.g. 031/021/023/041 + 6 digits, or mobile 05/06/07 + 8 digits, or international prefix +213
const algerianPhoneRegex = /^(?:\+213|00213|0)(?:[2-9][0-9]{7,8})$/;

export const registerOrganizationSchema = z.object({
  name: z.string().trim().min(3, { message: 'Organization name must be at least 3 characters' }),
  type: z.nativeEnum(OrganizationType, {
    errorMap: () => ({ message: 'Organization type must be HOSPITAL or CTS' }),
  }),
  wilayaCode: z
    .number()
    .int()
    .min(1, { message: 'Wilaya code must be between 1 and 58' })
    .max(58, { message: 'Wilaya code must be between 1 and 58' }),
  lat: z.number().min(18).max(38, { message: 'Latitude must be within Algerian territory (18-38)' }),
  lng: z.number().min(-9).max(12, { message: 'Longitude must be within Algerian territory (-9 to 12)' }),
  phone: z
    .string()
    .trim()
    .regex(algerianPhoneRegex, {
      message: 'Invalid Algerian phone number. Format: 0XXXXXXXX or +213XXXXXXXX',
    }),
  managerEmail: z.string().trim().email({ message: 'Invalid manager email address' }),
  verificationCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { message: 'Verification code must be 6 digits' }),
  managerPassword: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters' })
    .regex(/[A-Za-z]/, { message: 'Password must contain at least one letter' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number' }),
});

export const verifyOrganizationSchema = z.object({
  isVerified: z.boolean({ required_error: 'isVerified boolean is required' }),
});

export const archiveOrganizationSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300, { message: 'سبب الأرشفة يجب ألا يتجاوز 300 حرف' })
    .optional(),
});

export const createStaffSchema = z.object({
  email: z.string().trim().email({ message: 'Invalid staff email address' }),
  password: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters' })
    .regex(/[A-Za-z]/, { message: 'Password must contain at least one letter' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number' }),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(3).optional(),
  phone: z.string().trim().regex(algerianPhoneRegex).optional(),
  lat: z.number().min(18).max(38).optional(),
  lng: z.number().min(-9).max(12).optional(),
  wilayaCode: z.number().int().min(1).max(58).optional(),
});

export type RegisterOrganizationInput = z.infer<typeof registerOrganizationSchema>;
export type VerifyOrganizationInput = z.infer<typeof verifyOrganizationSchema>;
export type ArchiveOrganizationInput = z.infer<typeof archiveOrganizationSchema>;
export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
