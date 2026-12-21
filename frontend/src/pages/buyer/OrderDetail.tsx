import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { buyerApi, type ReservationDetail } from '../../api';
import { CrateGrid, ProduceImage, produceKind } from '../../components/Harvest';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Banner, Button, Card, ErrorBanner, PageHead, Spinner } from '../../components/ui';
import {
  batchStatusLabel,
  cropLabel,
  displayStatusLabel,
  formatDateTime,
  formatDay,
  formatKobo,
  issueCategoryLabel,
  timeLeft,
  unitLabel,
} from '../../lib/format';
import { useNow } from '../../lib/useNow';
import { ActiveOrderCard, isLive, useOnOrderUpdated } from './OrderBits';

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['reservation', id],
    queryFn: ({ signal }) => buyerApi.reservation(id, signal),
    refetchInterval: (q) => (q.state.data && isLive(q.state.data.displayStatus) ? 60_000 : false),
  });
  return <QueryState query={query}>{(r) => (r.displayStatus === 'DIDNT_FILL' ? <BatchEmpty order={r} /> : <OrderView order={r} />)}</QueryState>;
}

function OrderView({ order: r }: { order: ReservationDetail }) {
  const live = isLive(r.displayStatus) || r.displayStatus === 'RECEIVED';
  const updates = r.timeline.filter((t) => t.kind === 'UPDATE' || t.note);
  return (
    <div className="content-width narrow-page">
      <PageHead
        eyebrow="ORDER"
        title={`${cropLabel[r.batch.crop]}${r.batch.variety ? ` (${r.batch.variety})` : ''}`}
        text={`${r.batch.supplierName} · ${r.batch.zone.name} · delivery ${formatDay(r.batch.deliveryDate)}`}
        back={{ to: '/orders', label: 'Back' }}
      />
      {live ? (
        <ActiveOrderCard order={r} />
      ) : (
        <Banner tone={r.displayStatus === 'CANCELLED' ? 'error' : 'info'}>
          {r.displayStatus === 'ROLLED_OVER'
            ? 'Moved to another batch. Find it in My orders.'
            : r.displayStatus === 'RELEASED'
              ? 'Released. You were not charged.'
              : `${displayStatusLabel[r.displayStatus]}.`}
        </Banner>
      )}

      <Card>
        <h2>Payment</h2>
        <div className="info-row">
          <span>Quantity</span>
          <b>
            {r.quantity} {unitLabel(r.batch.unit, r.quantity)}
          </b>
        </div>
        {r.deliveredQty !== null && (
          <div className="info-row">
            <span>Delivered</span>
            <b>
              {r.deliveredQty} {unitLabel(r.batch.unit, r.deliveredQty)}
            </b>
          </div>
        )}
        <div className="info-row">
          <span>Price</span>
          <b>{formatKobo(r.unitPriceKobo)} each</b>
        </div>
        <div className="info-row">
          <span>Total reserved</span>
          <b>{formatKobo(r.totalKobo)}</b>
        </div>
        <div className="info-row">
          <span>Due on delivery</span>
          <b>{formatKobo(r.amountDueKobo)}</b>
        </div>
        {r.payment ? (
          <Banner tone="success">
            Paid {formatKobo(r.payment.amountKobo)} by {r.payment.method.toLowerCase()} on {formatDateTime(r.payment.paidAt)}
            {r.payment.reference && <> · ref {r.payment.reference}</>}
          </Banner>
        ) : (
          <p>Pay on delivery: cash, transfer or POS. No charge if the batch doesn’t ship.</p>
        )}
      </Card>

      {r.issue && (
        <Card>
          <h2>Problem reported</h2>
          <div className="info-row">
            <span>What went wrong</span>
            <b>{issueCategoryLabel[r.issue.category]}</b>
          </div>
          <div className="info-row">
            <span>Affected</span>
            <b>
              {r.issue.affectedQty} {unitLabel(r.batch.unit, r.issue.affectedQty)}
            </b>
          </div>
          <div className="info-row">
            <span>Outcome</span>
            <b>
              {r.issue.status === 'OPEN'
                ? 'Coordinator reviewing'
                : r.issue.status === 'CREDITED'
                  ? `Credited ${r.issue.creditedQty ?? 0}`
                  : 'Not credited'}
            </b>
          </div>
          {r.issue.resolutionNote && <p>“{r.issue.resolutionNote}”</p>}
        </Card>
      )}

      {!live && updates.length > 0 && (
        <Card>
          <h2>Updates from your coordinator</h2>
          <ol className="timeline">
            {[...updates].reverse().map((t, i) => (
              <li key={`${t.at}-${i}`} className={t.kind === 'UPDATE' ? 'update' : 'done'}>
                <span className="dot" aria-hidden="true" />
                <div className="small muted">
                  {formatDateTime(t.at)}
                  {t.status && ` · ${batchStatusLabel[t.status]}`}
                </div>
                {t.note && <div>{t.note}</div>}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}

function BatchEmpty({ order: r }: { order: ReservationDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const now = useNow();
  const onUpdated = useOnOrderUpdated();
  const [choice, setChoice] = useState<string>('AUTO');
  const options = useQuery({
    queryKey: ['rollover-options', r.id],
    queryFn: ({ signal }) => buyerApi.rolloverOptions(r.id, signal),
  });
  const rollover = useMutation({
    mutationFn: (batchId?: string) => buyerApi.rollover(r.id, batchId ? { batchId } : {}),
    meta: { silent: true },
    onSuccess: (next) => {
      onUpdated(next);
      void qc.invalidateQueries({ queryKey: ['reservation', r.id] });
      toast.success('Moved to the next batch.');
    },
  });
  const release = useMutation({
    mutationFn: () => buyerApi.release(r.id),
    meta: { silent: true },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reservation', r.id] });
      void qc.invalidateQueries({ queryKey: ['reservations'] });
      toast.success('Released. You were not charged.');
    },
  });

  const b = r.batch;
  const fill = b.targetQty > 0 ? Math.round((b.reservedQty / b.targetQty) * 100) : 0;
  const unit = unitLabel(b.unit, r.quantity);
  const next = options.data?.[0];
  const error = rollover.error ?? release.error;
  const submit = () => (choice === 'RELEASE' ? release.mutate() : rollover.mutate(choice === 'AUTO' ? undefined : choice));

  return (
    <div className="content-width narrow-page">
      <PageHead
        eyebrow="RESERVATION UPDATE"
        title="This batch didn’t fill"
        text="Choose what you’d like to happen to your reservation."
        back={{ to: '/orders', label: 'Back' }}
      />
      <section className="failure-card">
        <div className="failure-intro">
          <ProduceImage kind={produceKind(b.crop, b.variety)} />
          <div>
            <h2>{cropLabel[b.crop]} batch didn’t fill</h2>
            <span>
              {b.zone.name} · delivery was {formatDay(b.deliveryDate)}
            </span>
          </div>
        </div>
        <CrateGrid className="crate-grid small-grid" total={b.targetQty} filled={b.reservedQty} filledClass="warm" />
        <p>
          It reached {b.reservedQty} of {b.targetQty} {unitLabel(b.unit, b.targetQty)} ({fill}%) when reservations closed. Nobody is charged.
        </p>
      </section>
      <fieldset className="choice-field">
        <legend>
          What should happen to your {r.quantity} {unit}?
        </legend>
        {options.isPending ? (
          <Spinner />
        ) : options.isError ? (
          <ErrorBanner error={options.error} onRetry={() => void options.refetch()} />
        ) : (
          <>
            {next && (
              <button type="button" className={`choice-card${choice === 'AUTO' ? ' selected' : ''}`} aria-pressed={choice === 'AUTO'} onClick={() => setChoice('AUTO')}>
                <i className="radio" />
                <span>
                  <strong>Move to the next batch</strong>
                  <small>
                    {formatDay(next.deliveryDate)} · {next.supplierName} · {next.reservedQty} of {next.targetQty} {unitLabel(next.unit, next.targetQty)} so far.{' '}
                    {next.unitPriceKobo === r.unitPriceKobo ? 'Same price.' : `${formatKobo(next.unitPriceKobo)} each.`}
                  </small>
                </span>
              </button>
            )}
            {options.data.slice(1).map((o) => (
              <button key={o.id} type="button" className={`choice-card${choice === o.id ? ' selected' : ''}`} aria-pressed={choice === o.id} onClick={() => setChoice(o.id)}>
                <i className="radio" />
                <span>
                  <strong>
                    {cropLabel[o.crop]} · {formatDay(o.deliveryDate)}
                  </strong>
                  <small>
                    {o.supplierName} · {formatKobo(o.unitPriceKobo)} each · {o.remainingQty} left
                  </small>
                </span>
              </button>
            ))}
            {!next && <Banner tone="info">No matching batch is open right now. You can release, or check back later.</Banner>}
            <button
              type="button"
              className={`choice-card${choice === 'RELEASE' || !next ? ' selected' : ''}`}
              aria-pressed={choice === 'RELEASE'}
              onClick={() => setChoice('RELEASE')}
            >
              <i className="radio" />
              <span>
                <strong>Release my reservation</strong>
                <small>No charge. You can join another batch any time.</small>
              </span>
            </button>
          </>
        )}
      </fieldset>
      {error && <ErrorBanner error={error} />}
      <Button
        loading={rollover.isPending || release.isPending}
        disabled={options.isPending}
        onClick={() => (!next ? release.mutate() : submit())}
      >
        {choice === 'RELEASE' || !next ? 'Release my reservation' : `Move my ${r.quantity} ${unit}`}
      </Button>
      {r.decisionDeadline && (
        <p className="privacy-note">
          No answer by {formatDateTime(r.decisionDeadline)} ({timeLeft(r.decisionDeadline, now)} left), and we release it.
        </p>
      )}
      <p className="privacy-note">
        <Link className="text-link" to="/orders">
          Decide later
        </Link>
      </p>
    </div>
  );
}
