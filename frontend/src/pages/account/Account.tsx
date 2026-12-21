import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { meApi, type Profile } from '../../api';
import { useAuth, useUser } from '../../auth/AuthProvider';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Badge, Banner, Button, Dialog, ErrorBanner, PageHead, SelectField, Spinner, TextField, gap } from '../../components/ui';
import { downloadJson } from '../../lib/download';
import { formatDate, telHref, timeAgo } from '../../lib/format';
import { passwordProblem } from '../../lib/password';
import { useFormErrors } from '../../lib/useFormErrors';
import { useZones } from '../../lib/useZones';

type Panel = 'profile' | 'zone' | 'password' | 'devices' | 'data' | 'help';

const PANEL_TITLES: Record<Panel, string> = {
  profile: 'Business details',
  zone: 'Delivery zone',
  password: 'Change password',
  devices: 'Devices',
  data: 'Your data',
  help: 'Help',
};

const roleLabel = { BUYER: 'Buyer', SUPPLIER: 'Supplier', COORDINATOR: 'Coordinator' } as const;

export function AccountPage() {
  const user = useUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const name = user.businessName || user.fullName;
  const initials = name
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'HL';

  const doLogout = async (all: boolean) => {
    setLoggingOut(true);
    await logout({ all });
    navigate('/login', { replace: true });
  };

  const row = (key: Panel, sub: string) => (
    <button key={key} type="button" onClick={() => setPanel(key)}>
      <span>
        <strong>{PANEL_TITLES[key]}</strong>
        <small>{sub}</small>
      </span>
      <b aria-hidden="true">›</b>
    </button>
  );

  const close = () => setPanel(null);

  return (
    <div className="content-width narrow-page">
      <PageHead eyebrow="YOUR PROFILE" title="Account" />
      <div className="profile-card">
        <span className="avatar large">{initials}</span>
        <div>
          <strong>{name}</strong>
          <span>
            {roleLabel[user.role]}
            {user.zone ? ` · ${user.zone.name}` : ''} · {user.email}
          </span>
        </div>
      </div>
      <section className="settings-card">
        {row('profile', user.businessName ? `${user.businessName}, ${user.fullName}` : user.fullName)}
        {user.role !== 'COORDINATOR' && row('zone', user.zone?.name ?? 'Not set')}
        {row('password', `Last changed ${formatDate(user.passwordChangedAt)}`)}
      </section>
      <section className="settings-card">
        {row('devices', 'Where you are signed in')}
        {row('data', 'See or delete what HarvestLink stores')}
        {user.role !== 'COORDINATOR' && row('help', 'Contact your coordinator')}
      </section>
      <Button variant="danger-text" loading={loggingOut} onClick={() => void doLogout(false)}>
        Log out
      </Button>
      <p className="privacy-note">Logging out ends this session on this device only.</p>

      <Dialog open={panel !== null} onClose={close} title={panel ? PANEL_TITLES[panel] : ''}>
        {panel === 'profile' && <ProfileForm onDone={close} />}
        {panel === 'zone' && <ProfileForm onDone={close} zoneOnly />}
        {panel === 'password' && <PasswordForm onDone={close} />}
        {panel === 'devices' && <SessionsPanel onLogoutAll={() => void doLogout(true)} loggingOut={loggingOut} />}
        {panel === 'data' && <DataPanel />}
        {panel === 'help' && <CoordinatorPanel />}
      </Dialog>
    </div>
  );
}

const PROFILE_FIELDS = ['fullName', 'businessName', 'phone', 'zoneId'] as const;

function ProfileForm({ onDone, zoneOnly = false }: { onDone: () => void; zoneOnly?: boolean }) {
  const user = useUser();
  const { setUser } = useAuth();
  const zones = useZones();
  const toast = useToast();
  const qc = useQueryClient();
  const toForm = (u: Profile) => ({ fullName: u.fullName, businessName: u.businessName ?? '', phone: u.phone ?? '', zoneId: u.zone?.id ?? '' });
  const [form, setForm] = useState(() => toForm(user));
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(PROFILE_FIELDS);

  const save = useMutation({
    mutationFn: meApi.updateProfile,
    onSuccess: (next) => {
      setUser(next);
      setForm(toForm(next));
      void qc.invalidateQueries({ queryKey: ['marketplace'] });
      void qc.invalidateQueries({ queryKey: ['market-days'] });
      void qc.invalidateQueries({ queryKey: ['my-coordinator'] });
      toast.success('Profile saved.');
      onDone();
    },
    onError: setFromError,
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    if (!form.fullName.trim()) return setFieldErrors({ fullName: 'Enter your name.' });
    const body: Parameters<typeof meApi.updateProfile>[0] = {};
    if (form.fullName.trim() !== user.fullName) body.fullName = form.fullName.trim();
    if ((form.businessName.trim() || null) !== user.businessName) body.businessName = form.businessName.trim() || null;
    if ((form.phone.trim() || null) !== user.phone) body.phone = form.phone.trim() || null;
    if (form.zoneId && form.zoneId !== user.zone?.id) body.zoneId = form.zoneId;
    if (Object.keys(body).length === 0) return toast.show('Nothing to save.');
    save.mutate(body);
  };

  return (
      <form className="stack-form" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner error={formError} />}
        {!zoneOnly && (
          <>
            <TextField label="Business name" value={form.businessName} onChange={set('businessName')} error={fieldErrors.businessName} />
            <TextField label="Contact person" value={form.fullName} onChange={set('fullName')} error={fieldErrors.fullName} />
            <TextField label="Email address" value={user.email} disabled hint="Contact your coordinator to change your email." />
            <TextField label="Phone (optional)" type="tel" value={form.phone} onChange={set('phone')} error={fieldErrors.phone} />
          </>
        )}
        {user.role !== 'COORDINATOR' && (zoneOnly || !user.zone) && (
          <SelectField label="Delivery zone" value={form.zoneId} onChange={set('zoneId')} error={fieldErrors.zoneId}>
            <option value="">Choose a zone</option>
            {zones.data?.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </SelectField>
        )}
        <Button type="submit" loading={save.isPending}>
          Save
        </Button>
      </form>
  );
}

const PW_FIELDS = ['currentPassword', 'newPassword', 'confirm'] as const;

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(PW_FIELDS);

  const change = useMutation({
    mutationFn: meApi.changePassword,
    onSuccess: async () => {
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed. Other devices were signed out.');
      onDone();
      const fresh = await meApi.profile().catch(() => null);
      if (fresh) setUser(fresh);
    },
    onError: (err) => {
      if (err.code === 'INVALID_CREDENTIALS') return setFieldErrors({ currentPassword: 'That password is wrong.' });
      setFromError(err);
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    const pw = passwordProblem(form.newPassword);
    if (pw) return setFieldErrors({ newPassword: pw });
    if (form.newPassword !== form.confirm) return setFieldErrors({ confirm: "Passwords don't match." });
    change.mutate({ currentPassword: form.currentPassword, newPassword: form.newPassword });
  };

  return (
      <form className="stack-form" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner error={formError} />}
        <TextField label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={fieldErrors.currentPassword} />
        <TextField label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={fieldErrors.newPassword} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={fieldErrors.confirm} />
        <Button type="submit" loading={change.isPending} disabled={!form.currentPassword || !form.newPassword}>
          Change password
        </Button>
      </form>
  );
}

function CoordinatorPanel() {
  const query = useQuery({ queryKey: ['my-coordinator'], queryFn: ({ signal }) => meApi.coordinator(signal), staleTime: 10 * 60_000 });
  return (
      <QueryState query={query}>
          {(c) =>
            c ? (
              <div className="row between">
                <span>
                  Your coordinator: <strong>{c.name}</strong>
                </span>
                <a className="button button-outline button-sm" href={telHref(c.phone)}>
                  Call coordinator
                </a>
              </div>
            ) : (
              <p className="small muted">No coordinator phone is listed for your zone yet.</p>
            )
          }
      </QueryState>
  );
}

function SessionsPanel({ onLogoutAll, loggingOut }: { onLogoutAll: () => void; loggingOut: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: ['my-sessions'], queryFn: ({ signal }) => meApi.sessions(signal) });
  const signOut = useMutation({
    mutationFn: meApi.signOutDevice,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['my-sessions'] });
      toast.success('Device signed out.');
    },
  });

  return (
    <div className="stack" style={gap(10)}>
        <QueryState query={query}>
          {(sessions) => (
            <div className="stack" style={gap(8)}>
              {sessions.map((s) => (
                <div key={s.id} className="row between info-card tight alt">
                  <div>
                    <div className="strong small">{describeAgent(s.userAgent)}</div>
                    <div className="tiny muted">
                      Signed in {formatDate(s.signedInAt)} · active {timeAgo(s.lastActiveAt)}
                    </div>
                  </div>
                  {s.current ? (
                    <Badge tone="green">This device</Badge>
                  ) : (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      loading={signOut.isPending && signOut.variables === s.id}
                      onClick={() => signOut.mutate(s.id)}
                    >
                      Sign out
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </QueryState>
        <Button variant="danger-outline" loading={loggingOut} onClick={onLogoutAll}>
          Log out everywhere
        </Button>
      </div>
  );
}

function describeAgent(ua: string | null): string {
  if (!ua) return 'Unknown device';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${browser} on ${os}`;
}

function DataPanel() {
  const toast = useToast();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');

  const exportData = useMutation({
    mutationFn: meApi.exportData,
    onSuccess: (data) => {
      downloadJson(`harvestlink-data-${new Date().toISOString().slice(0, 10)}.json`, data);
      toast.success('Your data was downloaded.');
    },
  });

  const remove = useMutation({
    mutationFn: () => meApi.deleteAccount({ password }),
    onSuccess: async () => {
      setDeleteOpen(false);
      await logout();
      navigate('/login', { replace: true });
    },
    meta: { silent: true },
  });

  const inUse = remove.error?.code === 'ACCOUNT_IN_USE' ? remove.error : null;

  return (
    <>
      <div className="stack" style={gap(10)}>
        <p className="small muted">Download everything we hold about you, or delete your account. Deletion removes your name, email and phone.</p>
        <div className="row">
          <Button variant="secondary" loading={exportData.isPending} onClick={() => exportData.mutate()}>
            Download my data
          </Button>
          <Button variant="danger-outline" onClick={() => setDeleteOpen(true)}>
            Delete account
          </Button>
        </div>
      </div>
      {deleteOpen && (
      <div className="stack" style={gap(10)}>
        <h3>Delete your account?</h3>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) remove.mutate();
          }}
          noValidate
        >
          <Banner tone="warn">This can't be undone. Order history stays for accounting, without your personal details.</Banner>
          {inUse ? (
            <Banner tone="error">
              {inUse.message}
              {typeof inUse.details.activeOrders === 'number' && (
                <div className="small">
                  Active orders: {String(inUse.details.activeOrders)} · active batches: {String(inUse.details.activeBatches ?? 0)}
                </div>
              )}
            </Banner>
          ) : (
            remove.error && <ErrorBanner error={remove.error} />
          )}
          <TextField
            label="Confirm with your password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={remove.error?.code === 'INVALID_CREDENTIALS' ? 'That password is wrong.' : undefined}
          />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteOpen(false);
                setPassword('');
                remove.reset();
              }}
            >
              Keep account
            </Button>
            <Button type="submit" variant="danger" loading={remove.isPending} disabled={!password}>
              {remove.isPending ? <Spinner /> : 'Delete account'}
            </Button>
          </div>
        </form>
      </div>
      )}
    </>
  );
}
