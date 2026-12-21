import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { buyerApi, type ReservationSummary } from '../../api';
import { EmptyState, ErrorBanner, LoadMore, PageHead, PageSpinner } from '../../components/ui';
import { cropLabel, displayStatusLabel, displayTone, formatDay, formatKobo, unitLabel } from '../../lib/format';
import { ActiveOrderCard, isLive } from './OrderBits';

export function OrdersPage() {
  const list = useInfiniteQuery({
    queryKey: ['reservations'],
    queryFn: ({ pageParam, signal }) => buyerApi.reservations({ limit: 20, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const orders = list.data?.pages.flatMap((p) => p.data) ?? [];
  const activeSummary = orders.find((o) => isLive(o.displayStatus));
  const earlier = orders.filter((o) => o.id !== activeSummary?.id);
  const needsDecision = orders.filter((o) => o.displayStatus === 'DIDNT_FILL');

  const active = useQuery({
    queryKey: ['reservation', activeSummary?.id],
    queryFn: ({ signal }) => buyerApi.reservation(activeSummary!.id, signal),
    enabled: !!activeSummary,
    refetchInterval: 60_000,
  });

  return (
    <div className="content-width">
      <PageHead eyebrow="YOUR HARVESTLINK ACTIVITY" title="My orders" text="Follow each batch from reservation to delivery." />
      {list.isPending ? (
        <PageSpinner />
      ) : list.isError ? (
        <ErrorBanner error={list.error} onRetry={() => void list.refetch()} title="Couldn't load your orders" />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="orders"
          title="No orders yet"
          action={
            <Link to="/market" className="button button-primary">
              <span>Browse the market</span>
            </Link>
          }
        >
          Reserve from a batch and track it here until it’s delivered.
        </EmptyState>
      ) : (
        <div className="orders-layout">
          <div>
            {needsDecision.length > 0 && (
              <div className="banner warn" role="status" style={{ marginBottom: 14 }}>
                <div className="banner-body">
                  {needsDecision.length === 1 ? 'One batch' : `${needsDecision.length} batches`} didn’t fill.{' '}
                  <Link className="text-link" to={`/orders/${needsDecision[0]!.id}`}>
                    Choose what happens to your reservation
                  </Link>
                  .
                </div>
              </div>
            )}
            {activeSummary ? (
              active.data ? (
                <ActiveOrderCard order={active.data} linkToDetail />
              ) : active.isError ? (
                <ErrorBanner error={active.error} onRetry={() => void active.refetch()} />
              ) : (
                <PageSpinner />
              )
            ) : (
              <EmptyState
                icon="truck"
                title="Nothing on the way"
                action={
                  <Link to="/market" className="button button-primary">
                    <span>Browse the market</span>
                  </Link>
                }
              >
                Your next reservation will be tracked here.
              </EmptyState>
            )}
          </div>
          <section>
            <h2 className="section-heading">Earlier</h2>
            {earlier.length === 0 ? (
              <p className="muted small">Past orders will appear here.</p>
            ) : (
              <div className="earlier-list">
                {earlier.map((o) => (
                  <EarlierRow key={o.id} order={o} />
                ))}
              </div>
            )}
            <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
          </section>
        </div>
      )}
    </div>
  );
}

const BADGE_CLASS = { neutral: '', green: 'badge-ok', amber: 'badge-warn', danger: 'badge-danger', primary: 'badge-primary' } as const;

function EarlierRow({ order: o }: { order: ReservationSummary }) {
  const qty = o.deliveredQty ?? o.quantity;
  return (
    <Link to={`/orders/${o.id}`}>
      <span>
        <strong>
          {qty} {unitLabel(o.batch.unit, qty)} of {cropLabel[o.batch.crop].toLowerCase()} · {o.batch.zone.name}
        </strong>
        <small>
          {o.batch.supplierName} · {formatDay(o.batch.deliveryDate)} · {formatKobo(o.amountDueKobo)}
        </small>
      </span>
      <span className={`badge ${BADGE_CLASS[displayTone(o.displayStatus)]}`}>{displayStatusLabel[o.displayStatus]}</span>
    </Link>
  );
}

