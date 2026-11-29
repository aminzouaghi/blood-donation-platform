import { z } from 'zod';
import { BloodType } from '@prisma/client';

export const DELTA_MIN = -500;
export const DELTA_MAX = 500;
export const SET_MIN = 0;
export const SET_MAX = 9999;
export const REASON_MAX_LENGTH = 200;

export const orgIdParamSchema = z.object({
  id: z.string().uuid({ message: 'معرّف المؤسسة غير صالح.' }),
});

export const stockParamsSchema = z.object({
  id: z.string().uuid({ message: 'معرّف المؤسسة غير صالح.' }),
  bloodType: z.nativeEnum(BloodType, {
    errorMap: () => ({ message: 'فصيلة الدم المحددة غير صالحة.' }),
  }),
});

export const updateStockSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('delta'),
    value: z
      .number({
        required_error: 'قيمة التعديل مطلوبة.',
        invalid_type_error: 'قيمة التعديل يجب أن تكون رقمًا صحيحًا.',
      })
      .int({ message: 'قيمة التعديل يجب أن تكون عددًا صحيحًا.' })
      .min(DELTA_MIN, { message: `قيمة التعديل يجب أن تكون بين ${DELTA_MIN} و${DELTA_MAX}.` })
      .max(DELTA_MAX, { message: `قيمة التعديل يجب أن تكون بين ${DELTA_MIN} و${DELTA_MAX}.` })
      .refine((v) => v !== 0, { message: 'قيمة التعديل لا يمكن أن تكون صفرًا.' }),
    reason: z
      .string({ invalid_type_error: 'السبب يجب أن يكون نصًا.' })
      .trim()
      .max(REASON_MAX_LENGTH, { message: `السبب يجب ألا يتجاوز ${REASON_MAX_LENGTH} حرف.` })
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
  }),
  z.object({
    mode: z.literal('set'),
    value: z
      .number({
        required_error: 'قيمة الجرد مطلوبة.',
        invalid_type_error: 'قيمة الجرد يجب أن تكون رقمًا صحيحًا.',
      })
      .int({ message: 'قيمة الجرد يجب أن تكون عددًا صحيحًا.' })
      .min(SET_MIN, { message: `قيمة الجرد يجب أن تكون بين ${SET_MIN} و${SET_MAX}.` })
      .max(SET_MAX, { message: `قيمة الجرد يجب أن تكون بين ${SET_MIN} و${SET_MAX}.` }),
    reason: z
      .string({
        required_error: 'سبب الجرد التصحيحي إلزامي.',
        invalid_type_error: 'سبب الجرد التصحيحي يجب أن يكون نصًا.',
      })
      .trim()
      .min(1, { message: 'سبب الجرد التصحيحي إلزامي.' })
      .max(REASON_MAX_LENGTH, { message: `السبب يجب ألا يتجاوز ${REASON_MAX_LENGTH} حرف.` }),
  }),
]);

export type OrgIdParamInput = z.infer<typeof orgIdParamSchema>;
export type StockParamsInput = z.infer<typeof stockParamsSchema>;
export type UpdateStockInput = z.infer<typeof updateStockSchema>;
