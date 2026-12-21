import React, { useState } from "react";
import { authApi, toInternationalPhoneNumber } from "../api.js";
import { Brand, Button, Icon, TextInput } from "../components/primitives.jsx";
import { AuthStory } from "../components/AuthStory.jsx";
import { PhoneField } from "./auth.jsx";

function AuthFlowFrame({ go, children, className = "" }) {
  return (
    <div className={`auth-layout auth-flow-layout ${className}`}>
      <AuthStory go={go} />
      <section className="auth-form-panel">
        <div className="auth-form-wrap auth-flow-content">{children}</div>
      </section>
    </div>
  );
}

function BackButton({ go, to = "welcome" }) {
  return (
    <button
      className="icon-button auth-back"
      type="button"
      onClick={() => go(to)}
      aria-label="Go back"
    >
      <Icon name="back" size={18} />
    </button>
  );
}

function Progress({ step, total = 3, label = "Reset password" }) {
  return (
    <div className="auth-progress" aria-label={`${label}, step ${step} of ${total}`}>
      <div>
        {Array.from({ length: total }, (_, index) => (
          <i key={index} className={index < step ? "complete" : ""} />
        ))}
      </div>
      <small>
        {label} · step {step} of {total}
      </small>
    </div>
  );
}

function CodeFields({ value, onChange, label = "6-digit code" }) {
  const refs = React.useRef([]);
  const digits = value.padEnd(6, " ").slice(0, 6).split("");
  const update = (index, raw) => {
    const entered = raw.replace(/\D/g, "");
    if (entered.length > 1) {
      const next = entered.slice(0, 6);
      onChange(next);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = value.split("");
    next[index] = entered;
    onChange(next.join("").slice(0, 6));
    if (entered && index < 5) refs.current[index + 1]?.focus();
  };

  return (
    <fieldset className="otp-fieldset">
      <legend>{label}</legend>
      <div className="otp-fields">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            aria-label={`Code digit ${index + 1}`}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            value={digit.trim()}
            onChange={(event) => update(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !value[index] && index > 0)
                refs.current[index - 1]?.focus();
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function ErrorMessage({ children }) {
  return children ? (
    <p className="form-error" role="alert">
      {children}
    </p>
  ) : null;
}

export function ForgotPassword({ go, onCodeRequested }) {
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("+234");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
        const phoneNumber = toInternationalPhoneNumber(phoneCode, phone);
      await authApi.requestPasswordReset({ phoneNumber });
      onCodeRequested?.(phoneNumber);
      go("password-reset");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthFlowFrame className="auth-forgot">
      <BackButton go={go} />
      <Progress step={1} />
      <div className="auth-step-heading">
        <h1>Reset your password</h1>
        <p>Enter your phone number and we will text you a 6-digit code.</p>
      </div>
      <form className="stack-form" onSubmit={submit}>
        <PhoneField
          value={phone}
          onChange={setPhone}
          countryCode={phoneCode}
          onCountryCodeChange={setPhoneCode}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send code"}
        </Button>
      </form>
      <p className="auth-flow-footer">
        Remembered it?{" "}
        <button className="text-link" onClick={() => go("welcome")}>
          Log in
        </button>
      </p>
    </AuthFlowFrame>
  );
}

export function VerifyPhone({ go, phoneNumber, onVerified }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!phoneNumber) {
        setError("Return to registration and create your account first.");
        return;
      }
      await authApi.requestVerification({ phoneNumber, code });
      onVerified?.();
      go("welcome");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthFlowFrame className="auth-verify">
      <BackButton go={go} to="create-account" />
      <Progress step={2} total={2} label="Create account" />
      <div className="auth-step-heading">
        <h1>Confirm your phone</h1>
        <p>Enter the 6-digit code we sent to your phone. It expires in 10 minutes.</p>
      </div>
      <form className="stack-form" onSubmit={submit}>
        <CodeFields value={code} onChange={setCode} />
        <p className="auth-code-timer">Send a new code in 0:45</p>
        <button
          className="text-link auth-change-phone"
          type="button"
          onClick={() => go("create-account")}
        >
          Wrong number? Change it
        </button>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" disabled={busy || code.length !== 6}>
          {busy ? "Checking…" : "Confirm phone"}
        </Button>
      </form>
    </AuthFlowFrame>
  );
}

export function PasswordReset({ go, phoneNumber }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (code.length !== 6) return setError("Enter the 6-digit code.");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirmation) return setError("Passwords do not match.");
    setBusy(true);
    try {
      if (!phoneNumber) {
        setError("Return to password recovery and enter your phone number first.");
        return;
      }
      const { resetToken } = await authApi.verifyPasswordReset({ phoneNumber, code });
      await authApi.resetPassword({ phoneNumber, resetToken, password });
      go("password-changed");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthFlowFrame className="auth-reset">
      <BackButton go={go} to="forgot-password" />
      <Progress step={2} />
      <div className="auth-step-heading">
        <h1>Set a new password</h1>
        <p>Enter the code sent to your phone, then choose a new password.</p>
      </div>
      <form className="stack-form" onSubmit={submit}>
        <CodeFields value={code} onChange={setCode} />
        <TextInput
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <small className="field-hint">
          At least 8 characters. Don’t use your phone number.
        </small>
        <TextInput
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          required
        />
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthFlowFrame>
  );
}

export function PasswordChanged({ go }) {
  return (
    <AuthFlowFrame className="auth-changed">
      <div className="auth-success-brand">
        Harvest<span>Link</span>
      </div>
      <Progress step={3} />
      <span className="auth-success-mark">
        <Icon name="check" size={26} />
      </span>
      <div className="auth-step-heading">
        <h1>Password changed</h1>
        <p>
          You can log in with your new password. For your safety we logged you out on your
          other devices.
        </p>
      </div>
      <Button onClick={() => go("welcome")}>Log in</Button>
    </AuthFlowFrame>
  );
}

export function CoordinatorInvite({ go, token }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!token) {
    return (
      <AuthFlowFrame className="auth-invite">
        <Brand />
        <div className="auth-step-heading">
          <h1>Invite link required</h1>
          <p>Coordinator accounts are created by a HarvestLink administrator.</p>
        </div>
        <Button onClick={() => go("welcome")}>Back to log in</Button>
      </AuthFlowFrame>
    );
  }
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirmation) return setError("Passwords do not match.");
    setBusy(true);
    try {
      await authApi.acceptCoordinatorInvite({
        token,
        fullName: name,
        password,
      });
      go("welcome");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthFlowFrame className="auth-invite">
      <div className="auth-success-brand">
        Harvest<span>Link</span>
      </div>
      <div className="auth-step-heading">
        <h1>Join as pilot coordinator</h1>
        <p>Your HarvestLink administrator invited you to coordinate batches.</p>
      </div>
      <form className="stack-form" onSubmit={submit}>
        <TextInput
          label="Your name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Ada Okafor"
          required
        />
        <TextInput
          label="Create password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <small className="field-hint">At least 8 characters.</small>
        <TextInput
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          required
        />
        <p className="auth-invite-note">
          This private invite works once and expires as set by your administrator.
          Coordinator accounts can only be created by invite.
        </p>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" disabled={busy}>
          {busy ? "Accepting…" : "Accept invite"}
        </Button>
      </form>
      <p className="auth-flow-footer">
        Not you?{" "}
        <button className="text-link" onClick={() => go("welcome")}>
          Ignore this message
        </button>{" "}
        and nothing changes.
      </p>
    </AuthFlowFrame>
  );
}
