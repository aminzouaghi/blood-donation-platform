import { Request, Response, NextFunction } from 'express';
import {
  listOrgAlerts,
  markOrgAlertRead,
  OrgAlertServiceError,
  respondToOrgAlert,
} from '../services/orgAlert.service.js';
import { RespondToOrgAlertInput } from '../schemas/orgAlert.schemas.js';

function handleServiceError(res: Response, next: NextFunction, err: unknown): void {
  if (err instanceof OrgAlertServiceError) {
    res.status(err.status).json({
      ...(err.code ? { code: err.code } : {}),
      error: err.message,
    });
    return;
  }
  next(err);
}

export const listOrgAlertsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const alerts = await listOrgAlerts(req.user!.organizationId!);
    res.json({ alerts });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const markOrgAlertReadHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { alertId } = req.params;

  try {
    const alert = await markOrgAlertRead(req.user!.organizationId!, alertId);
    res.json({
      message: 'تم تسجيل قراءة التنبيه.',
      alert,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const respondToOrgAlertHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { alertId } = req.params;
  const body = req.body as RespondToOrgAlertInput;

  try {
    const response = await respondToOrgAlert(
      req.user!.userId,
      req.user!.organizationId!,
      alertId,
      body.action === 'OFFER'
        ? {
            action: 'OFFER',
            bloodType: body.bloodType!,
            unitsOffered: body.unitsOffered!,
          }
        : { action: 'REJECT' }
    );

    res.json({
      message:
        response.status === 'OFFERED'
          ? 'تم إرسال عرض المؤسسة لتوفير وحدات الدم.'
          : 'تم تسجيل اعتذار المؤسسة عن الطلب.',
      response,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};
