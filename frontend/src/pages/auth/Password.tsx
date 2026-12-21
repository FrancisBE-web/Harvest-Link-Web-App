import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../../api';
import { Icon } from '../../components/Icon';
import { AuthFrame } from '../../components/Layout';
import { passwordProblem } from '../../lib/password';
import { useFormErrors } from '../../lib/useFormErrors';
import { AuthProgress, BackButton, CodeFields, FormError, Input } from './AuthBits';

export function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const { fieldErrors, formError, setFromError, setField, clear } = useFormErrors(['email'] as const);

  const forgot = useMutation({
    mutationFn: authApi.forgotPassword,
    meta: { silent: true },
    onSuccess: () => navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`),
    onError: setFromError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setField('email', 'Enter a valid email address.');
    forgot.mutate({ email: email.trim() });
  };

  return (
    <AuthFrame className="auth-forgot">
      <BackButton to="/login" />
      <AuthProgress step={1} />
      <div className="auth-step-heading">
        <h1>Reset your password</h1>
        <p>Enter your email address and we will send you a 6-digit code.</p>
      </div>
      <form className="stack-form" onSubmit={submit} noValidate>
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <FormError>{formError?.message}</FormError>
        <button className="button button-primary" type="submit" disabled={forgot.isPending}>
          <span>{forgot.isPending ? 'Sending…' : 'Send code'}</span>
        </button>
      </form>
      <p className="auth-flow-footer">
        Remembered it?{' '}
        <Link className="text-link" to="/login">
          Log in
        </Link>
      </p>
    </AuthFrame>
  );
}

const RESET_FIELDS = ['code', 'newPassword', 'confirm'] as const;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const email = params.get('email') ?? '';
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(RESET_FIELDS);

  const reset = useMutation({
    mutationFn: authApi.resetPassword,
    meta: { silent: true },
    onSuccess: () => navigate(`/reset-password/done?email=${encodeURIComponent(email)}`, { replace: true }),
    onError: (err) => {
      if (err.code === 'INVALID_CODE') return setFieldErrors({ code: err.message });
      setFromError(err);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    if (code.length !== 6) return setFieldErrors({ code: 'Enter the 6-digit code.' });
    const pw = passwordProblem(newPassword);
    if (pw) return setFieldErrors({ newPassword: pw });
    if (newPassword !== confirm) return setFieldErrors({ confirm: 'Passwords do not match.' });
    reset.mutate({ email, code, newPassword });
  };

  if (!email) {
    return (
      <AuthFrame className="auth-reset">
        <BackButton to="/forgot-password" />
        <div className="auth-step-heading">
          <h1>Start from “Forgot password”</h1>
          <p>We need your email address to know which account to reset.</p>
        </div>
        <Link className="button button-primary" to="/forgot-password">
          <span>Reset my password</span>
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame className="auth-reset">
      <BackButton to={`/forgot-password?email=${encodeURIComponent(email)}`} />
      <AuthProgress step={2} />
      <div className="auth-step-heading">
        <h1>Set a new password</h1>
        <p>
          Enter the code sent to <strong>{email}</strong>, then choose a new password.
        </p>
      </div>
      <form className="stack-form" onSubmit={submit} noValidate>
        <CodeFields value={code} onChange={setCode} invalid={Boolean(fieldErrors.code)} />
        {fieldErrors.code && (
          <small className="field-hint field-error" role="alert">
            {fieldErrors.code}
          </small>
        )}
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={fieldErrors.newPassword}
        />
        {!fieldErrors.newPassword && <small className="field-hint">At least 8 characters. Don’t use your email address.</small>}
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={fieldErrors.confirm}
        />
        <FormError>{formError?.message}</FormError>
        <button className="button button-primary" type="submit" disabled={reset.isPending}>
          <span>{reset.isPending ? 'Saving…' : 'Save new password'}</span>
        </button>
      </form>
      <p className="auth-flow-footer">
        No code?{' '}
        <Link className="text-link" to={`/forgot-password?email=${encodeURIComponent(email)}`}>
          Send a new one
        </Link>
      </p>
    </AuthFrame>
  );
}

export function ResetDonePage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  return (
    <AuthFrame className="auth-changed">
      <div className="auth-success-brand">
        Harvest<span>Link</span>
      </div>
      <AuthProgress step={3} />
      <span className="auth-success-mark">
        <Icon name="check" size={26} />
      </span>
      <div className="auth-step-heading">
        <h1>Password changed</h1>
        <p>You can log in with your new password. For your safety we logged you out on your other devices.</p>
      </div>
      <Link className="button button-primary" to={`/login${email ? `?email=${encodeURIComponent(email)}` : ''}`}>
        <span>Log in</span>
      </Link>
    </AuthFrame>
  );
}
