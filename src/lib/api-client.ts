import type { components } from './api-types';

export type UserAccount = components['schemas']['UserAccount'];
export type GameProfile = components['schemas']['GameProfile'];
export type PullRecord = components['schemas']['PullRecord'];
export type PityState = components['schemas']['PityState'];
export type CurrencyLedger = components['schemas']['CurrencyLedger'];
export type Banner = components['schemas']['Banner'];
export type ForecastPlan = components['schemas']['ForecastPlan'];
export type Notification = components['schemas']['AlertNotification'];
export type SyncEvent = components['schemas']['SyncEvent'];

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRedirect?: boolean } = {}
): Promise<T> {
  const { skipAuthRedirect, headers, ...rest } = options;
  const mergedHeaders: HeadersInit = {
    ...(rest.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };
  const res = await fetch(path, {
    credentials: 'include',
    headers: mergedHeaders,
    ...rest,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (res.status === 401) {
    if (!skipAuthRedirect && typeof window !== 'undefined') {
      const current = window.location.pathname;
      if (current !== '/login' && current !== '/register' && current !== '/workspace') {
        window.location.replace('/login');
      }
    }
    const errObj = (data as { error?: { code?: string; message?: string; details?: Record<string, unknown> } })?.error;
    throw new ApiError(
      401,
      errObj?.code || 'UNAUTHORIZED',
      errObj?.message || 'Authentication required',
      errObj?.details
    );
  }

  if (!res.ok) {
    const errObj = (data as { error?: { code?: string; message?: string; details?: Record<string, unknown> } })?.error;
    throw new ApiError(
      res.status,
      errObj?.code || `HTTP_${res.status}`,
      errObj?.message || res.statusText || 'Request failed',
      errObj?.details
    );
  }

  return data as T;
}
