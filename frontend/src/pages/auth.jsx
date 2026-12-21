import React, { useEffect, useState } from "react";
import { authApi, toInternationalPhoneNumber } from "../api.js";
import { AuthStory } from "../components/AuthStory.jsx";
import { LocationSelect } from "../components/LocationSelect.jsx";
import { Button, Field, Icon, TextInput } from "../components/primitives.jsx";
import { useDeliveryZones } from "../hooks/useDeliveryZones.js";

export function Welcome({
  go,
  notice,
  clearNotice,
  onLoginSuccess,
  loginError = false,
}) {
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("+234");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    notice ||
      (loginError
        ? "That phone number and password don’t match. You have 2 tries left, then log in pauses for 15 minutes."
        : ""),
  );
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!/^\+?[\d\s()-]{7,18}$/.test(phone.trim())) {
      setError("Enter a valid phone number.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      const session = await authApi.login({
        phoneNumber: toInternationalPhoneNumber(phoneCode, phone),
        password,
      });
      onLoginSuccess?.(session);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`auth-layout ${loginError ? "auth-invalid-login" : ""}`}>
      <AuthStory go={go} />
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          {loginError && (
            <div className="mobile-auth-wordmark">
              Harvest<span>Link</span>
            </div>
          )}
          <div className="form-heading">
            <h2>Log in</h2>
          </div>
          {loginError && (
            <div className="login-error-banner" role="alert">
              <Icon name="alert" size={16} />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={submit} className="stack-form">
            <PhoneField
              label="Phone number"
              value={phone}
              onChange={setPhone}
              countryCode={phoneCode}
              onCountryCodeChange={setPhoneCode}
            />
            <TextInput
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={loginError ? "true" : undefined}
              className={loginError ? "input-error" : undefined}
            />
            {loginError && (
              <small className="field-hint login-password-help">
                Check the password, or reset it below.
              </small>
            )}
            <button
              className="text-link align-right"
              type="button"
              onClick={() => go("forgot-password")}
            >
              Forgot password?
            </button>
            {error && !loginError && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Logging in…" : "Log in"}
            </Button>
          </form>
          <p className="auth-switch">
            New to HarvestLink?{" "}
            <button className="text-link" onClick={() => go("create-account")}>
              Create an account
            </button>
          </p>
          {!loginError && (
            <div className="auth-split">
              <span />
              or
              <span />
            </div>
          )}
          {!loginError && (
            <button
              className="text-link guest-link"
              type="button"
              onClick={() => {
                clearNotice?.();
                go("market");
              }}
            >
              Continue as guest
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export function PhoneField({
  label = "Phone number",
  value,
  onChange,
  countryCode = "+234",
  onCountryCodeChange,
  hint,
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="phone-field">
        <input
          className="phone-code-input"
          aria-label="Country calling code"
          type="tel"
          inputMode="tel"
          maxLength={6}
          placeholder="+234"
          value={countryCode}
          onChange={(event) => onCountryCodeChange?.(event.target.value)}
        />
        <input
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="803 123 4567"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          aria-label={label}
        />
      </div>
    </Field>
  );
}

export function CreateAccount({ go, onRegistered }) {
  const [role, setRole] = useState("BUYER");
  const [phoneCode, setPhoneCode] = useState("+234");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { zones, selectedZoneId, setSelectedZoneId } = useDeliveryZones();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    business: "",
    zone: selectedZoneId ?? zones[0]?.id ?? "",
    password: "",
  });
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!form.zone && (selectedZoneId || zones[0]?.id)) {
      setForm((current) => ({
        ...current,
        zone: current.zone || selectedZoneId || zones[0].id,
      }));
    }
  }, [form.zone, selectedZoneId, zones]);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (
      !form.fullName.trim() ||
      !form.business.trim() ||
      !/^\+?[\d\s()-]{7,18}$/.test(form.phone.trim()) ||
      form.password.length < 8
    ) {
      setError(
        "Add your full name, business or farm name, a valid phone number, and a password with at least 8 characters.",
      );
      return;
    }

    setBusy(true);
    try {
      const phoneNumber = toInternationalPhoneNumber(phoneCode, form.phone);
      await authApi.register({
        fullName: form.fullName.trim(),
        businessName: form.business.trim(),
        phoneNumber,
        zoneId: form.zone || undefined,
        password: form.password,
        role,
      });
      onRegistered?.(phoneNumber);
      go("verify-phone");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-layout account-create-layout">
      <AuthStory go={go} />
      <section className="account-create">
        <div className="account-create-card">
          <button
            className="icon-button account-back"
            type="button"
            onClick={() => go("welcome")}
            aria-label="Back to log in"
          >
            <Icon name="back" size={18} />
          </button>
          <div className="auth-progress">
            <div>
              <i className="complete" />
              <i />
            </div>
            <small>Create account · step 1 of 2</small>
          </div>
          <h1>Create your account</h1>
          <p className="muted">
            Choose how you will use HarvestLink. You can’t change this later without
            contacting us.
          </p>
          <form onSubmit={submit} className="stack-form">
            <span className="field-label role-choice-label">I am a</span>
            <div className="role-choice" role="group" aria-label="Account type">
              {[
                ["BUYER", "Buyer", "Restaurant, caterer, vendor or retailer"],
                ["SUPPLIER", "Supplier", "Farmer, farmer group or aggregator"],
              ].map(([value, label, sub]) => (
                <button
                  type="button"
                  key={value}
                  className={role === value ? "selected" : ""}
                  onClick={() => setRole(value)}
                >
                  <span>{label}</span>
                  <small>{sub}</small>
                </button>
              ))}
            </div>
            <TextInput
              label="Full name"
              autoComplete="name"
              value={form.fullName}
              onChange={(event) => update("fullName", event.target.value)}
              placeholder="Enter your full name"
              required
            />
            <TextInput
              label="Business name"
              autoComplete="organization"
              value={form.business}
              onChange={(event) => update("business", event.target.value)}
              placeholder="e.g. Your business or farm name"
              required
            />
            <PhoneField
              value={form.phone}
              onChange={(value) => update("phone", value)}
              countryCode={phoneCode}
              onCountryCodeChange={setPhoneCode}
              hint="We send a 6-digit code to confirm this number."
            />
            <div className="form-grid">
              <LocationSelect
                label="Zone"
                value={form.zone}
                onChange={(value) => {
                  update("zone", value);
                  setSelectedZoneId(value);
                }}
                zones={zones}
              />
              <TextInput
                label="Password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                placeholder="8+ characters"
                minLength={8}
                required
              />
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create account"}
            </Button>
          </form>
          <p className="auth-flow-footer">
            Already registered?{" "}
            <button className="text-link" type="button" onClick={() => go("welcome")}>
              Log in
            </button>
          </p>
          <p className="privacy-note">
            We only keep your name, phone and zone, under the Nigeria Data Protection Act
            2023.
          </p>
        </div>
      </section>
    </div>
  );
}
