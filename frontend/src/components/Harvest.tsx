import { useState } from 'react';
import { Link } from 'react-router';
import type { Crop } from '../api';
import { Icon } from './Icon';

export function Brand({ light = false, to = '/' }: { light?: boolean; to?: string }) {
  return (
    <Link to={to} className={`brand${light ? ' brand-light' : ''}`} aria-label="HarvestLink home">
      <span className="brand-mark">
        <Icon name="leaf" size={18} />
      </span>
      <span>
        Harvest<span className="brand-accent">Link</span>
      </span>
    </Link>
  );
}

export function AuthStory() {
  return (
    <aside className="auth-brand-panel">
      <Brand light />
      <div className="auth-visual" aria-hidden="true">
        <img className="auth-desktop-art" src="/assets/auth/desktop-marketplace-hero.png" alt="" />
      </div>
      <div className="auth-pitch">
        <h1>
          Fresh produce,
          <br />
          ordered together.
        </h1>
        <p>Reserve produce together with other buyers and food businesses in your area. Batches ship once they’re 80% full.</p>
      </div>
    </aside>
  );
}

const produceImages = {
  'roma-tomatoes': { src: '/assets/produce/roma-tomatoes.png', label: 'Roma tomatoes in a basket' },
  'tatashe-peppers': { src: '/assets/produce/tatashe-peppers.jpg', label: 'Tatashe peppers' },
  'scotch-bonnet-peppers': { src: '/assets/produce/scotch-bonnet-peppers.jpg', label: 'Scotch bonnet peppers' },
} as const;

export type ProduceKind = keyof typeof produceImages;

export function produceKind(crop: Crop, variety?: string | null): ProduceKind {
  if (crop === 'TOMATO') return 'roma-tomatoes';
  return variety && /scotch|bonnet|ata rodo/i.test(variety) ? 'scotch-bonnet-peppers' : 'tatashe-peppers';
}

export function ProduceImage({ kind = 'roma-tomatoes', className = '' }: { kind?: ProduceKind; className?: string }) {
  const image = produceImages[kind];
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={`produce-image produce-image-fallback ${className}`} role="img" aria-label={`${image.label} image unavailable`}>
        <small>Image unavailable</small>
      </span>
    );
  }
  return <img className={`produce-image ${className}`} src={image.src} alt={image.label} loading="lazy" onError={() => setFailed(true)} />;
}

export function CrateGrid({
  total,
  filled,
  yours = 0,
  className = 'crate-grid',
  filledClass = 'filled',
  yoursClass = 'yours',
  label,
}: {
  total: number;
  filled: number;
  yours?: number;
  className?: string;
  filledClass?: string;
  yoursClass?: string;
  label?: string;
}) {
  const cells = Math.min(Math.max(total, 0), 200);
  const scale = total > 200 ? total / 200 : 1;
  return (
    <div className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {Array.from({ length: cells }, (_, i) => {
        const at = (i + 1) * scale;
        const cls = at <= filled ? filledClass : at <= filled + yours ? yoursClass : '';
        return <i key={i} className={cls || undefined} />;
      })}
    </div>
  );
}

export function OrderProgress({ stage }: { stage: 0 | 1 | 2 | 3 }) {
  const labels = ['Reserved', 'Pooled', 'In transit', 'Delivered'];
  return (
    <div className="order-progress" data-stage={stage}>
      <div className="progress-line">
        {labels.map((l, i) => (
          <i key={l} className={i === stage ? 'current' : undefined} />
        ))}
      </div>
      <div className="progress-stages">
        {labels.map((l, i) => (
          <span key={l} className={i === stage ? 'current' : undefined}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Stat({ value, label, tone }: { value: React.ReactNode; label: string; tone?: string }) {
  return (
    <div className={`stat-card ${tone ?? ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
