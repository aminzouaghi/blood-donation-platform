import { Request, Response, NextFunction } from 'express';
import {
  BloodRequestServiceError,
  cancelBloodRequest,
  closeBloodRequest,
  createBloodRequestAndDispatchAlerts,
  getBloodRequestById,
  listAdminBloodRequests,
  listBloodRequests,
  retryBloodRequestAlertDispatch,
} from '../services/bloodRequest.service.js';
import {
  confirmDonorDonation,
  discloseDonorContact,
  DonorResponseServiceError,
  listRequestDonorResponses,
} from '../services/donorResponse.service.js';
import {
  confirmOrgOfferReceipt,
  listRequestOrgResponses,
  OrgResponseServiceError,
  reserveOrgOffer,
} from '../services/orgResponse.service.js';
import {
  CancelBloodRequestInput,
  ConfirmDonorDonationInput,
  ConfirmOrgOfferReceiptInput,
  CreateBloodRequestInput,
  ListAdminBloodRequestsQueryInput,
  ListBloodRequestsQueryInput,
} from '../schemas/bloodRequest.schemas.js';

function handleServiceError(res: Response, next: NextFunction, err: unknown): void {
  if (
    err instanceof BloodRequestServiceError ||
    err instanceof DonorResponseServiceError ||
    err instanceof OrgResponseServiceError
  ) {
    res.status(err.status).json({
      ...(err.code ? { code: err.code } : {}),
      ...(err.code === 'ORG_ARCHIVED' ? { message: err.message } : {}),
      error: err.message,
    });
    return;
  }
  next(err);
}

export const createBloodRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const body = req.body as CreateBloodRequestInput;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const { bloodRequest, alerts } = await createBloodRequestAndDispatchAlerts(
      actor,
      body
    );
    res.status(201).json({
      message: 'تم تسجيل طلب الدم بنجاح.',
      bloodRequest,
      alerts,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const retryBloodRequestAlertsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const alerts = await retryBloodRequestAlertDispatch(actor, id);
    res.json({
      message:
        alerts.status === 'FAILED'
          ? 'تعذر إرسال التنبيهات حاليًا، يرجى إعادة المحاولة.'
          : 'تمت معالجة إرسال التنبيهات للطلب.',
      alerts,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const listRequestDonorResponsesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const { id } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const result = await listRequestDonorResponses(actor, id);
    res.json(result);
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const discloseDonorContactHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');

  const { id, responseId } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const contact = await discloseDonorContact(actor, id, responseId);
    res.json(contact);
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const listRequestOrgResponsesHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const { id } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const result = await listRequestOrgResponses(actor, id);
    res.json(result);
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const reserveOrgOfferHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const { id, responseId } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const result = await reserveOrgOffer(actor, id, responseId);
    res.json({
      message: 'تم حجز عرض المؤسسة لمدة 60 دقيقة.',
      ...result,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const confirmOrgOfferReceiptHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const { id, responseId } = req.params;
  const { disposition } = req.body as ConfirmOrgOfferReceiptInput;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const result = await confirmOrgOfferReceipt(actor, id, responseId, disposition);
    const message =
      disposition === 'ADD_TO_STOCK'
        ? result.requestStatus === 'FULFILLED'
          ? 'تم تأكيد استلام الوحدات، إضافتها إلى مخزونكم، واكتمال الطلب بنجاح.'
          : 'تم تأكيد استلام الوحدات وإضافتها إلى مخزونكم بنجاح.'
        : result.requestStatus === 'FULFILLED'
          ? 'تم تأكيد استلام الوحدات واكتمل الطلب بنجاح.'
          : 'تم تأكيد استلام الوحدات واقتطاعها من المخزون بنجاح.';
    res.json({
      message,
      ...result,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const confirmDonorDonationHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');

  const { id, responseId } = req.params;
  const { units } = (req.body || {}) as ConfirmDonorDonationInput;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const result = await confirmDonorDonation(actor, id, responseId, units ?? 1);
    res.json({
      message:
        result.requestStatus === 'FULFILLED'
          ? 'تم تسجيل التبرع واكتمل الطلب بنجاح.'
          : 'تم تسجيل تبرع المتبرع بنجاح.',
      ...result,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const closeBloodRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const bloodRequest = await closeBloodRequest(actor, id);
    res.json({
      message: 'تم إغلاق طلب الدم المكتمل بنجاح.',
      bloodRequest,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const listBloodRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { status, excludeCancelled, days, page, limit } =
    req.query as unknown as ListBloodRequestsQueryInput;
  const organizationId = req.user!.organizationId!;

  try {
    const result = await listBloodRequests(organizationId, {
      status,
      excludeCancelled,
      days,
      page,
      limit,
    });
    res.json(result);
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const getBloodRequestByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const organizationId = req.user!.organizationId!;

  try {
    const bloodRequest = await getBloodRequestById(organizationId, id);
    res.json({ bloodRequest });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const cancelBloodRequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const { reason } = req.body as CancelBloodRequestInput;
  const actor = {
    userId: req.user!.userId,
    organizationId: req.user!.organizationId!,
  };

  try {
    const bloodRequest = await cancelBloodRequest(actor, id, reason);
    res.json({
      message: 'تم إلغاء طلب الدم بنجاح.',
      bloodRequest,
    });
  } catch (err) {
    handleServiceError(res, next, err);
  }
};

export const listAdminBloodRequestsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { status, excludeCancelled, days, page, limit } =
    req.query as unknown as ListAdminBloodRequestsQueryInput;

  try {
    const result = await listAdminBloodRequests({
      status,
      excludeCancelled,
      days,
      page,
      limit,
    });
    res.json(result);
  } catch (err) {
    handleServiceError(res, next, err);
  }
};
