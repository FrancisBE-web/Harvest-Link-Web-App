import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { coordinatorApi, type ManagedUser, type Role } from '../../api';
import { useUser } from '../../auth/AuthProvider';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Badge, Banner, Button, Card, Dialog, EmptyState, ErrorBanner, LoadMore, PageHead, PageSpinner, SelectField, TextAreaField, TextField, gap } from '../../components/ui';
import { DashboardHead } from '../../components/Layout';
import { formatDate, telHref } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';

const ROLE_LABEL: Record<Role, string> = { BUYER: 'Buyer', SUPPLIER: 'Supplier', COORDINATOR: 'Coordinator' };

export function UsersPage() {
  const [params, setParams] = useSearchParams();
  const role = (params.get('role') as Role | null) ?? undefined;
  const [q, setQ] = useState(params.get('q') ?? '');
  const search = useDebounced(q.trim());

  const list = useInfiniteQuery({
    queryKey: ['coord-users', role, search],
    queryFn: ({ pageParam, signal }) => coordinatorApi.users({ role, q: search || undefined, limit: 30, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <DashboardHead role="Coordinator" title="Buyers and suppliers" subtitle="Find people, check their activity, and manage access." />
      <div className="filters-grid">
        <TextField label="Search" type="search" placeholder="Name, business, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <SelectField
          label="Role"
          value={role ?? ''}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set('role', e.target.value);
            else next.delete('role');
            setParams(next, { replace: true });
          }}
        >
          <option value="">Everyone</option>
          <option value="BUYER">Buyers</option>
          <option value="SUPPLIER">Suppliers</option>
          <option value="COORDINATOR">Coordinators</option>
        </SelectField>
      </div>
      {list.isPending ? (
        <PageSpinner />
      ) : list.isError ? (
        <ErrorBanner error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No one found">Try another search.</EmptyState>
      ) : (
        <div className="table-card responsive-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Zone</th>
                <th>Contact</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link to={`/coordinator/users/${u.id}`}>{u.fullName}</Link>
                    {u.businessName && <div className="tiny muted">{u.businessName}</div>}
                  </td>
                  <td>{ROLE_LABEL[u.role]}</td>
                  <td>{u.zone?.name ?? '–'}</td>
                  <td className="small">
                    {u.email ?? '–'}
                    {u.phone && <div className="muted">{u.phone}</div>}
                  </td>
                  <td>
                    <UserStatus user={u} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
    </>
  );
}

function UserStatus({ user: u }: { user: ManagedUser }) {
  if (u.deleted) return <Badge>Deleted</Badge>;
  if (u.disabled) return <Badge tone="danger">Disabled</Badge>;
  if (!u.emailVerified) return <Badge tone="amber">Unverified</Badge>;
  return <Badge tone="green">Active</Badge>;
}

export function UserDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['coord-user', id], queryFn: ({ signal }) => coordinatorApi.user(id, signal) });
  return (
    <>
      <PageHead back={{ to: '/coordinator/users', label: 'People' }} title="Person" />
      <QueryState query={query}>{(u) => <UserView user={u} />}</QueryState>
    </>
  );
}

function UserView({ user: u }: { user: ManagedUser }) {
  const me = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const [disableOpen, setDisableOpen] = useState(false);
  const [reason, setReason] = useState('');

  const done = (next: ManagedUser, msg: string) => {
    qc.setQueryData(['coord-user', u.id], next);
    void qc.invalidateQueries({ queryKey: ['coord-users'] });
    toast.success(msg);
  };

  const disable = useMutation({
    mutationFn: () => coordinatorApi.disableUser(u.id, { reason: reason.trim() }),
    onSuccess: (next) => {
      setDisableOpen(false);
      setReason('');
      done(next, 'Account disabled and signed out everywhere.');
    },
    meta: { silent: true },
  });
  const enable = useMutation({
    mutationFn: () => coordinatorApi.enableUser(u.id),
    onSuccess: (next) => done(next, 'Account enabled.'),
  });

  const onDisable = (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim()) disable.mutate();
  };

  const isSelf = me.id === u.id;

  return (
    <Card>
      <div className="stack" style={gap(14)}>
        <div className="row between">
          <div>
            <h2>{u.fullName}</h2>
            <div className="muted small">
              {ROLE_LABEL[u.role]}
              {u.businessName && ` · ${u.businessName}`}
            </div>
          </div>
          <UserStatus user={u} />
        </div>
        <dl className="dl">
          <dt>Email</dt>
          <dd>{u.email ?? '–'}</dd>
          <dt>Phone</dt>
          <dd>{u.phone ? <a href={telHref(u.phone)}>{u.phone}</a> : '–'}</dd>
          <dt>Zone</dt>
          <dd>{u.zone?.name ?? '–'}</dd>
          <dt>Joined</dt>
          <dd>{formatDate(u.createdAt)}</dd>
        </dl>
        {u.disabled && u.disabledReason && <Banner tone="warn">Disabled: {u.disabledReason}</Banner>}
        {!u.deleted && !isSelf && (
          <div className="row">
            {u.disabled ? (
              <Button variant="secondary" loading={enable.isPending} onClick={() => enable.mutate()}>
                Enable account
              </Button>
            ) : (
              <Button variant="danger-outline" onClick={() => setDisableOpen(true)}>
                Disable account
              </Button>
            )}
          </div>
        )}
        {isSelf && <p className="small muted">This is you. Another coordinator must change your account status.</p>}
      </div>
      <Dialog open={disableOpen} onClose={() => setDisableOpen(false)} title={`Disable ${u.fullName}?`}>
        <form className="stack" onSubmit={onDisable} noValidate>
          <p className="small">They're signed out on every device and can't log in until you enable them.</p>
          <TextAreaField label="Reason (kept on record)" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          {disable.error && <ErrorBanner error={disable.error} />}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setDisableOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={disable.isPending} disabled={!reason.trim()}>
              Disable
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
