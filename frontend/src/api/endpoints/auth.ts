import { send } from '../client';
import type { AuthSession, InvitePreview, RequestBody } from '../types';

const opts = { skipAuth: true, skipAuthRefresh: true } as const;

export const authApi = {
  register: (body: RequestBody<'/v1/auth/register', 'post'>) =>
    send<{ message: string }>('post', '/v1/auth/register', body, opts),
  verifyEmail: (body: RequestBody<'/v1/auth/email/verify', 'post'>) =>
    send<AuthSession>('post', '/v1/auth/email/verify', body, opts),
  resendCode: (body: RequestBody<'/v1/auth/email/resend', 'post'>) =>
    send<{ message: string }>('post', '/v1/auth/email/resend', body, opts),
  login: (body: RequestBody<'/v1/auth/login', 'post'>) => send<AuthSession>('post', '/v1/auth/login', body, opts),
  logout: (all = false) =>
    send<void>('post', '/v1/auth/logout', undefined, { params: all ? { all: true } : undefined, skipAuthRefresh: true }),
  forgotPassword: (body: RequestBody<'/v1/auth/password/forgot', 'post'>) =>
    send<{ message: string }>('post', '/v1/auth/password/forgot', body, opts),
  resetPassword: (body: RequestBody<'/v1/auth/password/reset', 'post'>) =>
    send<void>('post', '/v1/auth/password/reset', body, opts),
  previewInvite: (body: RequestBody<'/v1/auth/invites/preview', 'post'>) =>
    send<InvitePreview>('post', '/v1/auth/invites/preview', body, opts),
  acceptInvite: (body: RequestBody<'/v1/auth/invites/accept', 'post'>) =>
    send<AuthSession>('post', '/v1/auth/invites/accept', body, opts),
};
