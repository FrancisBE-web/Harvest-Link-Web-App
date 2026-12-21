import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { buyerApi, type Crop, type MarketBatch } from '../../api';
import { useUser } from '../../auth/AuthProvider';
import { MarketBatchCard } from '../../components/BatchCards';
import { CrateGrid } from '../../components/Harvest';
import { Icon } from '../../components/Icon';
import { EmptyState, ErrorBanner, LoadMore, PageSpinner } from '../../components/ui';
import { cropLabel, formatDay, formatKobo, shortDay, unitLabel, unitName } from '../../lib/format';
import { useNow } from '../../lib/useNow';
import { useZones } from '../../lib/useZones';

const CROPS: Array<[Crop | 'ALL', string, string]> = [
  ['ALL', 'All crops', 'All'],
  ['TOMATO', 'Tomatoes', 'Tomatoes'],
  ['PEPPER', 'Peppers', 'Peppers'],
];

const desktop = () => window.matchMedia('(min-width: 960px)').matches;

export function MarketplacePage() {
  const user = useUser();
  const navigate = useNavigate();
  const zones = useZones();
  const [params, setParams] = useSearchParams();
  const crop = (params.get('crop') as Crop | null) ?? undefined;
  const date = params.get('date') ?? undefined;
  const zoneId = params.get('zone') ?? user.zone?.id ?? '';
  const now = useNow();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const update = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const days = useQuery({
    queryKey: ['market-days', zoneId, crop],
    queryFn: ({ signal }) => buyerApi.marketplaceDays({ zoneId: zoneId || undefined, crop }, signal),
  });

  const list = useInfiniteQuery({
    queryKey: ['marketplace', zoneId, crop, date],
    queryFn: ({ pageParam, signal }) => buyerApi.marketplace({ zoneId: zoneId || undefined, crop, date, limit: 20, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const batches = list.data?.pages.flatMap((p) => p.data) ?? [];
  const selected = batches.find((b) => b.id === selectedId) ?? batches[0] ?? null;
  const zoneName = zones.data?.find((z) => z.id === zoneId)?.name;
  const total = days.data?.reduce((n, d) => n + d.count, 0);

  return (
    <div className="content-width market-page">
      <div className="market-place-header">
        <label className="field market-location-select">
          <span className="field-label">Delivering to</span>
          <select value={zoneId} onChange={(e) => update('zone', e.target.value)} disabled={!zones.data?.length} aria-label="Delivering to">
            <option value="">Choose a location</option>
            {zones.data?.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <button className="market-calendar-button" type="button" aria-label="Show all delivery dates" onClick={() => update('date')}>
          <Icon name="calendar" size={18} />
        </button>
      </div>
      <div className="market-filters">
        <div className="filter-row day-filter-row" role="group" aria-label="Delivery day">
          <button type="button" onClick={() => update('date')} className={`filter-pill${!date ? ' selected' : ''}`} aria-pressed={!date}>
            <span>
              All
              <br />
              days
            </span>
            <small>{total ?? '–'} batches</small>
          </button>
          {days.data?.map((d) => (
            <button key={d.date} type="button" onClick={() => update('date', d.date)} className={`filter-pill${date === d.date ? ' selected' : ''}`} aria-pressed={date === d.date}>
              <span>{shortDay(d.date)}</span>
              <small>
                {d.count} {d.count === 1 ? 'batch' : 'batches'}
              </small>
            </button>
          ))}
        </div>
        <div className="filter-row" role="group" aria-label="Crop">
          {CROPS.map(([value, label, desktopLabel]) => {
            const on = (crop ?? 'ALL') === value;
            return (
              <button key={value} type="button" onClick={() => update('crop', value === 'ALL' ? undefined : value)} className={`filter-pill${on ? ' selected' : ''}`} aria-pressed={on}>
                <span className="mobile-crop-label">{label}</span>
                <span className="desktop-crop-label">{desktopLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
      {days.isError && <ErrorBanner error={days.error} onRetry={() => void days.refetch()} />}
      <div className="market-toolbar">
        <div>
          <h1>Open batches in {zoneName ?? 'your location'}</h1>
        </div>
      </div>
      {list.isPending ? (
        <PageSpinner />
      ) : list.isError ? (
        <ErrorBanner error={list.error} onRetry={() => void list.refetch()} title="Couldn't load the market" />
      ) : batches.length === 0 ? (
        <EmptyState title="Nothing open right now">New batches usually open each morning. Try another day, crop or location.</EmptyState>
      ) : (
        <div className="market-results-layout">
          <div className="batch-grid">
            {batches.map((b) => (
              <MarketBatchCard
                key={b.id}
                batch={b}
                now={now}
                selected={selected?.id === b.id}
                onOpen={() => (desktop() ? setSelectedId(b.id) : navigate(`/market/${b.id}`))}
              />
            ))}
            <LoadMore hasMore={!!list.hasNextPage} loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
          </div>
          {selected && <DesktopBatchPanel key={selected.id} batch={selected} />}
        </div>
      )}
      <div className="location-note">
        <Icon name="pin" size={17} />
        <span>Connecting buyers and suppliers across locations.</span>
      </div>
    </div>
  );
}

function DesktopBatchPanel({ batch: b }: { batch: MarketBatch }) {
  const navigate = useNavigate();
  const mine = b.myReservation?.quantity ?? 0;
  const max = Math.max(1, mine + b.remainingQty);
  const [quantity, setQuantity] = useState(Math.min(mine || 4, max));
  useEffect(() => setQuantity(Math.min(mine || 4, max)), [mine, max]);
  const others = b.reservedQty - mine;
  const confirmed = others + quantity;
  const toConfirm = Math.max(b.shipsAtQty - confirmed, 0);
  const unavailable = b.paused || b.remainingQty + mine === 0 || (b.status !== 'OPEN' && b.status !== 'POOLED');
  return (
    <aside className="desktop-batch-panel">
      <div className="desktop-batch-heading">
        <div>
          <h2>
            {cropLabel[b.crop]}
            {b.variety ? ` (${b.variety})` : ''}
          </h2>
          <p>
            {b.supplierName} · delivery {formatDay(b.deliveryDate)}
          </p>
        </div>
        <strong>
          {formatKobo(b.unitPriceKobo)}
          <small> / {unitName(b.unit)}</small>
        </strong>
      </div>
      <CrateGrid total={b.targetQty} filled={others} yours={quantity} label={`${confirmed} of ${b.targetQty} with yours`} />
      <div className="desktop-batch-caption">
        <span>
          {confirmed} of {b.targetQty} with yours
        </span>
        <strong>{toConfirm} more to confirm</strong>
      </div>
      <div className="desktop-quantity">
        <div className="stepper">
          <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}>
            −
          </button>
          <strong aria-live="polite">{quantity}</strong>
          <button type="button" aria-label="Increase quantity" disabled={quantity >= max} onClick={() => setQuantity(Math.min(max, quantity + 1))}>
            +
          </button>
        </div>
        <span className="desktop-quantity-summary">
          {unitLabel(b.unit, quantity)} · {formatKobo(b.unitPriceKobo * quantity)} on delivery
        </span>
      </div>
      <button
        type="button"
        className="button button-primary"
        disabled={unavailable}
        onClick={() => navigate(`/market/${b.id}?reserve=${quantity}`)}
      >
        <span>
          {b.paused ? 'Paused by supplier' : mine ? `Change to ${quantity} ${unitLabel(b.unit, quantity)}` : `Reserve ${quantity} ${unitLabel(b.unit, quantity)}`}
        </span>
      </button>
      <small className="desktop-no-charge">
        No payment now. If the batch is under {b.minPercent}% when reservations close, you are released at no cost. Delivered quantity can differ by up to 10%.
      </small>
    </aside>
  );
}
