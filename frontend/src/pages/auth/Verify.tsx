import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../../api';
import { useAuth } from '../../auth/AuthProvider';
import { homeFor } from '../../auth/guards';
import { AuthFrame } from '../../components/Layout';
import { useToast } from '../../components/Toast';
import { AuthProgress, BackButton, CodeFields, FormError } from './AuthBits';

const COOLDOWN = 45;

export function VerifyPage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const { acceptSession } = useAuth();
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(COOLDOWN);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = useMutation({
    mutationFn: authApi.verifyEmail,
    meta: { silent: true },
    onSuccess: (session) => {
      acceptSession(session);
      navigate(homeFor(session.user.role), { replace: true });
    },
  });

  const resend = useMutation({
    mutationFn: authApi.resendCode,
    meta: { silent: true },
    onSuccess: () => {
      setCooldown(COOLDOWN);
      setCode('');
      verify.reset();
      toast.success('New code sent. Check your inbox and spam folder.');
    },
    onError: (err) => {
      if (err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
      toast.error(err.message);
    },
  });

  if (!email) return <Navigate to="/register" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    verify.mutate({ email, code });
  };

  const invalid = verify.error?.code === 'INVALID_CODE';

  return (
    <AuthFrame className="auth-verify">
      <BackButton to="/register" />
      <AuthProgress step={2} total={2} label="Create account" />
      <div className="auth-step-heading">
        <h1>Confirm your email</h1>
        <p>
          Enter the 6-digit code we sent to <strong>{email}</strong>. It expires in 10 minutes.
        </p>
      </div>
      <form className="stack-form" onSubmit={submit} noValidate>
        <CodeFields value={code} onChange={setCode} invalid={invalid} />
        {cooldown > 0 ? (
          <p className="auth-code-timer">Send a new code in 0:{String(cooldown).padStart(2, '0')}</p>
        ) : (
          <button type="button" className="text-link auth-change-phone" disabled={resend.isPending} onClick={() => resend.mutate({ email })}>
            {resend.isPending ? 'Sending…' : 'Send a new code'}
          </button>
        )}
        <Link className="text-link auth-change-phone" to="/register">
          Wrong email? Change it
        </Link>
        <FormError>{verify.error?.message}</FormError>
        <button className="button button-primary" type="submit" disabled={verify.isPending || code.length !== 6}>
          <span>{verify.isPending ? 'Checking…' : 'Confirm email'}</span>
        </button>
      </form>
    </AuthFrame>
  );
}
