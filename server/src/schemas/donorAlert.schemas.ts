import { z } from 'zod';

export const donorAlertIdParamSchema = z.object({
  alertId: z.string().uuid({ message: 'معرّف التنبيه غير صالح.' }),
});

export const respondToDonorAlertSchema = z.object({
  status: z.enum(['ACCEPTED', 'DECLINED'], {
    errorMap: () => ({ message: 'حالة الاستجابة يجب أن تكون قبول أو اعتذار.' }),
  }),
});

export type DonorAlertIdParamInput = z.infer<typeof donorAlertIdParamSchema>;
export type RespondToDonorAlertInput = z.infer<typeof respondToDonorAlertSchema>;
