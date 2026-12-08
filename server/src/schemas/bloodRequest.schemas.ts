import { z } from 'zod';
import {
  BloodType,
  CompatibilityMode,
  RequestStatus,
  UrgencyLevel,
} from '@prisma/client';

/**
 * افتراض أولي للمنصة قابل للمراجعة (ليس رقمًا طبيًا معتمدًا).
 */
export const REQUEST_UNITS_MAX = 50;
export const CANCELLATION_REASON_MIN = 5;
export const CANCELLATION_REASON_MAX = 300;

export const bloodRequestIdParamSchema = z.object({
  id: z.string().uuid({ message: 'معرّف طلب الدم غير صالح.' }),
});

export const donorResponseContactParamsSchema = z.object({
  id: z.string().uuid({ message: 'معرّف طلب الدم غير صالح.' }),
  responseId: z.string().uuid({ message: 'معرّف استجابة المتبرع غير صالح.' }),
});

export const orgResponseReserveParamsSchema = z.object({
  id: z.string().uuid({ message: 'معرّف طلب الدم غير صالح.' }),
  responseId: z.string().uuid({ message: 'معرّف عرض المؤسسة غير صالح.' }),
});

export const createBloodRequestSchema = z.object({
  bloodType: z.nativeEnum(BloodType, {
    errorMap: () => ({ message: 'فصيلة الدم المحددة غير صالحة.' }),
  }),
  unitsNeeded: z
    .number({
      required_error: 'عدد الوحدات المطلوبة إلزامي.',
      invalid_type_error: 'عدد الوحدات المطلوبة يجب أن يكون رقمًا صحيحًا.',
    })
    .int({ message: 'عدد الوحدات المطلوبة يجب أن يكون عددًا صحيحًا.' })
    .min(1, { message: 'عدد الوحدات المطلوبة يجب أن يكون وحدة واحدة على الأقل.' })
    .max(REQUEST_UNITS_MAX, {
      message: `عدد الوحدات المطلوبة يجب ألا يتجاوز ${REQUEST_UNITS_MAX} وحدة في الطلب الواحد.`,
    }),
  urgency: z.nativeEnum(UrgencyLevel, {
    errorMap: () => ({ message: 'مستوى الاستعجال المحدد غير صالح.' }),
  }),
  compatibilityMode: z
    .nativeEnum(CompatibilityMode, {
      errorMap: () => ({ message: 'نمط التطابق المحدد غير صالح.' }),
    })
    .default(CompatibilityMode.COMPATIBLE),
});

export const cancelBloodRequestSchema = z.object({
  reason: z
    .string({
      required_error: 'سبب الإلغاء إلزامي.',
      invalid_type_error: 'سبب الإلغاء يجب أن يكون نصًا.',
    })
    .trim()
    .min(CANCELLATION_REASON_MIN, {
      message: `سبب الإلغاء يجب أن يتكون من ${CANCELLATION_REASON_MIN} أحرف على الأقل.`,
    })
    .max(CANCELLATION_REASON_MAX, {
      message: `سبب الإلغاء يجب ألا يتجاوز ${CANCELLATION_REASON_MAX} حرف.`,
    }),
});

export const confirmDonorDonationSchema = z.object({
  units: z
    .number({ invalid_type_error: 'عدد الوحدات يجب أن يكون رقمًا صحيحًا.' })
    .int('عدد الوحدات يجب أن يكون عددًا صحيحًا.')
    .min(1, 'الحد الأدنى لتأكيد التبرع هو وحدة واحدة.')
    .max(REQUEST_UNITS_MAX, `الحد الأقصى للوحدات هو ${REQUEST_UNITS_MAX}.`)
    .default(1),
});

export const listBloodRequestsQuerySchema = z.object({
  status: z
    .nativeEnum(RequestStatus, {
      errorMap: () => ({ message: 'حالة الطلب المحددة غير صالحة.' }),
    })
    .optional(),
  excludeCancelled: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  days: z.coerce.number().int().min(1).max(365).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminAnalyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(14),
});

export const listAdminBloodRequestsQuerySchema = z.object({
  status: z
    .nativeEnum(RequestStatus, {
      errorMap: () => ({ message: 'حالة الطلب المحددة غير صالحة.' }),
    })
    .optional(),
  excludeCancelled: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  days: z.coerce.number().int().min(1).max(365).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const confirmOrgOfferReceiptSchema = z.object({
  disposition: z.enum(['DIRECT_USE', 'ADD_TO_STOCK']).default('DIRECT_USE'),
});

export type BloodRequestIdParamInput = z.infer<typeof bloodRequestIdParamSchema>;
export type DonorResponseContactParamsInput = z.infer<typeof donorResponseContactParamsSchema>;
export type OrgResponseReserveParamsInput = z.infer<typeof orgResponseReserveParamsSchema>;
export type CreateBloodRequestInput = z.infer<typeof createBloodRequestSchema>;
export type CancelBloodRequestInput = z.infer<typeof cancelBloodRequestSchema>;
export type ConfirmDonorDonationInput = z.infer<typeof confirmDonorDonationSchema>;
export type ListBloodRequestsQueryInput = z.infer<typeof listBloodRequestsQuerySchema>;
export type ListAdminBloodRequestsQueryInput = z.infer<typeof listAdminBloodRequestsQuerySchema>;
export type AdminAnalyticsQueryInput = z.infer<typeof adminAnalyticsQuerySchema>;
export type ConfirmOrgOfferReceiptInput = z.infer<typeof confirmOrgOfferReceiptSchema>;
