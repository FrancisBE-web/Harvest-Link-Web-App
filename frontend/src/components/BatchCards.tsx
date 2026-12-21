import type { MarketBatch } from '../api';
import { closesIn, cropLabel, formatDay, formatKobo, unitLabel, unitName } from '../lib/format';
import { ProduceImage, produceKind } from './Harvest';
import { Icon } from './Icon';

export function Segments({ filled, target, shipsAt, className = 'batch-progress-segments' }: { filled: number; target: number; shipsAt: number; className?: string }) {
  const count = Math.min(Math.max(target, 1), 60);
  const per = target / count;
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={(i + 1) * per <= filled + per / 2 && filled > 0 ? 'filled' : undefined} />
      ))}
      <i className="batch-progress-marker" style={{ left: `${target > 0 ? Math.min(100, (shipsAt / target) * 100) : 80}%` }} />
    </div>
  );
}

export function MarketBatchCard({ batch: b, now, selected, onOpen }: { batch: MarketBatch; now: number; selected?: boolean; onOpen: () => void }) {
  const remainingToShip = Math.max(b.shipsAtQty - b.reservedQty, 0);
  const closes = closesIn(b.closesAt, now);
  return (
    <article className={`batch-card${selected ? ' selected' : ''}`}>
      <button type="button" className="batch-card-main" onClick={onOpen} aria-label={`${cropLabel[b.crop]}${b.variety ? ` (${b.variety})` : ''} from ${b.supplierName}`}>
        <div className="batch-card-top">
          <ProduceImage kind={produceKind(b.crop, b.variety)} className="market-produce-image" />
          <div className="batch-card-description">
            <h3>
              {cropLabel[b.crop]} {b.variety && <span>({b.variety})</span>}
            </h3>
            <p className="batch-card-supplier">{b.supplierName}</p>
          </div>
          <span className="card-price">
            {formatKobo(b.unitPriceKobo)}
            <small>per {unitName(b.unit)}</small>
          </span>
        </div>
        <Segments filled={b.reservedQty} target={b.targetQty} shipsAt={b.shipsAtQty} />
        <div className="batch-card-bottom">
          <span className="batch-card-progress-copy">
            <span className="mobile-progress-copy">
              {b.reservedQty}/{b.targetQty} {remainingToShip > 0 ? `${remainingToShip} more to ship` : 'confirmed, will ship'}
            </span>
            <span className="desktop-progress-copy">
              {b.reservedQty} of {b.targetQty} {unitLabel(b.unit, b.targetQty)}
              {b.myReservation ? ` · ${b.myReservation.quantity} yours` : ''}
            </span>
          </span>
          <span className="mobile-close-copy">
            <Icon name="clock" size={14} />
            {b.paused ? 'Paused by supplier' : closes === 'Closed' ? 'Batch closed' : `Closes in ${closes}`}
          </span>
          <span className="desktop-close-copy">Delivery {formatDay(b.deliveryDate)}</span>
        </div>
      </button>
    </article>
  );
}
