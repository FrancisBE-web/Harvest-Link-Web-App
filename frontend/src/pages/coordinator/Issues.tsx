import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { coordinatorApi, type IssueDetail } from '../../api';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadMore, PageHead, PageSpinner, Stepper, TextAreaField, gap } from '../../components/ui';
import { DashboardHead } from '../../components/Layout';
import { cropLabel, formatDateTime, formatDay, formatKobo, issueCategoryLabel, telHref, timeAgo, unitLabel } from '../../lib/format';

type IssueStatus = 'OPEN' | 'CREDITED' | 'REJECTED';
const tone = (s: IssueStatus) => (s === 'OPEN' ? 'amber' : s === 'CREDITED' ? 'green' : 'neutral');

export function IssuesPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as IssueStatus | null) ?? undefined;
  const list = useInfiniteQuery({
    queryKey: ['coord-issues', status],
    queryFn: ({ pageParam, signal }) => coordinatorApi.issues({ status, limit: 30, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <DashboardHead role="Coordinator" title="Alerts and issues" subtitle="Review problems buyers reported after delivery." />
      <div className="choice-pills" role="group" aria-label="Status" style={{ marginBottom: 16 }}>
        {(['ALL', 'OPEN', 'CREDITED', 'REJECTED'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={(status ?? 'ALL') === s} onClick={() => setParams(s === 'ALL' ? {} : { status: s }, { replace: true })}>
            {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      {list.isPending ? (
        <PageSpinner />
      ) : list.isError ? (
        <ErrorBanner error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No issues">Nothing reported{status ? ' with this status' : ''}.</EmptyState>
      ) : (
        <div className="stack">
          {rows.map((i) => (
            <Link key={i.id} to={`/coordinator/issues/${i.id}`} className="info-card card-link tight row between">
              <div>
                <div className="strong">
                  {issueCategoryLabel[i.category]} · {i.affectedQty} affected
                </div>
                <div className="small muted">
                  {i.buyer.businessName ?? i.buyer.name} · {cropLabel[i.batch.crop]} · {i.batch.zone} · {timeAgo(i.createdAt)}
                </div>
              </div>
              <Badge tone={tone(i.status)}>{i.status.toLowerCase()}</Badge>
            </Link>
          ))}
        </div>
      )}
      <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
    </>
  );
}

export function IssueDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['coord-issue', id], queryFn: ({ signal }) => coordinatorApi.issue(id, signal), staleTime: 60_000 });
  return (
    <>
      <PageHead back={{ to: '/coordinator/issues', label: 'Issues' }} title="Issue" />
      <QueryState query={query}>{(i) => <IssueView issue={i} />}</QueryState>
    </>
  );
}

function IssueView({ issue: i }: { issue: IssueDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [photoFailed, setPhotoFailed] = useState(false);
  const [mode, setMode] = useState<'CREDIT' | 'REJECT'>('CREDIT');
  const [credited, setCredited] = useState(i.affectedQty);
  const [note, setNote] = useState('');

  const resolve = useMutation({
    mutationFn: () =>
      coordinatorApi.resolveIssue(
        i.id,
        mode === 'CREDIT' ? { action: 'CREDIT', creditedQty: credited, note: note.trim() || null } : { action: 'REJECT', note: note.trim() },
      ),
    onSuccess: (next) => {
      qc.setQueryData(['coord-issue', i.id], next);
      void qc.invalidateQueries({ queryKey: ['coord-issues'] });
      void qc.invalidateQueries({ queryKey: ['coord-dashboard'] });
      toast.success(mode === 'CREDIT' ? 'Credit applied.' : 'Issue rejected.');
    },
    onError: (err) => {
      if (err.is('CONFLICT', 'INVALID_TRANSITION')) void qc.invalidateQueries({ queryKey: ['coord-issue', i.id] });
    },
    meta: { silent: true },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'REJECT' && !note.trim()) return;
    resolve.mutate();
  };

  const maxCredit = i.reservation.deliveredQty ?? i.reservation.quantity;

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <Card>
        <div className="stack" style={gap(12)}>
          <div className="row between">
            <h2>{issueCategoryLabel[i.category]}</h2>
            <Badge tone={tone(i.status)}>{i.status.toLowerCase()}</Badge>
          </div>
          {photoFailed ? (
            <div className="banner warn">
              <div className="banner-body">
                The photo link expired. <button type="button" className="button button-ghost button-sm" onClick={() => { setPhotoFailed(false); void qc.invalidateQueries({ queryKey: ['coord-issue', i.id] }); }}>Reload</button>
              </div>
            </div>
          ) : (
            <a href={i.photoUrl} target="_blank" rel="noopener noreferrer">
              <img src={i.photoUrl} alt="Photo the buyer sent" className="photo-preview" onError={() => setPhotoFailed(true)} referrerPolicy="no-referrer" />
            </a>
          )}
          {i.note && <p>“{i.note}”</p>}
          <dl className="dl">
            <dt>Affected</dt>
            <dd>
              {i.affectedQty} of {i.reservation.deliveredQty ?? i.reservation.quantity} {unitLabel(i.batch.unit)}
            </dd>
            <dt>Value</dt>
            <dd>{formatKobo(i.affectedQty * i.reservation.unitPriceKobo)}</dd>
            <dt>Batch</dt>
            <dd>
              {cropLabel[i.batch.crop]} · {i.batch.zone} · {formatDay(i.batch.deliveryDate)}
            </dd>
            <dt>Supplier</dt>
            <dd>{i.batch.supplierName}</dd>
            <dt>Buyer</dt>
            <dd>
              {i.buyer.businessName ?? i.buyer.name}
              {i.buyer.phone && (
                <>
                  {' · '}
                  <a href={telHref(i.buyer.phone)}>{i.buyer.phone}</a>
                </>
              )}
            </dd>
            <dt>Reported</dt>
            <dd>{formatDateTime(i.createdAt)}</dd>
          </dl>
        </div>
      </Card>
      <Card>
        {i.status !== 'OPEN' ? (
          <div className="stack" style={gap(8)}>
            <h2>Resolved</h2>
            <p>
              {i.status === 'CREDITED' ? `Credited ${i.creditedQty ?? 0} ${unitLabel(i.batch.unit, i.creditedQty ?? 0)}.` : 'Rejected.'}
            </p>
            {i.resolutionNote && <p className="muted">“{i.resolutionNote}”</p>}
            {i.resolvedAt && <p className="tiny muted">{formatDateTime(i.resolvedAt)}</p>}
          </div>
        ) : (
          <form className="stack" style={gap(14)} onSubmit={onSubmit} noValidate>
            <h2>Resolve</h2>
            <div className="choice-pills" role="group" aria-label="Decision">
              <button type="button" aria-pressed={mode === 'CREDIT'} onClick={() => setMode('CREDIT')}>
                Credit
              </button>
              <button type="button" aria-pressed={mode === 'REJECT'} onClick={() => setMode('REJECT')}>
                Reject
              </button>
            </div>
            {mode === 'CREDIT' && (
              <div className="row between">
                <span>Credit {unitLabel(i.batch.unit)}</span>
                <Stepper value={credited} onChange={setCredited} min={1} max={Math.max(1, maxCredit)} label="Credited quantity" />
              </div>
            )}
            <TextAreaField
              label={mode === 'REJECT' ? 'Reason (shown to the buyer)' : 'Note to buyer (optional)'}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              error={mode === 'REJECT' && resolve.isIdle === false && !note.trim() ? 'Add a reason.' : undefined}
            />
            {mode === 'CREDIT' && <p className="small muted">Takes {formatKobo(credited * i.reservation.unitPriceKobo)} off the amount due.</p>}
            {resolve.error && <ErrorBanner error={resolve.error} />}
            <Button type="submit" variant={mode === 'REJECT' ? 'danger' : 'primary'} loading={resolve.isPending} disabled={mode === 'REJECT' && !note.trim()}>
              {mode === 'CREDIT' ? 'Apply credit' : 'Reject issue'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
