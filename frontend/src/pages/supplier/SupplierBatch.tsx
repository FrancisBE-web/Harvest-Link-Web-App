import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useParams } from 'react-router';
import { supplierApi, type SupplierBatch } from '../../api';
import { CrateGrid } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Button, Dialog, ErrorBanner, PageHead, TextField } from '../../components/ui';
import { batchStatusLabel, cropLabel, formatDateTime, formatDay, formatKobo, nairaToKobo, timeAgo, timeLeft, unitLabel } from '../../lib/format';
import { copyText } from '../../lib/download';
import { useFormErrors } from '../../lib/useFormErrors';
import { useNow } from '../../lib/useNow';

export function SupplierBatchPage() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['supplier-batch', id],
    queryFn: ({ signal }) => supplierApi.get(id, signal),
    refetchInterval: (q) => (q.state.data?.status === 'OPEN' ? 60_000 : false),
  });
  return (
    <div className="content-width narrow-page supplier-detail">
      <QueryState query={query}>{(b) => <BatchView batch={b} />}</QueryState>
    </div>
  );
}

type Action = 'pause' | 'resume' | 'confirm' | 'cancel';

function BatchView({ batch: b }: { batch: SupplierBatch }) {
  const qc = useQueryClient();
  const toast = useToast();
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<Action | null>(null);

  const apply = (next: SupplierBatch) => {
    qc.setQueryData(['supplier-batch', b.id], next);
    void qc.invalidateQueries({ queryKey: ['supplier-batches'] });
  };

  const action = useMutation({
    mutationFn: (a: Action) =>
      a === 'pause' ? supplierApi.pause(b.id) : a === 'resume' ? supplierApi.resume(b.id) : a === 'confirm' ? supplierApi.confirmSupply(b.id) : supplierApi.cancel(b.id),
    onSuccess: (next, a) => {
      apply(next);
      setConfirming(null);
      toast.success(
        { pause: 'Reservations paused.', resume: 'Reservations reopened.', confirm: 'Supply confirmed. Your coordinator will arrange pickup.', cancel: 'Batch cancelled.' }[a],
      );
    },
    onError: (err) => {
      if (err.is('INVALID_TRANSITION', 'BATCH_LOCKED', 'CONFLICT')) void qc.invalidateQueries({ queryKey: ['supplier-batch', b.id] });
    },
    meta: { silent: true },
  });

  const isOpen = b.status === 'OPEN';
  const editable = isOpen && b.reservedQty === 0;
  const cancellable = (isOpen || b.status === 'POOLED') && b.reservedQty === 0;
  const shareUrl = `${window.location.origin}/market/${b.id}`;

  const share = async () => {
    const text = `${cropLabel[b.crop]} on HarvestLink: ${b.targetQty} ${unitLabel(b.unit)} at ${formatKobo(b.unitPriceKobo)}, delivered ${formatDay(b.deliveryDate)} to ${b.zone.name}. Reserve: ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        return;
      }
    }
    toast.show((await copyText(text)) ? 'Link copied.' : "Couldn't copy. Long-press the link to copy it.");
  };

  const confirmCopy: Record<Action, { title: string; body: string; cta: string; danger?: boolean }> = {
    pause: { title: 'Pause reservations?', body: 'Buyers can’t reserve until you resume. Existing reservations stay.', cta: 'Pause' },
    resume: { title: 'Resume reservations?', body: 'Buyers can reserve again until the batch closes.', cta: 'Resume' },
    confirm: {
      title: 'Confirm you will supply?',
      body: `Reservations close now and you commit to deliver ${b.reservedQty} ${unitLabel(b.unit, b.reservedQty)} on ${formatDay(b.deliveryDate)}.`,
      cta: 'Confirm supply',
    },
    cancel: { title: 'Cancel this batch?', body: 'It disappears from the market. This can’t be undone.', cta: 'Cancel batch', danger: true },
  };

  const fill = b.targetQty > 0 ? Math.round((b.reservedQty / b.targetQty) * 100) : 0;
  const shelfDays = b.harvestDate ? Math.round((Date.parse(b.deliveryDate) - Date.parse(b.harvestDate)) / 86_400_000) : null;

  return (
    <>
      <PageHead
        eyebrow="YOUR BATCH"
        title={`${cropLabel[b.crop]}${b.variety ? ` (${b.variety})` : ''} · ${b.zone.name}`}
        text={`Delivery ${formatDay(b.deliveryDate)} · ${isOpen ? `reservations close in ${timeLeft(b.closesAt, now)}` : batchStatusLabel[b.status]}`}
        back={{ to: '/supplier', label: 'Back' }}
      />
      <section className="supplier-batch-hero">
        <span className="status-pill">
          {b.paused ? 'Paused' : batchStatusLabel[b.status]} · {fill}%
        </span>
        <div className="supplier-count">
          <strong>{b.reservedQty}</strong>
          <span>
            of {b.targetQty} {unitLabel(b.unit, b.targetQty)} · {formatKobo(b.reservedQty * b.unitPriceKobo)} reserved
          </span>
        </div>
        <CrateGrid total={b.targetQty} filled={b.reservedQty} />
      </section>
      <div className="expiry-note">
        <Icon name="clock" />
        {b.harvestDate
          ? `Harvest ${formatDay(b.harvestDate)}, delivery ${formatDay(b.deliveryDate)}${shelfDays !== null && shelfDays >= 0 ? ` (${shelfDays} ${shelfDays === 1 ? 'day' : 'days'} after harvest)` : ''}.`
          : `Delivery ${formatDay(b.deliveryDate)}. Reservations close ${formatDateTime(b.closesAt)}.`}{' '}
        {formatKobo(b.unitPriceKobo)} per {unitLabel(b.unit, 1)}. Posted {timeAgo(b.createdAt, now)}.
      </div>
      <section className="info-card">
        <div className="section-heading-row">
          <h2>Buyers ({b.buyerCount})</h2>
          <span>Coordinator handles contact</span>
        </div>
        {b.buyers.length === 0 ? (
          <p className="privacy-note">No reservations yet. Share the link with buyers you know.</p>
        ) : (
          b.buyers.map((buyer, i) => (
            <div className="info-row buyer-row" key={`${buyer.name}-${i}`}>
              <span>
                <strong>{buyer.name}</strong>
                <small>Reserved {timeAgo(buyer.reservedAt, now)}</small>
              </span>
              <b>
                {buyer.quantity} {unitLabel(b.unit, buyer.quantity)}
              </b>
            </div>
          ))
        )}
      </section>
      {action.error && <ErrorBanner error={action.error} />}
      {(isOpen || b.status === 'POOLED') && (
        <>
          <Button disabled={b.status !== 'POOLED'} onClick={() => setConfirming('confirm')}>
            Confirm supply
          </Button>
          <small className="privacy-note">
            {b.status === 'POOLED'
              ? 'The batch reached its minimum. You confirm, then the coordinator books the van.'
              : `Unlocks at ${b.shipsAtQty} ${unitLabel(b.unit, b.shipsAtQty)} (${b.minPercent}%). You confirm, then the coordinator books the van.`}
          </small>
        </>
      )}
      {(isOpen || b.status === 'POOLED') && (
        <div className="row">
          {isOpen && !b.paused && (
            <Button variant="secondary" size="sm" onClick={() => setConfirming('pause')}>
              Pause reservations
            </Button>
          )}
          {isOpen && b.paused && (
            <Button variant="secondary" size="sm" onClick={() => setConfirming('resume')}>
              Resume reservations
            </Button>
          )}
          {editable && (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => void share()}>
            <Icon name="share" size={16} />
            Share link
          </Button>
          {cancellable && (
            <Button variant="danger-text" size="sm" onClick={() => setConfirming('cancel')}>
              Cancel batch
            </Button>
          )}
        </div>
      )}
      {isOpen && b.reservedQty > 0 && <p className="privacy-note">Editing and cancelling lock once buyers reserve. Ask your coordinator if plans change.</p>}

      {confirming && (
        <Dialog open onClose={() => setConfirming(null)} title={confirmCopy[confirming].title}>
          <p>{confirmCopy[confirming].body}</p>
          {action.error && <ErrorBanner error={action.error} />}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setConfirming(null)}>
              Back
            </Button>
            <Button variant={confirmCopy[confirming].danger ? 'danger' : 'primary'} loading={action.isPending} onClick={() => action.mutate(confirming)}>
              {confirmCopy[confirming].cta}
            </Button>
          </div>
        </Dialog>
      )}
      {editing && <EditDialog batch={b} onClose={() => setEditing(false)} onSaved={apply} />}
    </>
  );
}

const EDIT_FIELDS = ['variety', 'unitPriceKobo', 'targetQty', 'harvestDate', 'deliveryDate'] as const;

function EditDialog({ batch: b, onClose, onSaved }: { batch: SupplierBatch; onClose: () => void; onSaved: (b: SupplierBatch) => void }) {
  const toast = useToast();
  const [form, setForm] = useState({
    variety: b.variety ?? '',
    price: String(b.unitPriceKobo / 100),
    targetQty: String(b.targetQty),
    harvestDate: b.harvestDate ?? '',
    deliveryDate: b.deliveryDate,
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(EDIT_FIELDS);

  const save = useMutation({
    mutationFn: (body: Parameters<typeof supplierApi.update>[1]) => supplierApi.update(b.id, body),
    onSuccess: (next) => {
      onSaved(next);
      toast.success('Batch updated.');
      onClose();
    },
    onError: setFromError,
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    const price = Number(form.price);
    const target = Number(form.targetQty);
    if (!Number.isFinite(price) || price <= 0) return setFieldErrors({ unitPriceKobo: 'Enter a price in naira.' });
    if (!Number.isInteger(target) || target <= 0) return setFieldErrors({ targetQty: 'Enter a whole number.' });
    const body: Parameters<typeof supplierApi.update>[1] = {};
    if ((b.variety ?? '') !== form.variety.trim()) body.variety = form.variety.trim() || null;
    if (nairaToKobo(price) !== b.unitPriceKobo) body.unitPriceKobo = nairaToKobo(price);
    if (target !== b.targetQty) body.targetQty = target;
    if ((b.harvestDate ?? '') !== form.harvestDate) body.harvestDate = form.harvestDate || null;
    if (b.deliveryDate !== form.deliveryDate) body.deliveryDate = form.deliveryDate;
    if (Object.keys(body).length === 0) return onClose();
    save.mutate(body);
  };

  return (
    <Dialog open onClose={onClose} title="Edit batch">
      <form className="stack" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner error={formError} />}
        <TextField label="Variety" value={form.variety} onChange={set('variety')} error={fieldErrors.variety} />
        <div className="grid-2">
          <TextField label="Price (₦)" inputMode="decimal" value={form.price} onChange={set('price')} error={fieldErrors.unitPriceKobo} />
          <TextField label="Load size" inputMode="numeric" value={form.targetQty} onChange={set('targetQty')} error={fieldErrors.targetQty} />
        </div>
        <div className="grid-2">
          <TextField label="Harvest" type="date" value={form.harvestDate} onChange={set('harvestDate')} error={fieldErrors.harvestDate} />
          <TextField label="Delivery" type="date" value={form.deliveryDate} onChange={set('deliveryDate')} error={fieldErrors.deliveryDate} />
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
