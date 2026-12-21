import { isAxiosError, isCancel } from 'axios';

export type ApiErrorCode =
  | 'VALIDATION'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHENTICATED'
  | 'EMAIL_NOT_VERIFIED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'EMAIL_IN_USE'
  | 'PHONE_IN_USE'
  | 'INVALID_CODE'
  | 'INVALID_TRANSITION'
  | 'BATCH_FULL'
  | 'BATCH_CLOSED'
  | 'BATCH_PAUSED'
  | 'BATCH_LOCKED'
  | 'DECISION_EXPIRED'
  | 'NO_ROLLOVER_TARGET'
  | 'REFRESH_RACE'
  | 'WINDOW_EXPIRED'
  | 'ALREADY_REPORTED'
  | 'OUT_OF_TOLERANCE'
  | 'PHOTO_NOT_UPLOADED'
  | 'ACCOUNT_IN_USE'
  | 'ACCOUNT_LOCKED'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'BAD_REQUEST'
  | 'INTERNAL'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'UPLOAD_FAILED'
  | 'UNKNOWN';

type ErrorEnvelope = {
  error?: { code?: string; message?: string; details?: Record<string, unknown> | null; requestId?: string };
};

const FALLBACK: Partial<Record<ApiErrorCode, string>> = {
  NETWORK: "Can't reach HarvestLink. Check your connection and try again.",
  TIMEOUT: 'That took too long. Check your connection and try again.',
  RATE_LIMITED: 'Too many attempts. Wait a moment and try again.',
  INTERNAL: 'Something went wrong on our side. Try again in a minute.',
  FORBIDDEN: "You don't have access to this.",
  NOT_FOUND: "We couldn't find that. It may have been removed.",
  UNAUTHENTICATED: 'Your session ended. Log in again.',
  PAYLOAD_TOO_LARGE: 'That file is too large.',
  UPLOAD_FAILED: "The photo didn't upload. Try again.",
  UNKNOWN: 'Something went wrong. Try again.',
};

export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: Record<string, unknown>;
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(init: {
    status: number;
    code: ApiErrorCode;
    message: string;
    details?: Record<string, unknown> | null;
    requestId?: string | null;
    retryAfterSeconds?: number | null;
  }) {
    super(init.message);
    this.status = init.status;
    this.code = init.code;
    this.details = init.details ?? {};
    this.requestId = init.requestId ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  get field(): string | null {
    return typeof this.details.field === 'string' ? this.details.field : null;
  }

  get isNetwork(): boolean {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT';
  }

  get isRetryable(): boolean {
    return this.isNetwork || this.status >= 500;
  }

  is(...codes: ApiErrorCode[]): boolean {
    return codes.includes(this.code);
  }

  static from(err: unknown): ApiError {
    if (err instanceof ApiError) return err;
    if (isCancel(err)) return new ApiError({ status: 0, code: 'CANCELLED', message: 'Request cancelled' });
    if (isAxiosError(err)) {
      if (!err.response) {
        const timeout = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
        const code: ApiErrorCode = timeout ? 'TIMEOUT' : 'NETWORK';
        return new ApiError({ status: 0, code, message: FALLBACK[code]! });
      }
      const { status, data, headers } = err.response;
      const body = (data ?? {}) as ErrorEnvelope;
      const code = (body.error?.code as ApiErrorCode | undefined) ?? codeForStatus(status);
      const retryAfter = Number(headers['retry-after']);
      return new ApiError({
        status,
        code,
        message: friendlyMessage(code, body.error?.message, status),
        details: body.error?.details ?? null,
        requestId: body.error?.requestId ?? (headers['x-request-id'] as string | undefined) ?? null,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
      });
    }
    return new ApiError({ status: 0, code: 'UNKNOWN', message: FALLBACK.UNKNOWN! });
  }
}

function codeForStatus(status: number): ApiErrorCode {
  if (status === 400) return 'BAD_REQUEST';
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 413) return 'PAYLOAD_TOO_LARGE';
  if (status === 423) return 'ACCOUNT_LOCKED';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'INTERNAL';
  return 'UNKNOWN';
}

function friendlyMessage(code: ApiErrorCode, serverMessage: string | undefined, status: number): string {
  if (status >= 500) return FALLBACK.INTERNAL!;
  if (serverMessage && serverMessage.trim()) return serverMessage;
  return FALLBACK[code] ?? FALLBACK.UNKNOWN!;
}

export function errorMessage(err: unknown): string {
  return ApiError.from(err).message;
}
