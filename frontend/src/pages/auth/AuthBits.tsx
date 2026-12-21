import { useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';

export function BackButton({ to, label = 'Go back', className = 'icon-button auth-back' }: { to: string; label?: string; className?: string }) {
  return (
    <Link className={className} to={to} aria-label={label}>
      <Icon name="back" size={18} />
    </Link>
  );
}

export function AuthProgress({ step, total = 3, label = 'Reset password' }: { step: number; total?: number; label?: string }) {
  return (
    <div className="auth-progress" aria-label={`${label}, step ${step} of ${total}`}>
      <div>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < step ? 'complete' : undefined} />
        ))}
      </div>
      <small>
        {label} · step {step} of {total}
      </small>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? (
    <p className="form-error" role="alert">
      {children}
    </p>
  ) : null;
}

export function Input({
  label,
  hint,
  error,
  ...rest
}: { label: string; hint?: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input aria-invalid={error ? true : undefined} className={error ? 'input-error' : undefined} {...rest} />
      {error ? (
        <small className="field-hint field-error" role="alert">
          {error}
        </small>
      ) : (
        hint && <small className="field-hint">{hint}</small>
      )}
    </label>
  );
}

export function CodeFields({ value, onChange, label = '6-digit code', invalid }: { value: string; onChange: (v: string) => void; label?: string; invalid?: boolean }) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');
  const update = (index: number, raw: string) => {
    const entered = raw.replace(/\D/g, '');
    if (entered.length > 1) {
      const next = entered.slice(0, 6);
      onChange(next);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = value.split('');
    next[index] = entered;
    onChange(next.join('').slice(0, 6));
    if (entered && index < 5) refs.current[index + 1]?.focus();
  };
  return (
    <fieldset className="otp-fieldset">
      <legend>{label}</legend>
      <div className="otp-fields">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              refs.current[index] = el;
            }}
            aria-label={`Code digit ${index + 1}`}
            aria-invalid={invalid || undefined}
            className={invalid ? 'input-error' : undefined}
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit.trim()}
            onChange={(e) => update(index, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !value[index] && index > 0) refs.current[index - 1]?.focus();
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
