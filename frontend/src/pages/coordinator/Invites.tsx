import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { coordinatorApi } from '../../api';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Button, Card, EmptyState, ErrorBanner, TextField, gap } from '../../components/ui';
import { DashboardHead } from '../../components/Layout';
import { formatDateTime } from '../../lib/format';
import { useFormErrors } from '../../lib/useFormErrors';

export function InvitesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const { fieldErrors, formError, setFromError, clear } = useFormErrors(['email'] as const);
  const query = useQuery({ queryKey: ['coord-invites'], queryFn: ({ signal }) => coordinatorApi.invites(signal) });

  const create = useMutation({
    mutationFn: coordinatorApi.createInvite,
    onSuccess: (inv) => {
      setEmail('');
      void qc.invalidateQueries({ queryKey: ['coord-invites'] });
      toast.success(`Invite sent to ${inv.email}.`);
    },
    onError: setFromError,
  });

  const revoke = useMutation({
    mutationFn: coordinatorApi.revokeInvite,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['coord-invites'] });
      toast.success('Invite revoked.');
    },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    create.mutate({ email: email.trim() });
  };

  return (
    <>
      <DashboardHead role="Coordinator" title="Invites" subtitle="Invite another coordinator to your workspace." />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Card>
          <form className="stack" style={gap(12)} onSubmit={onSubmit} noValidate>
            <h2>Invite a coordinator</h2>
            <p className="small muted">They get an email link that works once and expires.</p>
            {formError && <ErrorBanner error={formError} />}
            <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
            <Button type="submit" loading={create.isPending} disabled={!email.trim()}>
              Send invite
            </Button>
          </form>
        </Card>
        <div className="stack">
          <h2>Pending</h2>
          <QueryState query={query}>
            {(invites) =>
              invites.length === 0 ? (
                <EmptyState title="No pending invites" />
              ) : (
                <div className="stack">
                  {invites.map((i) => (
                    <div key={i.id} className="info-card tight row between">
                      <div>
                        <div className="strong">{i.email}</div>
                        <div className="small muted">
                          Expires {formatDateTime(i.expiresAt)}
                          {i.invitedBy && ` · by ${i.invitedBy}`}
                        </div>
                      </div>
                      <Button
                        variant="danger-outline"
                        size="sm"
                        loading={revoke.isPending && revoke.variables === i.id}
                        onClick={() => revoke.mutate(i.id)}
                      >
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              )
            }
          </QueryState>
        </div>
      </div>
    </>
  );
}
