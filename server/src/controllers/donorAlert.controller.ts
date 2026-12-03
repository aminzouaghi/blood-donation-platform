import { Request, Response, NextFunction } from 'express';
import {
  DonorAlertServiceError,
  listDonorAlerts,
  markDonorAlertRead,
  respondToDonorAlert,
} from '../services/donorAlert.service.js';
import { RespondToDonorAlertInput } from '../schemas/donorAlert.schemas.js';

function handleServiceError(res: Response, next: NextFunction, err: unknown): void {
  if (err instanceof DonorAlertServiceError) {
    res.status(err.status).json({
      ...(err.code ? { code: err.code } : {}),
      error: err.message,
    });
    return;
  }
  next(err);
}

export const listDonorAlertsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const alerts = await listDonorAlerts(req.user!.userId);
    res.json({ alerts });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const markDonorAlertReadHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { alertId } = req.params;

  try {
    const alert = await markDonorAlertRead(req.user!.userId, alertId);
    res.json({
      message: 'تم تسجيل قراءة التنبيه.',
      alert,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const respondToDonorAlertHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { alertId } = req.params;
  const { status } = req.body as RespondToDonorAlertInput;

  try {
    const response = await respondToDonorAlert(req.user!.userId, alertId, status);
    res.json({
      message:
        response.status === 'ACCEPTED'
          ? 'تم تسجيل موافقتك على الاستعداد للتبرع.'
          : 'تم تسجيل اعتذارك عن الطلب.',
      response,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};
