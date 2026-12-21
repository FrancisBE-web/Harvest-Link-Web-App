import { useInfiniteQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { type BatchStatus, supplierApi, type SupplierBatchSummary } from '../../api';
import { CrateGrid, ProduceImage, produceKind } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { DashboardHead } from '../../components/Layout';
import { EmptyState, ErrorBanner, LoadMore, PageSpinner } from '../../components/ui';
import { batchStatusLabel, cropLabel, formatDay, formatKobo, timeLeft, unitLabel } from '../../lib/format';
import { useNow } from '../../lib/useNow';

const FILTERS: (BatchStatus | 'ALL')[] = ['ALL', 'OPEN', 'POOLED', 'SUPPLY_CONFIRMED', 'IN_TRANSIT', 'DELIVERED', 'RELEASED', 'CANCELLED'];

const GROUPS: { title: string; statuses: BatchStatus[] }[] = [
  { title: 'Ready to dispatch', statuses: ['POOLED', 'SUPPLY_CONFIRMED', 'IN_TRANSIT'] },
  { title: 'Taking reservations', statuses: ['OPEN'] },
  { title: 'Finished', statuses: ['DELIVERED', 'RELEASED', 'CANCELLED'] },
];

const DISPATCH_LABEL: Partial<Record<BatchStatus, string>> = {
  POOLED: 'Ready to dispatch',
  SUPPLY_CONFIRMED: 'Supply confirmed',
  IN_TRANSIT: 'On the way',
};

export function SupplierHomePage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as BatchStatus | null) ?? undefined;
  const now = useNow();

  const list = useInfiniteQuery({
    queryKey: ['supplier-batches', status],
    queryFn: ({ pageParam, signal }) => supplierApi.list({ status, limit: 30, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const batches = list.data?.pages.flatMap((p) => p.data) ?? [];

  const feature = !status ? (batches.find((b) => b.status === 'POOLED') ?? batches.find((b) => b.status === 'SUPPLY_CONFIRMED' || b.status === 'IN_TRANSIT')) : undefined;

  return (
    <div className="dashboard-layout dashboard-supplier-layout">
      <section className="dashboard-content">
        <DashboardHead role="Supplier" title="Your batches" subtitle="Keep track of reservations and delivery." />
        <div className="dashboard-action-row">
          <p>Your produce workspace</p>
          <Link to="/supplier/post" className="button button-accent">
            <Icon name="plus" size={18} />
            <span>Post produce</span>
          </Link>
        </div>
        <div className="choice-pills" role="group" aria-label="Status">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={(status ?? 'ALL') === f ? 'selected' : ''}
              aria-pressed={(status ?? 'ALL') === f}
              onClick={() => setParams(f === 'ALL' ? {} : { status: f }, { replace: true })}
            >
              {f === 'ALL' ? 'All' : batchStatusLabel[f]}
            </button>
          ))}
        </div>
        {list.isPending ? (
          <PageSpinner />
        ) : list.isError ? (
          <ErrorBanner error={list.error} onRetry={() => void list.refetch()} title="Couldn't load your batches" />
        ) : batches.length === 0 ? (
          <EmptyState
            title={status ? 'No batches with this status' : 'No active batches'}
            action={
              <Link to="/supplier/post" className="button button-primary">
                <span>Post produce</span>
              </Link>
            }
          >
            Post a produce listing to start a batch.
          </EmptyState>
        ) : (
          <>
            {feature && <DispatchFeature batch={feature} />}
            {GROUPS.map((g) => {
              const items = batches.filter((b) => g.statuses.includes(b.status) && b !== feature);
              if (!items.length) return null;
              return (
                <section key={g.title}>
                  <h2 className="section-heading">{g.title}</h2>
                  <div className="supplier-cards">
                    {items.map((b) => (
                      <SupplierCard key={b.id} batch={b} now={now} />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
        <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
      </section>
    </div>
  );
}

function DispatchFeature({ batch: b }: { batch: SupplierBatchSummary }) {
  return (
    <section className="dispatch-feature">
      <div className="dispatch-head">
        <span className="status-pill">{DISPATCH_LABEL[b.status] ?? batchStatusLabel[b.status]}</span>
        <strong>
          {b.reservedQty}
          <small>/{b.targetQty}</small>
        </strong>
      </div>
      <h2>
        {cropLabel[b.crop]}
        {b.variety ? ` (${b.variety})` : ''} · {b.zone.name}
      </h2>
      <p>
        Delivery {formatDay(b.deliveryDate)} · {b.buyerCount} {b.buyerCount === 1 ? 'buyer' : 'buyers'}
      </p>
      <CrateGrid total={b.targetQty} filled={b.reservedQty} />
      <Link to={`/supplier/batches/${b.id}`} className="button button-accent">
        <span>{b.status === 'POOLED' ? 'Confirm supply and dispatch' : 'View batch'}</span>
      </Link>
    </section>
  );
}

function SupplierCard({ batch: b, now }: { batch: SupplierBatchSummary; now: number }) {
  const fill = b.targetQty > 0 ? Math.min(100, Math.round((b.reservedQty / b.targetQty) * 100)) : 0;
  const toShip = Math.max(0, b.targetQty - b.reservedQty);
  return (
    <Link to={`/supplier/batches/${b.id}`} className="supplier-list-card">
      <div className="batch-card-top">
        <ProduceImage kind={produceKind(b.crop, b.variety)} />
        <div>
          <h3>
            {cropLabel[b.crop]}
            {b.variety ? ` (${b.variety})` : ''} · {b.zone.name}
          </h3>
          <p>
            Delivery {formatDay(b.deliveryDate)} · {b.buyerCount} {b.buyerCount === 1 ? 'buyer' : 'buyers'}
          </p>
        </div>
        <span className="badge">{b.status === 'OPEN' ? `${fill}%` : batchStatusLabel[b.status]}</span>
      </div>
      <div className="progress-track">
        <span style={{ width: `${fill}%` }} />
      </div>
      <p className="fill-copy">
        {b.reservedQty}/{b.targetQty} {unitLabel(b.unit, b.targetQty)} · {formatKobo(b.unitPriceKobo)} each
        {b.status === 'OPEN' && toShip > 0 ? ` · ${toShip} more to fill` : ''}
      </p>
      {b.status === 'OPEN' && (
        <div className="expiry-note">
          <Icon name="clock" size={15} />
          {b.paused ? 'Paused, not taking reservations' : `Reservations close in ${timeLeft(b.closesAt, now)}`}
        </div>
      )}
    </Link>
  );
}
