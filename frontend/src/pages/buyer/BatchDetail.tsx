import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { buyerApi, type BuyerBatch } from '../../api';
import { CrateGrid, ProduceImage, produceKind } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Button, Dialog, ErrorBanner } from '../../components/ui';
import { closesIn, cropLabel, formatDateTime, formatDay, formatKobo, unitLabel, unitName } from '../../lib/format';
import { useNow } from '../../lib/useNow';

export function BatchDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['buyer-batch', id], queryFn: ({ signal }) => buyerApi.batch(id, signal) });
  return (
    <QueryState query={query}>
      {(b) => <BatchView batch={b} />}
    </QueryState>
  );
}

function useInvalidate(batchId: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['buyer-batch', batchId] }),
      qc.invalidateQueries({ queryKey: ['marketplace'] }),
      qc.invalidateQueries({ queryKey: ['market-days'] }),
      qc.invalidateQueries({ queryKey: ['reservations'] }),
    ]);
}

function BatchView({ batch: b }: { batch: BuyerBatch }) {
  const toast = useToast();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const invalidate = useInvalidate(b.id);
  const mine = b.myReservation?.quantity ?? 0;
  const open = b.status === 'OPEN' || b.status === 'POOLED';
  const closed = new Date(b.closesAt).getTime() <= now;
  const canReserve = open && !b.paused && !closed;
  const closes = closesIn(b.closesAt, now);
  const reserveParam = params.get('reserve');
  const sheetOpen = reserveParam !== null && canReserve;
  const pct = b.targetQty > 0 ? Math.round((b.reservedQty / b.targetQty) * 100) : 0;
  const toShip = Math.max(b.shipsAtQty - b.reservedQty, 0);

  const openSheet = () => setParams({ reserve: String(mine || 2) }, { replace: false });
  const closeSheet = () => setParams({}, { replace: true });

  const cancel = useMutation({
    mutationFn: () => buyerApi.cancelReservation(b.id),
    meta: { silent: true },
    onSuccess: async () => {
      setConfirmCancel(false);
      await invalidate();
      toast.success('Reservation cancelled.');
    },
  });

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${cropLabel[b.crop]}${b.variety ? ` (${b.variety})` : ''}`, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success('Batch link copied.');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') toast.error('This device could not share the batch link.');
    }
  };

  return (
    <div className="content-width detail-layout">
      <div className="detail-main">
        <section className="batch-detail-hero">
          <div className="detail-hero-actions">
            <Link className="back-link" to="/market">
              <Icon name="back" size={17} /> Marketplace
            </Link>
            <button className="icon-button" type="button" aria-label="Share batch" onClick={() => void share()}>
              <Icon name="share" size={18} />
            </button>
          </div>
          <div className="detail-image">
            <ProduceImage kind={produceKind(b.crop, b.variety)} />
          </div>
          <div className="detail-heading">
            <span className="eyebrow">{b.supplierName}</span>
            <h1>
              {cropLabel[b.crop]} {b.variety && <span>({b.variety})</span>}
            </h1>
            <p>
              <Icon name="pin" size={16} />
              {b.zone.name} · delivery {formatDay(b.deliveryDate)}
            </p>
          </div>
          <div className="detail-total">
            <strong>{b.reservedQty}</strong>
            <span>
              of {b.targetQty} {unitLabel(b.unit, b.targetQty)}
            </span>
            <b>
              {formatKobo(b.unitPriceKobo)}
              <small> / {unitName(b.unit)}</small>
            </b>
          </div>
          <CrateGrid
            total={b.targetQty}
            filled={b.reservedQty - mine}
            yours={mine}
            label={`${b.reservedQty} of ${b.targetQty} ${unitLabel(b.unit, b.targetQty)} reserved${mine ? `, ${mine} yours` : ''}`}
          />
          <div className="progress-caption">
            <span>{toShip > 0 ? `${toShip} more to ship` : 'Confirmed, will ship'}</span>
            <span>{pct}% filled</span>
          </div>
        </section>
        <section className="info-card batch-delivery-notes">
          <h2>Delivery details</h2>
          <div className="delivery-detail-row">
            <span>Drop point</span>
            <strong>{b.zone.name}</strong>
          </div>
          <div className="delivery-detail-row">
            <span>Delivery</span>
            <strong>{formatDay(b.deliveryDate)}</strong>
          </div>
          {b.harvestDate && (
            <div className="delivery-detail-row">
              <span>Harvest</span>
              <strong>{formatDay(b.harvestDate)}</strong>
            </div>
          )}
          <div className="delivery-detail-row">
            <span>Reserve by</span>
            <strong>{formatDateTime(b.closesAt)}</strong>
          </div>
          <p>
            Reserve a quantity. The batch only ships when it reaches {b.minPercent}% ({b.shipsAtQty} {unitLabel(b.unit, b.shipsAtQty)}); if it doesn’t fill, there is no
            charge. You can cancel free of charge until reservations close.
          </p>
          <div className="benefit-list">
            <span>
              <Icon name="check" />
              No ship, no charge
            </span>
            <span>
              <Icon name="check" />
              Pay on delivery
            </span>
          </div>
        </section>
      </div>
      <aside className="detail-aside">
        <div className="reserve-card">
          <div className="reserve-summary">
            <span>{mine ? 'Your reservation' : `Price per ${unitName(b.unit)}`}</span>
            <strong>{mine ? `${mine} ${unitLabel(b.unit, mine)}` : formatKobo(b.unitPriceKobo)}</strong>
          </div>
          <p>
            <Icon name="clock" size={16} />
            {b.paused ? 'The supplier paused this batch' : !open || closes === 'Closed' ? 'This batch is closed' : `Reservations close in ${closes}`}
          </p>
          {canReserve && (
            <Button onClick={openSheet}>{mine ? `Change my ${unitLabel(b.unit)}` : `Reserve ${unitLabel(b.unit)}`}</Button>
          )}
          {b.myReservation && (
            <Link className="button button-outline" to={`/orders/${b.myReservation.id}`}>
              <span>Track order</span>
            </Link>
          )}
          {b.myReservation && canReserve && (
            <Button variant="danger-text" onClick={() => setConfirmCancel(true)}>
              Cancel reservation
            </Button>
          )}
          {!b.myReservation && !canReserve && (
            <Link className="button button-outline" to="/market">
              <span>Find another batch</span>
            </Link>
          )}
          <small>{mine ? `${formatKobo(mine * b.unitPriceKobo)} on delivery.` : 'No payment now. Pay on delivery.'}</small>
        </div>
      </aside>

      {sheetOpen && <ReserveSheet batch={b} initial={Number(reserveParam) || mine || 2} onClose={closeSheet} />}

      <Dialog open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel reservation?">
        <p>
          You’ll give up your {mine} {unitLabel(b.unit, mine)}. You can reserve again while the batch is open.
        </p>
        {cancel.error && <ErrorBanner error={cancel.error} />}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
            Keep it
          </Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
            Cancel reservation
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function ReserveSheet({ batch: b, initial, onClose }: { batch: BuyerBatch; initial: number; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = useInvalidate(b.id);
  const mine = b.myReservation?.quantity ?? 0;
  const available = Math.max(0, mine + b.remainingQty);
  const others = b.reservedQty - mine;
  const [qty, setQty] = useState(Math.max(1, Math.min(initial, available || 1)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const reserve = useMutation({
    mutationFn: (quantity: number) => buyerApi.reserve(b.id, { quantity }),
    meta: { silent: true },
    onSuccess: async (res) => {
      await invalidate();
      qc.setQueryData(['reservation', res.id], res);
      toast.success(mine ? 'Reservation updated.' : 'Reserved. Pay on delivery.');
      onClose();
    },
    onError: async (err) => {
      if (err.is('BATCH_FULL', 'BATCH_CLOSED', 'BATCH_PAUSED', 'BATCH_LOCKED')) await invalidate();
    },
  });

  const remainingHint =
    reserve.error?.code === 'BATCH_FULL' && typeof reserve.error.details.remaining === 'number'
      ? ` Only ${reserve.error.details.remaining} ${unitLabel(b.unit)} left.`
      : '';

  return (
    <div className="reserve-modal-backdrop">
      <button className="reserve-backdrop-close" type="button" aria-label="Close reservation" onClick={onClose} />
      <section className="reserve-sheet" role="dialog" aria-modal="true" aria-labelledby="reserve-title">
        <div className="reserve-sheet-handle" />
        <button className="icon-button reserve-close" type="button" aria-label="Close reservation" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
        <div className="reserve-product">
          <ProduceImage kind={produceKind(b.crop, b.variety)} />
          <div>
            <strong>
              {cropLabel[b.crop]} · {b.zone.name}
            </strong>
            <span>{b.supplierName}</span>
          </div>
          <b>
            {formatKobo(b.unitPriceKobo)}
            <small>/{unitName(b.unit)}</small>
          </b>
        </div>
        <div className="reserve-sheet-heading">
          <div>
            <h1 id="reserve-title">How many {unitLabel(b.unit)}?</h1>
            <p>
              {available} {unitLabel(b.unit, available)} available {mine ? 'to you ' : ''}in this batch
            </p>
          </div>
          <div className="stepper">
            <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(Math.max(1, qty - 1))}>
              −
            </button>
            <strong aria-live="polite">{qty}</strong>
            <button type="button" aria-label="Increase quantity" disabled={qty >= available} onClick={() => setQty(Math.min(available, qty + 1))}>
              +
            </button>
          </div>
        </div>
        <div className="reserve-presets" role="group" aria-label="Choose quantity">
          {[1, 2, 4, 8].map((amount) => (
            <button key={amount} type="button" className={qty === amount ? 'selected' : ''} disabled={amount > available} onClick={() => setQty(amount)}>
              {amount}
            </button>
          ))}
        </div>
        <CrateGrid
          className="reserve-crates"
          total={b.targetQty}
          filled={others}
          yours={qty}
          filledClass="reserved"
          label={`${others} already reserved and ${qty} selected for you`}
        />
        <div className="reserve-legend">
          <span>
            <i className="reserved" /> Reserved
          </span>
          <span>
            <i className="yours" /> Your {unitLabel(b.unit)}
          </span>
          <span>
            <i /> Available
          </span>
        </div>
        <div className="reserve-price-row">
          <span>
            {qty} × {formatKobo(b.unitPriceKobo)} / {unitName(b.unit)}
          </span>
          <strong>{formatKobo(qty * b.unitPriceKobo)}</strong>
        </div>
        {reserve.error && (
          <p className="form-error" role="alert">
            {reserve.error.message}
            {remainingHint}
          </p>
        )}
        <div className="reserve-submit-area">
          <Button loading={reserve.isPending} disabled={!available || qty > available || qty === mine} onClick={() => reserve.mutate(qty)}>
            {mine ? `Change to ${qty} ${unitLabel(b.unit, qty)}` : `Reserve ${qty} ${unitLabel(b.unit, qty)}`}
          </Button>
          <small>No ship, no charge. Pay on delivery.</small>
        </div>
      </section>
    </div>
  );
}
