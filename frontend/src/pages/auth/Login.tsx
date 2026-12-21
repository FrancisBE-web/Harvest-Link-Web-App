import { useMutation } from '@tanstack/react-query';
import { type FormEvent, type InputHTMLAttributes, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiError, authApi } from '../../api';
import { useAuth } from '../../auth/AuthProvider';
import { homeFor, safeNext } from '../../auth/guards';
import { formatDateTime } from '../../lib/format';
import { useFormErrors } from '../../lib/useFormErrors';
import { AuthStory } from '../../components/Harvest';
import { Icon } from '../../components/Icon';

function AlertIcon() {
  return <Icon name="alert" size={16} />;
}

function TextInput({ label, help, ...props }: { label: string; help?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input {...props} />
      {help && <small className="field-hint">{help}</small>}
    </label>
  );
}

function lockMessage(err: ApiError) {
  const retryAt = typeof err.details.retryAt === 'string' ? err.details.retryAt : null;
  return retryAt
    ? `Log in is paused after too many tries. Try again after ${formatDateTime(retryAt)}, or reset your password.`
    : 'Log in is paused after too many tries. Try again later, or reset your password.';
}

function generalMessage(err: ApiError) {
  const parts = [err.message];
  if (err.retryAfterSeconds) parts.push(`Try again in ${err.retryAfterSeconds} s.`);
  if (err.requestId && err.status >= 500) parts.push(`Reference: ${err.requestId}`);
  return parts.join(' ');
}

export function LoginPage() {
  const { acceptSession, sessionExpired, bootError, retryBoot } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const { fieldErrors, formError, setFromError, setField, clear } = useFormErrors(['email', 'password'] as const);

  const login = useMutation({
    mutationFn: authApi.login,
    meta: { silent: true },
    onSuccess: (session) => {
      acceptSession(session);
      navigate(safeNext(params.get('next'), homeFor(session.user.role)), { replace: true });
    },
    onError: (err: ApiError) => {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        void authApi.resendCode({ email: email.trim() }).catch(() => undefined);
        navigate(`/verify?email=${encodeURIComponent(email.trim())}`);
        return;
      }
      setFromError(err);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setField('email', 'Enter a valid email address.');
      return;
    }
    if (!password) {
      setField('password', 'Enter your password.');
      return;
    }
    login.mutate({ email: trimmed, password });
  };

  const err = formError;
  const invalidLogin = err?.code === 'INVALID_CREDENTIALS';
  const attemptsLeft = invalidLogin ? Number(err.details.attemptsLeft ?? NaN) : NaN;
  const bannerText = invalidLogin
    ? `That email and password don’t match.${
        Number.isFinite(attemptsLeft) && attemptsLeft > 0
          ? ` You have ${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left, then log in pauses for 15 minutes.`
          : ''
      }`
    : null;

  const bootErr = bootError ? ApiError.from(bootError) : null;
  let notice: string | null = null;
  if (err && !invalidLogin) notice = err.code === 'ACCOUNT_LOCKED' ? lockMessage(err) : generalMessage(err);
  else if (bootErr && bootErr.code !== 'CANCELLED') notice = bootErr.message;
  else if (sessionExpired) notice = 'Your session ended. Log in again to continue.';

  const forgotHref = `/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`;

  return (
    <div className={`auth-layout${invalidLogin ? ' auth-invalid-login' : ''}`}>
      <AuthStory />
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          {invalidLogin && (
            <div className="mobile-auth-wordmark">
              Harvest<span>Link</span>
            </div>
          )}
          <div className="form-heading">
            <h2>Log in</h2>
          </div>
          {bannerText && (
            <div className="login-error-banner" role="alert">
              <AlertIcon />
              <span>{bannerText}</span>
            </div>
          )}
          <form onSubmit={submit} className="stack-form" noValidate>
            <TextInput
              label="Email address"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={fieldErrors.email ? true : undefined}
              className={fieldErrors.email ? 'input-error' : undefined}
              help={fieldErrors.email}
            />
            <TextInput
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={invalidLogin || fieldErrors.password ? true : undefined}
              className={invalidLogin || fieldErrors.password ? 'input-error' : undefined}
              help={fieldErrors.password}
            />
            {invalidLogin && <small className="field-hint login-password-help">Check the password, or reset it below.</small>}
            <Link className="text-link align-right" to={forgotHref}>
              Forgot password?
            </Link>
            {notice && (
              <p className="form-error" role="alert">
                {notice}
                {bootErr && !err && (
                  <>
                    {' '}
                    <button type="button" className="text-link" onClick={retryBoot}>
                      Try again
                    </button>
                  </>
                )}
              </p>
            )}
            <button className="button button-primary" type="submit" disabled={login.isPending}>
              <span>{login.isPending ? 'Logging in…' : 'Log in'}</span>
            </button>
          </form>
          <p className="auth-switch">
            New to HarvestLink?{' '}
            <Link className="text-link" to="/register">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
