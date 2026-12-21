import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { coordinatorApi } from '../../api';
import { BatchStatusBadge } from '../../components/BatchBits';
import { Stat } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { DashboardHead } from '../../components/Layout';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Button, Dialog, ErrorBanner, Spinner, TextField } from '../../components/ui';
import { addDays, closesIn, cropLabel, formatDateTime, formatDay, telHref, timeAgo, timeLeft, todayLagos, whatsappHref } from '../../lib/format';
import { copyText } from '../../lib/download';
import { useNow } from '../../lib/useNow';

const MAX_ACTIONS = 3;

export function DashboardPage() {
  const today = todayLagos();
  const [range, setRange] = useState({ from: addDays(today, -3), to: addDays(today, 3) });
  const [shareOpen, setShareOpen] = useState(false);
  const now = useNow();
  const query = useQuery({
    queryKey: ['coord-dashboard', range],
    queryFn: ({ signal }) => coordinatorApi.dashboard(range, signal),
    refetchInterval: 60_000,
  });
  const batches = useQuery({
    queryKey: ['coord-batches', { from: range.from, to: range.to, overview: true }],
    queryFn: ({ signal }) => coordinatorApi.batches({ from: range.from, to: range.to, limit: 50 }, signal),
    refetchInterval: 60_000,
  });

  return (
    <>
      <DashboardHead
        role="Coordinator"
        title="Batches this week"
        subtitle="Review pooled orders and keep deliveries moving."
        actions={
          <Button variant="secondary" onClick={() => setShareOpen(true)}>
            <Icon name="share" size={16} />
            Export for WhatsApp
          </Button>
        }
      />
      <div className="filters-grid">
        <TextField label="Delivery from" type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
        <TextField label="Delivery to" type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
      </div>
      <QueryState query={query}>
        {(d) => {
          const active = Object.entries(d.batchesByStatus)
            .filter(([st]) => !['DELIVERED', 'RELEASED', 'CANCELLED'].includes(st))
            .reduce((sum, [, n]) => sum + n, 0);
          const issues = d.needsAction.openIssues;
          const hidden = [d.needsAction.atRisk, d.needsAction.awaitingSupplyConfirmation, d.needsAction.deliveriesToRecord].reduce(
            (sum, list) => sum + Math.max(0, list.length - MAX_ACTIONS),
            0,
          );
          return (
            <>
              <div className="stat-grid">
                <Stat value={active} label="active batches" />
                <Stat value={d.unitsPooled} label="crates and bags pooled" />
                <Stat value={d.activeBuyers} label={`buyers · ${d.activeSuppliers} ${d.activeSuppliers === 1 ? 'supplier' : 'suppliers'}`} />
                <Stat value={issues.count} label="open issues" tone={issues.count ? 'alert' : undefined} />
              </div>
              <div className="coordinator-grid coordinator-dashboard-grid">
                <section className="table-card coordinator-table-card">
                  <h2>Batch overview</h2>
                  {batches.isPending ? (
                    <Spinner />
                  ) : batches.isError ? (
                    <ErrorBanner error={batches.error} onRetry={() => void batches.refetch()} />
                  ) : batches.data.data.length === 0 ? (
                    <p className="privacy-note">No batches deliver in this range.</p>
                  ) : (
                    <div className="responsive-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Batch</th>
                            <th>Delivery</th>
                            <th>Closes</th>
                            <th>Pooled</th>
                            <th>Buyers</th>
                            <th>Status</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {batches.data.data.map((b) => (
                            <tr key={b.id}>
                              <td>
                                <strong>
                                  {cropLabel[b.crop]}
                                  {b.variety ? ` (${b.variety})` : ''}
                                </strong>
                                <small>
                                  {b.zone.name} · {b.supplier.businessName ?? b.supplier.name}
                                </small>
                              </td>
                              <td>{formatDay(b.deliveryDate)}</td>
                              <td>{b.status === 'OPEN' ? closesIn(b.closesAt, now) : '–'}</td>
                              <td>
                                {b.reservedQty}/{b.targetQty}
                              </td>
                              <td>{b.buyerCount}</td>
                              <td>
                                <BatchStatusBadge status={b.status} paused={b.paused} />
                              </td>
                              <td>
                                <Link className="text-link" to={`/coordinator/batches/${b.id}`}>
                                  Open batch
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <section className="needs-action">
                  <h2>Needs action</h2>
                  {issues.count > 0 && (
                    <div className="action-card">
                      <strong>
                        {issues.count} open {issues.count === 1 ? 'issue' : 'issues'}
                      </strong>
                      <p>{issues.oldestAt ? `Oldest reported ${timeAgo(issues.oldestAt, now)}.` : 'Buyers reported problems after delivery.'}</p>
                      <Link className="text-link" to="/coordinator/issues?status=OPEN">
                        Review issues
                      </Link>
                    </div>
                  )}
                  {d.needsAction.atRisk.slice(0, MAX_ACTIONS).map((b) => (
                    <div key={b.id} className="action-card">
                      <strong>
                        {cropLabel[b.crop]} · {b.zone} may not fill
                      </strong>
                      <p>
                        {b.reservedQty}/{b.targetQty}, ships at {b.shipsAtQty}. Closes in {timeLeft(b.closesAt, now)}.
                      </p>
                      <Link className="text-link" to={`/coordinator/batches/${b.id}`}>
                        Open batch
                      </Link>
                    </div>
                  ))}
                  {d.needsAction.awaitingSupplyConfirmation.slice(0, MAX_ACTIONS).map((b) => (
                    <div key={b.id} className="action-card">
                      <strong>
                        {cropLabel[b.crop]} · {b.zone}: waiting for {b.supplier}
                      </strong>
                      <p>Pooled for {formatDay(b.deliveryDate)}. The supplier hasn’t confirmed supply.</p>
                      <div className="row">
                        <Link className="text-link" to={`/coordinator/batches/${b.id}`}>
                          Open batch
                        </Link>
                        {b.supplierPhone && (
                          <a className="text-link" href={telHref(b.supplierPhone)}>
                            Call supplier
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  {d.needsAction.deliveriesToRecord.slice(0, MAX_ACTIONS).map((b) => (
                    <div key={b.id} className="action-card">
                      <strong>
                        Record deliveries · {cropLabel[b.crop]} · {b.zone}
                      </strong>
                      <p>
                        {formatDay(b.deliveryDate)} · {b.undelivered} {b.undelivered === 1 ? 'order' : 'orders'} to record
                      </p>
                      <Link className="text-link" to={`/coordinator/batches/${b.id}`}>
                        Record counts
                      </Link>
                    </div>
                  ))}
                  {hidden > 0 && (
                    <Link className="text-link" to="/coordinator/batches">
                      {hidden} more in Listings
                    </Link>
                  )}
                  {issues.count === 0 && !d.needsAction.atRisk.length && !d.needsAction.awaitingSupplyConfirmation.length && !d.needsAction.deliveriesToRecord.length && (
                    <div className="action-card">
                      <strong>All clear</strong>
                      <p>Nothing needs you right now.</p>
                    </div>
                  )}
                </section>
              </div>
              <p className="privacy-note">
                {formatDay(d.range.from)} – {formatDay(d.range.to)} · updated {formatDateTime(new Date(query.dataUpdatedAt).toISOString())}
              </p>
            </>
          );
        }}
      </QueryState>
      <WeekShareDialog open={shareOpen} onClose={() => setShareOpen(false)} range={range} />
    </>
  );
}

export function WeekShareDialog({ open, onClose, range }: { open: boolean; onClose: () => void; range: { from: string; to: string } }) {
  const toast = useToast();
  const text = useQuery({
    queryKey: ['week-share', range],
    queryFn: () => coordinatorApi.weekShareText(range),
    enabled: open,
    meta: { silent: true },
  });
  const copy = useMutation({
    mutationFn: async (t: string) => {
      if (!(await copyText(t))) throw new Error('copy');
    },
    onSuccess: () => toast.success('Copied.'),
    onError: () => toast.error("Couldn't copy. Select the text and copy it."),
    meta: { silent: true },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Week summary">
      {text.isPending ? (
        <div className="spinner" />
      ) : text.isError ? (
        <ErrorBanner error={text.error} onRetry={() => void text.refetch()} />
      ) : (
        <>
          <textarea className="textarea mono" readOnly rows={12} value={text.data.text} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => copy.mutate(text.data.text)}>
              Copy
            </Button>
            <a className="button button-primary" href={whatsappHref(text.data.text)} target="_blank" rel="noopener noreferrer">
              Open WhatsApp
            </a>
          </div>
        </>
      )}
    </Dialog>
  );
}
