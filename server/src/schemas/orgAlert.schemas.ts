import { BloodType } from '@prisma/client';
import { z } from 'zod';
import { REQUEST_UNITS_MAX } from './bloodRequest.schemas.js';

export const OFFER_UNITS_MIN = 1;

export const orgAlertIdParamSchema = z.object({
  alertId: z.string().uuid({ message: 'معرّف التنبيه غير صالح.' }),
});

export const respondToOrgAlertSchema = z
  .object({
    action: z.enum(['OFFER', 'REJECT'], {
      errorMap: () => ({ message: 'الإجراء يجب أن يكون تقديم عرض أو اعتذار.' }),
    }),
    bloodType: z.nativeEnum(BloodType).optional(),
    unitsOffered: z
      .number({ invalid_type_error: 'عدد الوحدات المعروضة يجب أن يكون رقمًا صحيحًا.' })
      .int('عدد الوحدات المعروضة يجب أن يكون رقمًا صحيحًا.')
      .min(OFFER_UNITS_MIN, `الحد الأدنى للوحدات المعروضة هو ${OFFER_UNITS_MIN}.`)
      .max(REQUEST_UNITS_MAX, `الحد الأقصى للوحدات المعروضة هو ${REQUEST_UNITS_MAX}.`)
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'OFFER') {
      if (!data.bloodType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bloodType'],
          message: 'يرجى تحديد فصيلة الدم المعروضة.',
        });
      }
      if (data.unitsOffered === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['unitsOffered'],
          message: 'يرجى تحديد عدد الوحدات المعروضة.',
        });
      }
    }
  });

export type OrgAlertIdParamInput = z.infer<typeof orgAlertIdParamSchema>;
export type RespondToOrgAlertInput = z.infer<typeof respondToOrgAlertSchema>;
