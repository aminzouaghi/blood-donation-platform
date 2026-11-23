import { toArabicError } from './errors';

const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  details?: any;
  code?: string;

  constructor(message: string, status: number, details?: any, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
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

    // Centralized handling for archived organization 403 response
    if (response.status === 403 && data?.code === 'ORG_ARCHIVED') {
      localStorage.removeItem('blood_network_token');

      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        sessionStorage.setItem('blood_network_archived_alert', translatedMessage);
        window.location.href = '/login';
      }
    }

    throw new ApiError(translatedMessage, response.status, data?.details, data?.code);
  }

  return data as T;
}
