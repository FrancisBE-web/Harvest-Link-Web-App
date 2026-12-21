import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { type BatchStatus, coordinatorApi, type CoordBatch, type CoordOrder, type EventBody, type PaymentBody, type TransitionBody } from '../../api';
import { BatchStatusBadge, FillBar } from '../../components/BatchBits';
import { OrderProgress } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Badge, Banner, Button, Card, Dialog, ErrorBanner, PageHead, SelectField, TextAreaField, TextField, gap } from '../../components/ui';
import { batchStatusLabel, cropLabel, formatDateTime, formatDay, formatKobo, nairaToKobo, telHref, unitLabel, whatsappHref } from '../../lib/format';
import { copyText } from '../../lib/download';

type Target = TransitionBody['to'];

const NEXT: Partial<Record<BatchStatus, Target[]>> = {
  OPEN: ['RELEASED', 'CANCELLED'],
  POOLED: ['SUPPLY_CONFIRMED', 'RELEASED'],
  SUPPLY_CONFIRMED: ['IN_TRANSIT', 'RELEASED'],
  IN_TRANSIT: ['DELIVERED'],
};

const TARGET_LABEL: Record<Target, string> = {
  SUPPLY_CONFIRMED: 'Confirm supply',
  IN_TRANSIT: 'Mark in transit',
  DELIVERED: 'Mark delivered',
  RELEASED: "Release (didn't fill)",
  CANCELLED: 'Cancel batch',
};

const STAGE: Partial<Record<CoordBatch['status'], 0 | 1 | 2 | 3>> = {
  OPEN: 0,
  POOLED: 1,
  SUPPLY_CONFIRMED: 1,
  IN_TRANSIT: 2,
  DELIVERED: 3,
};

export function CoordinatorBatchPage() {
  const { id = '' } = useParams();
  const query = useQuery({
    queryKey: ['coord-batch', id],
    queryFn: ({ signal }) => coordinatorApi.batch(id, signal),
    refetchInterval: 60_000,
  });
  return (
    <div className="content-width coordinator-detail">
      <QueryState query={query}>{(b) => <BatchView batch={b} />}</QueryState>
    </div>
  );
}

function BatchView({ batch: b }: { batch: CoordBatch }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [transition, setTransition] = useState<Target | null>(null);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [paymentFor, setPaymentFor] = useState<CoordOrder | null>(null);

  const apply = (next: CoordBatch) => {
    qc.setQueryData(['coord-batch', b.id], next);
    void qc.invalidateQueries({ queryKey: ['coord-batches'] });
    void qc.invalidateQueries({ queryKey: ['coord-dashboard'] });
  };

  const share = useMutation({
    mutationFn: () => coordinatorApi.batchShareText(b.id),
    onSuccess: async ({ text }) => {
      const win = window.open(whatsappHref(text), '_blank', 'noopener,noreferrer');
      if (!win) toast.show((await copyText(text)) ? 'Pop-up blocked. Text copied instead.' : 'Pop-up blocked.');
    },
  });

  const targets = NEXT[b.status] ?? [];
  const activeOrders = b.orders.filter((o) => o.status === 'ACTIVE');
  const undelivered = activeOrders.filter((o) => o.deliveredQty === null).length;

  return (
    <>
      <PageHead
        eyebrow="COORDINATOR WORKSPACE"
        title={`${cropLabel[b.crop]}${b.variety ? ` (${b.variety})` : ''} · ${b.zone.name}`}
        text={`${b.supplier.businessName ?? b.supplier.name} · delivery ${formatDay(b.deliveryDate)} · ${b.reservedQty} of ${b.targetQty} ${unitLabel(b.unit, b.targetQty)} · ${b.buyerCount} ${b.buyerCount === 1 ? 'buyer' : 'buyers'}`}
        back={{ to: '/coordinator/batches', label: 'Back' }}
        actions={
          <Button variant="secondary" loading={share.isPending} onClick={() => share.mutate()}>
            <Icon name="share" size={16} />
            Share update
          </Button>
        }
      />
      <OrderProgress stage={STAGE[b.status] ?? 0} />
      <div className="coordinator-grid">
        <OrdersTable batch={b} onPayment={setPaymentFor} />
        <section className="needs-action">
          <h2>Batch</h2>
          <div className="action-card">
            <div className="row between">
              <strong>{formatKobo(b.unitPriceKobo)} per {unitLabel(b.unit, 1)}</strong>
              <BatchStatusBadge status={b.status} paused={b.paused} />
            </div>
            <FillBar reservedQty={b.reservedQty} targetQty={b.targetQty} shipsAtQty={b.shipsAtQty} unit={b.unit} />
            <p>
              Closes {formatDateTime(b.closesAt)}
              {b.supplyConfirmedAt && ` · supply confirmed ${formatDateTime(b.supplyConfirmedAt)}`}
              {b.deliveredAt && ` · delivered ${formatDateTime(b.deliveredAt)}`}
            </p>
            {b.supplier.phone && (
              <a className="text-link" href={telHref(b.supplier.phone)}>
                Call {b.supplier.businessName ?? b.supplier.name}
              </a>
            )}
          </div>
          {targets.length > 0 && (
            <div className="action-card">
              <h2>Next step</h2>
              {b.status === 'IN_TRANSIT' && undelivered > 0 && <p>Record delivered counts for {undelivered} order(s) before marking delivered.</p>}
              {targets.map((t) => (
                <Button
                  key={t}
                  variant={t === 'RELEASED' || t === 'CANCELLED' ? 'danger-text' : 'primary'}
                  disabled={t === 'DELIVERED' && undelivered > 0}
                  onClick={() => setTransition(t)}
                >
                  {TARGET_LABEL[t]}
                </Button>
              ))}
            </div>
          )}
          <div className="action-card">
            <h2>Record an issue</h2>
            <p>Late delivery, quality concern or an update for buyers. It’s saved to the batch history.</p>
            <Button variant="soft" onClick={() => setIncidentOpen(true)}>
              Record incident or update
            </Button>
          </div>
        </section>
      </div>
      <EventsCard batch={b} />

      {transition && <TransitionDialog batch={b} to={transition} onClose={() => setTransition(null)} onDone={apply} />}
      {incidentOpen && <IncidentDialog batch={b} onClose={() => setIncidentOpen(false)} onDone={apply} />}
      {paymentFor && <PaymentDialog order={paymentFor} onClose={() => setPaymentFor(null)} onDone={apply} />}
    </>
  );
}

function OrdersTable({ batch: b, onPayment }: { batch: CoordBatch; onPayment: (o: CoordOrder) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const recording = b.status === 'IN_TRANSIT';
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [overrides, setOverrides] = useState<Record<string, { on: boolean; note: string }>>({});
  const [outOfTolerance, setOutOfTolerance] = useState<string[]>([]);

  const save = useMutation({
    mutationFn: (items: Parameters<typeof coordinatorApi.recordDeliveries>[1]['items']) => coordinatorApi.recordDeliveries(b.id, { items }),
    onSuccess: (res) => {
      setCounts({});
      setOverrides({});
      setOutOfTolerance([]);
      void qc.invalidateQueries({ queryKey: ['coord-batch', b.id] });
      toast.success(`${res.recorded} recorded · ${res.remaining} remaining.`);
    },
    onError: (err) => {
      if (err.code === 'OUT_OF_TOLERANCE' && Array.isArray(err.details.reservationIds)) {
        setOutOfTolerance(err.details.reservationIds as string[]);
        void qc.invalidateQueries({ queryKey: ['coord-batch', b.id] });
      }
    },
    meta: { silent: true },
  });

  const items = useMemo(
    () =>
      Object.entries(counts)
        .filter(([, v]) => v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0)
        .map(([reservationId, v]) => {
          const o = overrides[reservationId];
          return { reservationId, deliveredQty: Number(v), ...(o?.on ? { override: true, note: o.note.trim() || null } : {}) };
        }),
    [counts, overrides],
  );

  const missingNote = items.some((i) => i.override && !i.note);

  return (
    <section className="table-card">
      <div className="stack" style={gap(12)}>
        <div className="row between table-card-head">
          <h2>Buyers and delivered counts ({b.orders.length})</h2>
          {recording && (
            <Button loading={save.isPending} disabled={items.length === 0 || missingNote} onClick={() => save.mutate(items)}>
              Save delivered counts
            </Button>
          )}
        </div>
        {save.error && save.error.code !== 'OUT_OF_TOLERANCE' && <ErrorBanner error={save.error} />}
        {outOfTolerance.length > 0 && (
          <Banner tone="warn">Some counts are more than 10% off. Tick “confirm” and add a note on the highlighted rows, then save again.</Banner>
        )}
        {b.orders.length === 0 ? (
          <p className="muted">No reservations.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Phone</th>
                  <th>Reserved</th>
                  <th>Delivered</th>
                  <th>Receipt</th>
                  <th>Payment</th>
                  <th>Issue</th>
                </tr>
              </thead>
              <tbody>
                {b.orders.map((o) => {
                  const flagged = outOfTolerance.includes(o.id);
                  return (
                    <tr key={o.id} style={flagged ? { background: '#fdeed8' } : undefined}>
                      <td>
                        {o.buyer.businessName ?? o.buyer.name}
                        {o.status !== 'ACTIVE' && (
                          <div>
                            <Badge>{o.status.replace('_', ' ').toLowerCase()}</Badge>
                          </div>
                        )}
                      </td>
                      <td>{o.buyer.phone ? <a href={telHref(o.buyer.phone)}>{o.buyer.phone}</a> : <span className="muted">–</span>}</td>
                      <td>
                        {o.quantity} · {formatKobo(o.unitPriceKobo * o.quantity)}
                      </td>
                      <td>
                        {recording && o.status === 'ACTIVE' ? (
                          <div className="stack" style={gap(6)}>
                            <input
                              className="input"
                              inputMode="numeric"
                              aria-label={`Delivered to ${o.buyer.name}`}
                              placeholder={o.deliveredQty !== null ? String(o.deliveredQty) : String(o.quantity)}
                              value={counts[o.id] ?? ''}
                              onChange={(e) => setCounts((c) => ({ ...c, [o.id]: e.target.value.replace(/\D/g, '') }))}
                            />
                            {flagged && (
                              <>
                                <label className="tiny row" style={{ gap: 4 }}>
                                  <input
                                    type="checkbox"
                                    checked={overrides[o.id]?.on ?? false}
                                    onChange={(e) => setOverrides((m) => ({ ...m, [o.id]: { on: e.target.checked, note: m[o.id]?.note ?? '' } }))}
                                  />
                                  confirm
                                </label>
                                <input
                                  className="input"
                                  placeholder="Why?"
                                  aria-label="Override note"
                                  value={overrides[o.id]?.note ?? ''}
                                  onChange={(e) => setOverrides((m) => ({ ...m, [o.id]: { on: m[o.id]?.on ?? true, note: e.target.value } }))}
                                />
                              </>
                            )}
                          </div>
                        ) : o.deliveredQty !== null ? (
                          <>
                            {o.deliveredQty}
                            {o.deliveryNote && <div className="tiny muted">{o.deliveryNote}</div>}
                          </>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                      <td>{o.receivedAt ? <Badge tone="green">Confirmed</Badge> : <span className="muted">–</span>}</td>
                      <td>
                        {o.payment ? (
                          <button type="button" className="button button-ghost button-sm" onClick={() => onPayment(o)}>
                            {formatKobo(o.payment.amountKobo)} {o.payment.method.toLowerCase()}
                          </button>
                        ) : b.status === 'DELIVERED' && o.status === 'ACTIVE' && o.deliveredQty !== null ? (
                          <Button size="sm" variant="secondary" onClick={() => onPayment(o)}>
                            Record · {formatKobo(o.amountDueKobo)}
                          </Button>
                        ) : (
                          <span className="muted">Due {formatKobo(o.amountDueKobo)}</span>
                        )}
                      </td>
                      <td>
                        {o.issue ? (
                          <Link to={`/coordinator/issues/${o.issue.id}`}>
                            <Badge tone={o.issue.status === 'OPEN' ? 'amber' : o.issue.status === 'CREDITED' ? 'green' : 'neutral'}>
                              {o.issue.status.toLowerCase()} · {o.issue.affectedQty}
                            </Badge>
                          </Link>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function EventsCard({ batch: b }: { batch: CoordBatch }) {
  return (
    <Card>
      <div className="stack" style={gap(12)}>
        <h2>Timeline</h2>
        {b.events.length === 0 ? (
          <p className="muted">No events yet.</p>
        ) : (
          <ol className="timeline">
            {[...b.events].reverse().map((e) => (
              <li key={e.id} className={e.toStatus ? 'done' : 'update'}>
                <span className="dot" aria-hidden="true" />
                <div className="row between">
                  <strong>{e.toStatus ? batchStatusLabel[e.toStatus] : e.type.replaceAll('_', ' ').toLowerCase()}</strong>
                  <span className="tiny muted">{formatDateTime(e.at)}</span>
                </div>
                {e.note && <div className="small">{e.note}</div>}
                {e.buyerNote && <div className="small muted">Buyers saw: “{e.buyerNote}”</div>}
                {e.actor && <div className="tiny muted">by {e.actor}</div>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}

function BuyerNoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextAreaField
      label="Message to buyers (optional)"
      maxLength={280}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      hint={`Shown on their tracker and emailed to them. ${value.length}/280`}
    />
  );
}

function TransitionDialog({ batch: b, to, onClose, onDone }: { batch: CoordBatch; to: Target; onClose: () => void; onDone: (b: CoordBatch) => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const run = useMutation({
    mutationFn: () => coordinatorApi.transition(b.id, { to, note: note.trim() || null, buyerNote: buyerNote.trim() || null }),
    onSuccess: (next) => {
      onDone(next);
      toast.success(`${batchStatusLabel[next.status]}.`);
      onClose();
    },
    meta: { silent: true },
  });
  const destructive = to === 'RELEASED' || to === 'CANCELLED';
  return (
    <Dialog open onClose={onClose} title={TARGET_LABEL[to]}>
      {destructive && (
        <Banner tone="warn">
          {to === 'RELEASED'
            ? 'Buyers will be asked to roll over or release. Nobody is charged.'
            : 'The batch is withdrawn and buyers are notified. This can’t be undone.'}
        </Banner>
      )}
      <TextAreaField label="Internal note (optional)" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      <BuyerNoteField value={buyerNote} onChange={setBuyerNote} />
      {run.error && <ErrorBanner error={run.error} />}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" onClick={onClose}>
          Back
        </Button>
        <Button variant={destructive ? 'danger' : 'primary'} loading={run.isPending} onClick={() => run.mutate()}>
          {TARGET_LABEL[to]}
        </Button>
      </div>
    </Dialog>
  );
}

const EVENT_TYPES: { value: EventBody['type']; label: string }[] = [
  { value: 'NOTE', label: 'Note' },
  { value: 'LATE_DELIVERY', label: 'Late delivery' },
  { value: 'SHORT_COUNT', label: 'Short count' },
  { value: 'QUALITY', label: 'Quality problem' },
  { value: 'BUYER_ABSENT', label: 'Buyer absent' },
];

function IncidentDialog({ batch: b, onClose, onDone }: { batch: CoordBatch; onClose: () => void; onDone: (b: CoordBatch) => void }) {
  const toast = useToast();
  const [type, setType] = useState<EventBody['type']>('NOTE');
  const [note, setNote] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const run = useMutation({
    mutationFn: () => coordinatorApi.addEvent(b.id, { type, note: note.trim(), buyerNote: buyerNote.trim() || null }),
    onSuccess: (next) => {
      onDone(next);
      toast.success(buyerNote.trim() ? 'Recorded and buyers notified.' : 'Recorded.');
      onClose();
    },
    meta: { silent: true },
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim()) run.mutate();
  };
  return (
    <Dialog open onClose={onClose} title="Record incident or update">
      <form className="stack" onSubmit={onSubmit} noValidate>
        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value as EventBody['type'])}>
          {EVENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </SelectField>
        <TextAreaField label="What happened (internal)" maxLength={1000} required value={note} onChange={(e) => setNote(e.target.value)} />
        <BuyerNoteField value={buyerNote} onChange={setBuyerNote} />
        {run.error && <ErrorBanner error={run.error} />}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={run.isPending} disabled={!note.trim()}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PaymentDialog({ order: o, onClose, onDone }: { order: CoordOrder; onClose: () => void; onDone: (b: CoordBatch) => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String((o.payment?.amountKobo ?? o.amountDueKobo) / 100));
  const [method, setMethod] = useState<PaymentBody['method']>(o.payment?.method ?? 'CASH');
  const [reference, setReference] = useState(o.payment?.reference ?? '');
  const [amountError, setAmountError] = useState<string | null>(null);

  const record = useMutation({
    mutationFn: (body: PaymentBody) => coordinatorApi.recordPayment(o.id, body),
    onSuccess: (next) => {
      onDone(next);
      toast.success('Payment recorded.');
      onClose();
    },
    meta: { silent: true },
  });
  const clear = useMutation({
    mutationFn: () => coordinatorApi.clearPayment(o.id),
    onSuccess: (next) => {
      onDone(next);
      toast.success('Payment cleared.');
      onClose();
    },
    meta: { silent: true },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n < 0) return setAmountError('Enter the amount in naira.');
    setAmountError(null);
    record.mutate({ amountKobo: nairaToKobo(n), method, ...(reference.trim() ? { reference: reference.trim() } : {}) });
  };

  return (
    <Dialog open onClose={onClose} title={`Payment · ${o.buyer.businessName ?? o.buyer.name}`}>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <p className="small muted">Amount due: {formatKobo(o.amountDueKobo)}</p>
        <TextField label="Amount received (₦)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={amountError} />
        <SelectField label="Method" value={method} onChange={(e) => setMethod(e.target.value as PaymentBody['method'])}>
          <option value="CASH">Cash</option>
          <option value="TRANSFER">Transfer</option>
          <option value="POS">POS</option>
        </SelectField>
        {method !== 'CASH' && (
          <TextField label="Reference (optional)" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
        )}
        {o.payment && (
          <p className="tiny muted">
            Recorded by {o.payment.recordedBy} on {formatDateTime(o.payment.paidAt)}
          </p>
        )}
        {(record.error ?? clear.error) && <ErrorBanner error={record.error ?? clear.error} />}
        <div className="row between">
          {o.payment ? (
            <Button variant="danger-outline" loading={clear.isPending} onClick={() => clear.mutate()}>
              Clear payment
            </Button>
          ) : (
            <span />
          )}
          <div className="row">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={record.isPending}>
              Save
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
