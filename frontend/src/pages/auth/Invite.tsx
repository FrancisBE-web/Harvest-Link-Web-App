import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { authApi } from '../../api';
import { useAuth } from '../../auth/AuthProvider';
import { Brand } from '../../components/Harvest';
import { AuthFrame } from '../../components/Layout';
import { PageSpinner } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { passwordProblem } from '../../lib/password';
import { useFormErrors } from '../../lib/useFormErrors';
import { FormError, Input } from './AuthBits';

const FIELDS = ['fullName', 'phone', 'password', 'confirm'] as const;

function readTokenOnce(): string {
  const url = new URL(window.location.href);
  const fromQuery = url.searchParams.get('token');
  if (fromQuery) {
    sessionStorage.setItem('hl-invite-token', fromQuery);
    url.searchParams.delete('token');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    return fromQuery;
  }
  return sessionStorage.getItem('hl-invite-token') ?? '';
}

export function InvitePage() {
  const navigate = useNavigate();
  const { acceptSession } = useAuth();
  const [token] = useState(readTokenOnce);
  const [form, setForm] = useState({ fullName: '', phone: '', password: '', confirm: '' });
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(FIELDS);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const preview = useQuery({
    queryKey: ['invite-preview', token],
    queryFn: () => authApi.previewInvite({ token }),
    enabled: token.length > 0,
    retry: false,
    meta: { silent: true },
  });

  const accept = useMutation({
    mutationFn: authApi.acceptInvite,
    meta: { silent: true },
    onSuccess: (session) => {
      sessionStorage.removeItem('hl-invite-token');
      acceptSession(session);
      navigate('/coordinator', { replace: true });
    },
    onError: setFromError,
  });

  useEffect(() => {
    if (preview.isError && !preview.error.isNetwork) sessionStorage.removeItem('hl-invite-token');
  }, [preview.isError, preview.error]);

  if (!token || preview.isError) {
    const network = preview.isError && preview.error.isNetwork;
    return (
      <AuthFrame className="auth-invite">
        <Brand />
        <div className="auth-step-heading">
          <h1>{network ? 'We couldn’t check this invite' : 'Invite link required'}</h1>
          <p>
            {network
              ? 'Check your connection and try again.'
              : token
                ? 'This invite has expired, was revoked or was already used. Ask a coordinator for a new one.'
                : 'Coordinator accounts are created by a HarvestLink administrator.'}
          </p>
        </div>
        {network ? (
          <button className="button button-primary" type="button" onClick={() => void preview.refetch()}>
            <span>Try again</span>
          </button>
        ) : (
          <Link className="button button-primary" to="/login">
            <span>Back to log in</span>
          </Link>
        )}
      </AuthFrame>
    );
  }
  if (preview.isPending) {
    return (
      <AuthFrame className="auth-invite">
        <PageSpinner />
      </AuthFrame>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    const local: Partial<Record<(typeof FIELDS)[number], string>> = {};
    if (!form.fullName.trim()) local.fullName = 'Enter your name.';
    const pw = passwordProblem(form.password);
    if (pw) local.password = pw;
    else if (form.password !== form.confirm) local.confirm = 'Passwords do not match.';
    if (Object.keys(local).length) return setFieldErrors(local);
    accept.mutate({ token, fullName: form.fullName.trim(), password: form.password, phone: form.phone.trim() || null });
  };

  return (
    <AuthFrame className="auth-invite">
      <div className="auth-success-brand">
        Harvest<span>Link</span>
      </div>
      <div className="auth-step-heading">
        <h1>Join as pilot coordinator</h1>
        <p>
          {preview.data.invitedBy ? `${preview.data.invitedBy} invited ` : 'Your HarvestLink administrator invited '}
          <strong>{preview.data.email}</strong> to coordinate batches.
        </p>
      </div>
      <form className="stack-form" onSubmit={submit} noValidate>
        <Input label="Your name" autoComplete="name" value={form.fullName} onChange={set('fullName')} placeholder="e.g. Ada Okafor" error={fieldErrors.fullName} />
        <Input
          label="Phone number (optional)"
          type="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={set('phone')}
          placeholder="0803 123 4567"
          hint="Buyers see it on their order tracker so they can call you."
          error={fieldErrors.phone}
        />
        <Input label="Create password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={fieldErrors.password} />
        {!fieldErrors.password && <small className="field-hint">At least 8 characters.</small>}
        <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={fieldErrors.confirm} />
        <p className="auth-invite-note">
          This private invite works once and expires {formatDateTime(preview.data.expiresAt)}. Coordinator accounts can only be created by invite.
        </p>
        <FormError>{formError?.message}</FormError>
        <button className="button button-primary" type="submit" disabled={accept.isPending}>
          <span>{accept.isPending ? 'Accepting…' : 'Accept invite'}</span>
        </button>
      </form>
      <p className="auth-flow-footer">
        Not you?{' '}
        <Link className="text-link" to="/login">
          Ignore this message
        </Link>{' '}
        and nothing changes.
      </p>
    </AuthFrame>
  );
}
