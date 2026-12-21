import { useInfiniteQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { type BatchStatus, coordinatorApi } from '../../api';
import { BatchStatusBadge } from '../../components/BatchBits';
import { EmptyState, ErrorBanner, LoadMore, PageSpinner, SelectField, TextField } from '../../components/ui';
import { DashboardHead } from '../../components/Layout';
import { batchStatusLabel, cropLabel, formatDay, unitLabel } from '../../lib/format';
import { useZones } from '../../lib/useZones';

const STATUSES = Object.keys(batchStatusLabel) as BatchStatus[];

export function CoordinatorBatchesPage() {
  const [params, setParams] = useSearchParams();
  const zones = useZones();
  const filters = {
    status: (params.get('status') as BatchStatus | null) ?? undefined,
    zoneId: params.get('zoneId') ?? undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  };
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const list = useInfiniteQuery({
    queryKey: ['coord-batches', filters],
    queryFn: ({ pageParam, signal }) => coordinatorApi.batches({ ...filters, limit: 30, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <>
      <DashboardHead role="Coordinator" title="Listings" subtitle="Every batch across your zones." />
      <div className="filters-grid">
        <SelectField label="Status" value={filters.status ?? ''} onChange={(e) => set('status', e.target.value)}>
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {batchStatusLabel[s]}
            </option>
          ))}
        </SelectField>
        <SelectField label="Zone" value={filters.zoneId ?? ''} onChange={(e) => set('zoneId', e.target.value)}>
          <option value="">All zones</option>
          {zones.data?.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </SelectField>
        <TextField label="Delivery from" type="date" value={filters.from ?? ''} onChange={(e) => set('from', e.target.value)} />
        <TextField label="Delivery to" type="date" value={filters.to ?? ''} onChange={(e) => set('to', e.target.value)} />
      </div>
      {list.isPending ? (
        <PageSpinner />
      ) : list.isError ? (
        <ErrorBanner error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No batches match">Change the filters to see more.</EmptyState>
      ) : (
        <div className="table-card responsive-table">
          <table>
            <thead>
              <tr>
                <th>Batch</th>
                <th>Supplier</th>
                <th>Delivery</th>
                <th>Fill</th>
                <th>Buyers</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link to={`/coordinator/batches/${b.id}`}>
                      {cropLabel[b.crop]}
                      {b.variety && ` · ${b.variety}`}
                    </Link>
                    <div className="tiny muted">{b.zone.name}</div>
                  </td>
                  <td>{b.supplier.businessName ?? b.supplier.name}</td>
                  <td>{formatDay(b.deliveryDate)}</td>
                  <td>
                    {b.reservedQty}/{b.targetQty} {unitLabel(b.unit)}
                    <div className="tiny muted">ships at {b.shipsAtQty}</div>
                  </td>
                  <td>{b.buyerCount}</td>
                  <td>
                    <BatchStatusBadge status={b.status} paused={b.paused} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
    </>
  );
}
