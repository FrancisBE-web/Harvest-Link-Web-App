import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useEffect,
  useId,
  useRef,
} from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api';
import type { Tone } from '../lib/format';
import { Icon, type IconName } from './Icon';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent' | 'soft' | 'danger' | 'danger-outline' | 'danger-text';
  size?: 'md' | 'sm';
  block?: boolean;
  loading?: boolean;
};

const KIND: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'button-primary',
  secondary: 'button-outline',
  ghost: 'button-ghost',
  accent: 'button-accent',
  soft: 'button-soft',
  danger: 'button-danger',
  'danger-outline': 'button-danger-outline',
  'danger-text': 'button-danger-text',
};

export function buttonClass(variant: NonNullable<ButtonProps['variant']> = 'primary', opts: { block?: boolean; size?: 'md' | 'sm' } = {}) {
  return ['button', KIND[variant], opts.size === 'sm' && 'button-sm', opts.block && 'button-block'].filter(Boolean).join(' ');
}

export function Button({ variant = 'primary', size = 'md', block, loading, disabled, children, className, ...rest }: ButtonProps) {
  const cls = [buttonClass(variant, { block, size }), className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <span className="spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

export function Spinner({ label = 'Loading', large }: { label?: string; large?: boolean }) {
  return (
    <span role="status" className="row" style={{ gap: 8 }}>
      <span className={large ? 'spinner lg' : 'spinner'} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageSpinner() {
  return (
    <div className="center-pad">
      <Spinner large />
    </div>
  );
}

type FieldBase = { label: string; hint?: ReactNode; error?: string | null | undefined };

function FieldShell({ id, label, hint, error, className, children }: FieldBase & { id: string; className?: string; children: ReactNode }) {
  return (
    <label className={['field', className].filter(Boolean).join(' ')} htmlFor={id}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && (
        <small id={`${id}-hint`} className="field-hint">
          {hint}
        </small>
      )}
      {error && (
        <small id={`${id}-err`} className="field-error" role="alert">
          {error}
        </small>
      )}
    </label>
  );
}

function described(id: string, hint: unknown, error: unknown) {
  return error ? `${id}-err` : hint ? `${id}-hint` : undefined;
}

export function TextField({ label, hint, error, id, fieldClassName, ...rest }: FieldBase & { fieldClassName?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} className={fieldClassName}>
      <input id={inputId} aria-invalid={error ? true : undefined} aria-describedby={described(inputId, hint, error)} {...rest} />
    </FieldShell>
  );
}

export function SelectField({ label, hint, error, id, children, fieldClassName, ...rest }: FieldBase & { fieldClassName?: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} className={fieldClassName}>
      <select id={inputId} aria-invalid={error ? true : undefined} aria-describedby={described(inputId, hint, error)} {...rest}>
        {children}
      </select>
    </FieldShell>
  );
}

export function TextAreaField({ label, hint, error, id, fieldClassName, ...rest }: FieldBase & { fieldClassName?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <FieldShell id={inputId} label={label} hint={hint} error={error} className={fieldClassName}>
      <textarea id={inputId} aria-invalid={error ? true : undefined} aria-describedby={described(inputId, hint, error)} {...rest} />
    </FieldShell>
  );
}

export function ErrorBanner({ error, onRetry, title }: { error: unknown; onRetry?: () => void; title?: string }) {
  if (!error) return null;
  const e = ApiError.from(error);
  if (e.code === 'CANCELLED') return null;
  return (
    <div className="banner error" role="alert">
      <div className="banner-body">
        {title && <div className="strong">{title}</div>}
        <div>{e.message}</div>
        {e.retryAfterSeconds && <span className="request-id">Try again in {e.retryAfterSeconds} s.</span>}
        {e.requestId && e.status >= 500 && <span className="request-id">Reference: {e.requestId}</span>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'success' | 'error'; children: ReactNode }) {
  return (
    <div className={`banner ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="banner-body">{children}</div>
    </div>
  );
}

const BADGE: Record<Tone, string> = { neutral: '', green: 'badge-ok', amber: 'badge-warn', danger: 'badge-danger', primary: 'badge-primary' };

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={['badge', BADGE[tone]].filter(Boolean).join(' ')}>{children}</span>;
}

export function Card({ children, tight, alt, className }: { children: ReactNode; tight?: boolean; alt?: boolean; className?: string }) {
  return <section className={['info-card', tight && 'tight', alt && 'alt', className].filter(Boolean).join(' ')}>{children}</section>;
}

export function EmptyState({ title, children, action, icon = 'leaf' }: { title: string; children?: ReactNode; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={24} />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}

export function PageHead({
  title,
  eyebrow,
  text,
  back,
  actions,
}: {
  title: string;
  eyebrow?: string;
  text?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="screen-title">
      {back && (
        <Link className="back-link" to={back.to}>
          <Icon name="back" size={17} /> {back.label}
        </Link>
      )}
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {actions && <div className="title-action">{actions}</div>}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max, label }: { value: number; onChange: (v: number) => void; min?: number; max: number; label: string }) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Number.isFinite(v) ? Math.trunc(v) : min)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="Decrease">
        −
      </button>
      <input inputMode="numeric" aria-label={label} value={value} onChange={(e) => set(Number(e.target.value.replace(/\D/g, '') || min))} />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Increase">
        +
      </button>
    </div>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="dialog-title">
      {open && (
        <div className="stack" style={gap(14)}>
          <div className="row between">
            <h2 id="dialog-title">{title}</h2>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
              <Icon name="close" size={18} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
      <Button variant="secondary" loading={loading} onClick={onClick}>
        Load more
      </Button>
    </div>
  );
}

export const gap = (px: number) => ({ '--gap': `${px}px` }) as CSSProperties;
