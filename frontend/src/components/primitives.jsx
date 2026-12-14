import React from "react";
import { preview } from "../config/preview.js";
import { fmt } from "../utils/format.js";
export function Icon({ name, size = 20 }) {
  const paths = {
    back: (
      <>
        <path d="m14 18-6-6 6-6" />
        <path d="M8 12h12" />
      </>
    ),
    market: (
      <>
        <path d="m3 9 2-6h14l2 6" />
        <path d="M4 9v11h16V9M3 9c0 2 3 2 4 0 1 2 4 2 5 0 1 2 4 2 5 0 1 2 4 2 4 0M9 20v-6h6v6" />
      </>
    ),
    orders: (
      <>
        <path d="M5 3h14v18H5z" />
        <path d="M8 7h8M8 11h8M8 15h5" />
      </>
    ),
    account: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    truck: (
      <>
        <path d="M3 6h12v12H3zM15 10h4l3 3v5h-7" />
        <circle cx="7.5" cy="18" r="1.5" />
        <circle cx="18" cy="18" r="1.5" />
      </>
    ),
    alert: (
      <>
        <path d="M12 3 2.8 20h18.4L12 3Z" />
        <path d="M12 9v5M12 17h.01" />
      </>
    ),
    leaf: (
      <>
        <path d="M20 4C9 4 4 9 4 16a4 4 0 0 0 4 4c7 0 12-5 12-16Z" />
        <path d="M4 20c3-5 7-8 12-11" />
      </>
    ),
    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
      </>
    ),
    share: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5" />
        <path d="M5 14v6h14v-6" />
      </>
    ),
    camera: (
      <>
        <path d="M4 7h3l2-3h6l2 3h3v13H4z" />
        <circle cx="12" cy="13" r="4" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] || paths.leaf}
    </svg>
  );
}

export function Brand({ light = false, onClick }) {
  return (
    <button
      className={`brand ${light ? "brand-light" : ""}`}
      onClick={onClick}
      aria-label="HarvestLink home"
    >
      <span className="brand-mark">
        <Icon name="leaf" size={18} />
      </span>
      <span>
        Harvest<span className="brand-accent">Link</span>
      </span>
    </button>
  );
}

export function Button({
  children,
  onClick,
  kind = "primary",
  type = "button",
  disabled = false,
  icon,
  className = "",
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`button button-${kind} ${className}`}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
    </button>
  );
}

export function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

export function TextInput({ label, hint, ...props }) {
  return (
    <Field label={label} hint={hint}>
      <input {...props} />
    </Field>
  );
}

export function PreviewNotice() {
  return preview ? (
    <div className="preview-notice">
      <span className="preview-dot" />
      Design preview · sample records from Figma
    </div>
  ) : null;
}

export function ScreenTitle({ eyebrow, title, text, action, back, go }) {
  return (
    <div className="screen-title">
      {back && (
        <button className="back-link" onClick={() => go(back)}>
          <Icon name="back" size={17} /> Back
        </button>
      )}
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {action && <div className="title-action">{action}</div>}
    </div>
  );
}

export function EmptyState({ icon = "leaf", title, text, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={24} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function AccessWall({ go }) {
  return (
    <div className="content-width narrow-page">
      <EmptyState
        icon="account"
        title="Sign in to continue"
        text="Your HarvestLink account keeps your orders and account information together."
        action={
          <>
            <Button onClick={() => go("welcome")}>Log in</Button>
            <Button kind="outline" onClick={() => go("market")}>
              Keep browsing
            </Button>
          </>
        }
      />
    </div>
  );
}

export function UnavailablePage({ title, go }) {
  return (
    <div className="content-width narrow-page">
      <EmptyState
        title={title}
        text="This screen will use live HarvestLink data when the backend publishes its API contract."
        action={<Button onClick={() => go("market")}>Back to marketplace</Button>}
      />
    </div>
  );
}

export function OrderProgress() {
  return (
    <div className="order-progress">
      <div className="progress-line">
        <i />
        <i />
        <i className="current" />
        <i />
      </div>
      <div className="progress-stages">
        <span>Reserved</span>
        <span>Pooled</span>
        <span className="current">In transit</span>
        <span>Delivered</span>
      </div>
    </div>
  );
}

export function Stat({ value, label, tone }) {
  return (
    <div className={`stat-card ${tone || ""}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
