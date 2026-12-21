import type { BatchStatus, Unit } from '../api';
import { batchStatusLabel, batchTone, unitLabel } from '../lib/format';
import { Badge } from './ui';

export function BatchStatusBadge({ status, paused }: { status: BatchStatus; paused?: boolean }) {
  if (paused && status === 'OPEN') return <Badge tone="amber">Paused</Badge>;
  return <Badge tone={batchTone(status)}>{batchStatusLabel[status]}</Badge>;
}

export function FillBar({ reservedQty, targetQty, shipsAtQty, unit }: { reservedQty: number; targetQty: number; shipsAtQty: number; unit: Unit }) {
  const pct = targetQty > 0 ? Math.min(100, Math.round((reservedQty / targetQty) * 100)) : 0;
  return (
    <div>
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${reservedQty} of ${targetQty} ${unitLabel(unit)} reserved`}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="fill-copy">
        {reservedQty}/{targetQty} {unitLabel(unit, targetQty)} · ships at {shipsAtQty}
      </p>
    </div>
  );
}
