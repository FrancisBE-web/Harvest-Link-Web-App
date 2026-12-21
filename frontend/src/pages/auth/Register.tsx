import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { authApi } from '../../api';
import { AuthStory } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { passwordProblem } from '../../lib/password';
import { useFormErrors } from '../../lib/useFormErrors';
import { useZones } from '../../lib/useZones';
import { FormError, Input } from './AuthBits';

type Role = 'BUYER' | 'SUPPLIER';
const FIELDS = ['fullName', 'businessName', 'email', 'phone', 'password', 'zoneId'] as const;

export function RegisterPage() {
  const navigate = useNavigate();
  const zones = useZones();
  const [role, setRole] = useState<Role>('BUYER');
  const [form, setForm] = useState({ business: '', email: '', phone: '', password: '', zoneId: '' });
  const [phoneCode, setPhoneCode] = useState('+234');
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(FIELDS);
  const update = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const zoneId = form.zoneId || zones.data?.[0]?.id || '';

  const register = useMutation({
    mutationFn: authApi.register,
    meta: { silent: true },
    onSuccess: () => navigate(`/verify?email=${encodeURIComponent(form.email.trim())}`),
    onError: setFromError,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    clear();
    const local: Partial<Record<(typeof FIELDS)[number], string>> = {};
    if (!form.business.trim()) local.businessName = 'Add your business or farm name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = 'Enter a valid email address.';
    if (form.phone.trim() && form.phone.replace(/\D/g, '').length < 7) local.phone = 'Enter a valid phone number, or leave it empty.';
    if (!zoneId) local.zoneId = 'Choose your zone.';
    const pw = passwordProblem(form.password);
    if (pw) local.password = pw;
    if (Object.keys(local).length) return setFieldErrors(local);
    const business = form.business.trim();
    register.mutate({
      role,
      fullName: business,
      businessName: business,
      email: form.email.trim(),
      phone: form.phone.trim() ? (form.phone.trim().startsWith('+') ? form.phone.trim() : `${phoneCode.trim() || '+234'}${form.phone.replace(/[^\d]/g, '').replace(/^0/, '')}`) : null,
      password: form.password,
      zoneId,
    });
  };

  const businessError = fieldErrors.businessName ?? fieldErrors.fullName;

  return (
    <div className="auth-layout account-create-layout">
      <AuthStory />
      <section className="account-create">
        <div className="account-create-card">
          <Link className="icon-button account-back" to="/login" aria-label="Back to log in">
            <Icon name="back" size={18} />
          </Link>
          <div className="auth-progress">
            <div>
              <i className="complete" />
              <i />
            </div>
            <small>Create account · step 1 of 2</small>
          </div>
          <h1>Create your account</h1>
          <p className="muted">Choose how you will use HarvestLink. You can’t change this later without contacting us.</p>
          <form onSubmit={submit} className="stack-form" noValidate>
            <span className="field-label role-choice-label">I am a</span>
            <div className="role-choice" role="group" aria-label="Account type">
              {(
                [
                  ['BUYER', 'Buyer', 'Restaurant, caterer, vendor or retailer'],
                  ['SUPPLIER', 'Supplier', 'Farmer, farmer group or aggregator'],
                ] as const
              ).map(([value, label, sub]) => (
                <button type="button" key={value} className={role === value ? 'selected' : ''} aria-pressed={role === value} onClick={() => setRole(value)}>
                  <span>{label}</span>
                  <small>{sub}</small>
                </button>
              ))}
            </div>
            <Input
              label="Business name"
              autoComplete="organization"
              value={form.business}
              onChange={(e) => update('business', e.target.value)}
              placeholder="e.g. Your business or farm name"
              error={businessError}
            />
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="you@example.com"
              hint="We send a 6-digit code to confirm this address."
              error={fieldErrors.email}
            />
            <label className="field">
              <span className="field-label">Phone number (optional)</span>
              <div className={`phone-field${fieldErrors.phone ? ' input-error' : ''}`}>
                <input
                  className="phone-code-input"
                  aria-label="Country calling code"
                  type="tel"
                  inputMode="tel"
                  maxLength={6}
                  placeholder="+234"
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value)}
                />
                <input
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="tel"
                  placeholder="803 123 4567"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  aria-invalid={fieldErrors.phone ? true : undefined}
                />
              </div>
              {fieldErrors.phone ? (
                <small className="field-hint field-error" role="alert">
                  {fieldErrors.phone}
                </small>
              ) : (
                <small className="field-hint">Only your coordinator sees it, to reach you on delivery day.</small>
              )}
            </label>
            <div className="form-grid">
              <label className="field">
                <span className="field-label">Zone</span>
                <select
                  value={zoneId}
                  onChange={(e) => update('zoneId', e.target.value)}
                  disabled={!zones.data?.length}
                  aria-invalid={fieldErrors.zoneId ? true : undefined}
                  className={fieldErrors.zoneId ? 'input-error' : undefined}
                >
                  {zones.data?.length ? (
                    zones.data.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))
                  ) : (
                    <option value="">{zones.isError ? 'Couldn’t load locations' : 'Loading locations…'}</option>
                  )}
                </select>
                {fieldErrors.zoneId && (
                  <small className="field-hint field-error" role="alert">
                    {fieldErrors.zoneId}
                  </small>
                )}
              </label>
              <Input
                label="Password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="8+ characters"
                error={fieldErrors.password}
              />
            </div>
            <FormError>{formError?.message}</FormError>
            <button className="button button-primary" type="submit" disabled={register.isPending}>
              <span>{register.isPending ? 'Creating…' : 'Create account'}</span>
            </button>
          </form>
          <p className="auth-flow-footer">
            Already registered?{' '}
            <Link className="text-link" to="/login">
              Log in
            </Link>
          </p>
          <p className="privacy-note">We only keep your name, email, phone and zone, under the Nigeria Data Protection Act 2023.</p>
        </div>
      </section>
    </div>
  );
}
