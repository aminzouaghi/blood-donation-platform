import { toArabicError } from './errors';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_BASE = rawApiUrl ? `${rawApiUrl.replace(/\/+$/, '')}/api` : '/api';

export type ForceLogoutReason = 'ORG_ARCHIVED' | 'SESSION_EXPIRED';

export interface ForceLogoutNotice {
  reason: ForceLogoutReason;
  message: string;
}

type ForceLogoutHandler = (notice: ForceLogoutNotice) => void;

let forceLogoutHandler: ForceLogoutHandler | null = null;

export function setForceLogoutHandler(handler: ForceLogoutHandler | null) {
  forceLogoutHandler = handler;
}

export class ApiError extends Error {
  status: number;
  details?: any;
  code?: string;
  handled?: boolean;

  constructor(message: string, status: number, details?: any, code?: string, handled?: boolean) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
    this.handled = handled;
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('blood_network_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const rawError = data?.error || data?.message || 'An unexpected error occurred';
    const translatedMessage = toArabicError(data || rawError);

    const isAuthEndpoint =
      endpoint.startsWith('/auth/login') ||
      endpoint.startsWith('/auth/register');

    let handled = false;

    // 1. 403 response for archived organization
    if (response.status === 403 && data?.code === 'ORG_ARCHIVED') {
      if (!isAuthEndpoint && forceLogoutHandler) {
        forceLogoutHandler({
          reason: 'ORG_ARCHIVED',
          message: translatedMessage,
        });
        handled = true;
      }
    }

    // 2. 401 Session expired for authenticated requests (excluding login and register)
    if (response.status === 401 && token && !isAuthEndpoint) {
      if (forceLogoutHandler) {
        forceLogoutHandler({
          reason: 'SESSION_EXPIRED',
          message: 'انتهت جلستك. يرجى تسجيل الدخول من جديد.',
        });
        handled = true;
      }
    }

    throw new ApiError(translatedMessage, response.status, data?.details, data?.code, handled);
  }

  return data as T;
}
