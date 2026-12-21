import axios, { type AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { ApiError } from './errors';
import { tokenStore } from './tokens';
import type { AuthSession } from './types';

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuth?: boolean;
    skipAuthRefresh?: boolean;
    _retried?: boolean;
  }
}

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

type SessionListener = (reason: 'expired' | 'signed-out') => void;
const sessionListeners = new Set<SessionListener>();

export function onSessionEnded(listener: SessionListener): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('harvestlink-auth') : null;

export function endSession(reason: 'expired' | 'signed-out', broadcast = true): void {
  tokenStore.clear();
  if (broadcast) channel?.postMessage({ type: 'signed-out' });
  sessionListeners.forEach((l) => l(reason));
}

channel?.addEventListener('message', (event: MessageEvent<{ type?: string }>) => {
  if (event.data?.type === 'signed-out') endSession('signed-out', false);
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let refreshInFlight: Promise<AuthSession> | null = null;

async function requestRefresh(attempt: number): Promise<AuthSession> {
  try {
    const res = await http.post<{ data: AuthSession }>('/v1/auth/refresh', undefined, {
      skipAuth: true,
      skipAuthRefresh: true,
    });
    return res.data.data;
  } catch (err) {
    const apiErr = ApiError.from(err);
    if (apiErr.code === 'REFRESH_RACE' && attempt === 0) {
      await sleep(400 + Math.random() * 400);
      return requestRefresh(1);
    }
    throw apiErr;
  }
}

export function refreshSession(): Promise<AuthSession> {
  if (!refreshInFlight) {
    refreshInFlight = requestRefresh(0)
      .then((session) => {
        tokenStore.set(session.accessToken, session.expiresIn);
        return session;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

http.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (config.skipAuth) return config;
  if (tokenStore.expiresWithin(15_000) && !config.skipAuthRefresh) {
    try {
      await refreshSession();
    } catch {
      return config;
    }
  }
  const token = tokenStore.get();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

http.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const apiError = ApiError.from(error);
    const config = error.config;

    const canRefresh =
      config && apiError.code === 'UNAUTHENTICATED' && !config.skipAuthRefresh && !config._retried;

    if (canRefresh) {
      config._retried = true;
      try {
        await refreshSession();
      } catch (refreshError) {
        const refreshApiError = ApiError.from(refreshError);
        if (!refreshApiError.isNetwork) endSession('expired');
        return Promise.reject(refreshApiError.isNetwork ? refreshApiError : apiError);
      }
      config.headers.delete('Authorization');
      return http.request(config);
    }

    if (apiError.code === 'UNAUTHENTICATED' && config?._retried) endSession('expired');

    if (import.meta.env.DEV && apiError.status >= 500) {
      console.error(`[api] ${config?.method?.toUpperCase()} ${config?.url} → ${apiError.status}`, apiError.requestId);
    }

    return Promise.reject(apiError);
  },
);

export async function getData<T>(url: string, params?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const res = await http.get<{ data: T }>(url, { params: clean(params), signal });
  return res.data.data;
}

export async function getPage<T>(
  url: string,
  params?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<{ data: T[]; nextCursor: string | null }> {
  const res = await http.get<{ data: T[]; meta: { nextCursor: string | null } }>(url, { params: clean(params), signal });
  return { data: res.data.data, nextCursor: res.data.meta.nextCursor };
}

export async function send<T>(
  method: 'post' | 'put' | 'patch' | 'delete',
  url: string,
  body?: unknown,
  options?: { params?: Record<string, unknown>; skipAuth?: boolean; skipAuthRefresh?: boolean },
): Promise<T> {
  const res = await http.request<{ data: T } | ''>({
    method,
    url,
    data: body,
    params: clean(options?.params),
    skipAuth: options?.skipAuth,
    skipAuthRefresh: options?.skipAuthRefresh,
  });
  return (res.data && typeof res.data === 'object' ? res.data.data : undefined) as T;
}

function clean(params?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!params) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out;
}

export const pathId = (id: string) => encodeURIComponent(id);
