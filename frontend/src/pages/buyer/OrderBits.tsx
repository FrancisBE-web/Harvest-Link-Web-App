import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { buyerApi, meApi, type ReservationDetail } from '../../api';
import { OrderProgress } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { Button } from '../../components/ui';
import { batchStatusLabel, cropLabel, formatDateTime, formatDay, telHref, timeLeft, unitLabel } from '../../lib/format';
import { useNow } from '../../lib/useNow';

const HEADLINE: Partial<Record<ReservationDetail['displayStatus'], string>> = {
  RESERVED: 'Reserved',
  POOLED: 'Batch filled',
  IN_TRANSIT: 'On the way',
  DELIVERED: 'Delivered',
  RECEIVED: 'Received',
};

export function orderStage(status: ReservationDetail['displayStatus']): 0 | 1 | 2 | 3 {
  if (status === 'POOLED') return 1;
  if (status === 'IN_TRANSIT') return 2;
  if (status === 'DELIVERED' || status === 'RECEIVED') return 3;
  return 0;
}

export function isLive(status: ReservationDetail['displayStatus']) {
  return status === 'RESERVED' || status === 'POOLED' || status === 'IN_TRANSIT' || status === 'DELIVERED';
}

export function useOnOrderUpdated() {
  const qc = useQueryClient();
  return (next: ReservationDetail) => {
    qc.setQueryData(['reservation', next.id], next);
    void qc.invalidateQueries({ queryKey: ['reservations'] });
  };
}

export function ActiveOrderCard({ order: r, linkToDetail }: { order: ReservationDetail; linkToDetail?: boolean }) {
  const toast = useToast();
  const now = useNow();
  const onUpdated = useOnOrderUpdated();
  const coordinator = useQuery({
    queryKey: ['my-coordinator'],
    queryFn: ({ signal }) => meApi.coordinator(signal),
    staleTime: 10 * 60_000,
    meta: { silent: true },
  });
  const receipt = useMutation({
    mutationFn: () => buyerApi.confirmReceipt(r.id),
    meta: { silent: true },
    onSuccess: (next) => {
      onUpdated(next);
      toast.success('Thanks. Receipt confirmed.');
    },
    onError: (err) => toast.error(err.message),
  });

  const events = [...r.timeline].reverse().slice(0, 4);
  const canConfirm = r.displayStatus === 'DELIVERED' && !r.receivedAt;
  const issueOpen = r.canReportIssue && !r.issue && r.issueWindowEndsAt && new Date(r.issueWindowEndsAt).getTime() > now;
  const qty = r.deliveredQty ?? r.quantity;

  return (
    <section className="order-card active-order">
      <div className="order-status-top">
        <div>
          <span className="status-label">
            <i /> {HEADLINE[r.displayStatus] ?? r.displayStatus}
          </span>
          <h2>
            {linkToDetail ? (
              <Link to={`/orders/${r.id}`} className="order-title-link">
                {qty} {unitLabel(r.batch.unit, qty)} of {cropLabel[r.batch.crop].toLowerCase()} · {r.batch.zone.name}
              </Link>
            ) : (
              <>
                {qty} {unitLabel(r.batch.unit, qty)} of {cropLabel[r.batch.crop].toLowerCase()} · {r.batch.zone.name}
              </>
            )}
          </h2>
          <p>
            {r.batch.supplierName} · delivery {formatDay(r.batch.deliveryDate)}
          </p>
        </div>
        <span className="order-truck">
          <Icon name="truck" size={22} />
        </span>
      </div>
      <OrderProgress stage={orderStage(r.displayStatus)} />
      {events.length > 0 && (
        <div className="timeline-list">
          {events.map((e, i) => (
            <div key={`${e.at}-${i}`}>
              <span>{formatDateTime(e.at)}</span>
              <p>{e.note || (e.status ? batchStatusLabel[e.status] : 'Update')}</p>
            </div>
          ))}
        </div>
      )}
      <div className="order-actions">
        {coordinator.data ? (
          <a className="button button-outline" href={telHref(coordinator.data.phone)}>
            <span>Contact coordinator</span>
          </a>
        ) : (
          <Button variant="secondary" disabled title="No coordinator phone is listed for your zone yet">
            Contact coordinator
          </Button>
        )}
        {canConfirm ? (
          <Button variant="soft" loading={receipt.isPending} onClick={() => receipt.mutate()}>
            Confirm receipt
          </Button>
        ) : linkToDetail ? (
          <Link className="button button-soft" to={`/orders/${r.id}`}>
            <span>View order</span>
          </Link>
        ) : null}
      </div>
      <p className="privacy-note">
        {r.receivedAt && `You confirmed receipt on ${formatDateTime(r.receivedAt)}. `}
        {issueOpen ? (
          <>
            You have {timeLeft(r.issueWindowEndsAt!, now)} to {r.receivedAt ? '' : 'confirm or '}
            <Link to={`/orders/${r.id}/report`} className="text-link">
              report a problem
            </Link>{' '}
            with a photo.
          </>
        ) : r.receivedAt ? null : (
          'After delivery you have 24 hours to confirm or report a problem with a photo.'
        )}
      </p>
    </section>
  );
}
