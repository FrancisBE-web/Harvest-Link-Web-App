import React, { useState } from "react";
import { harvestApi } from "../api.js";
import { SupplierBatchCard } from "../components/batches.jsx";
import { LocationSelect } from "../components/LocationSelect.jsx";
import {
  Button,
  EmptyState,
  Field,
  Icon,
  ScreenTitle,
  Stat,
  TextInput,
} from "../components/primitives.jsx";
import { ProduceImage } from "../components/ProduceImage.jsx";
import { DashboardLayout } from "../components/layouts.jsx";
import { preview } from "../config/preview.js";
import { useDeliveryZones } from "../hooks/useDeliveryZones.js";
import { fmt } from "../utils/format.js";
import { reservations } from "../data.js";
export function SupplierHome({ batches, go, protectedGo }) {
  const active = batches.filter((b) => b.filled > 0);
  const dispatchBatch = active.find((batch) => batch.closes === "Closed") || active[0];
  return (
    <DashboardLayout
      role="Supplier"
      title="Your batches"
      subtitle="Keep track of reservations and delivery."
      active="supplier"
      go={go}
    >
      <div className="dashboard-action-row">
        <p>{dispatchBatch?.supplier || "Your produce workspace"}</p>
        <Button kind="accent" icon="plus" onClick={() => protectedGo("post-produce")}>
          Post produce
        </Button>
      </div>
      {active.length ? (
        <>
          <section className="dispatch-feature">
            <div className="dispatch-head">
              <span className="status-pill">Ready to dispatch</span>
              <strong>
                {dispatchBatch.filled}
                <small>/{dispatchBatch.target}</small>
              </strong>
            </div>
            <h2>
              {dispatchBatch.crop} · {dispatchBatch.zone}
            </h2>
            <p>
              Delivery {dispatchBatch.delivery} · {dispatchBatch.buyers} buyers
            </p>
            <div className="crate-grid">
              {Array.from({ length: dispatchBatch.target }, (_, i) => (
                <i key={i} className={i < dispatchBatch.filled ? "filled" : ""} />
              ))}
            </div>
            <Button kind="accent" onClick={() => go("supplier-batch")}>
              Confirm supply and dispatch
            </Button>
          </section>
          <h2 className="section-heading">Taking reservations</h2>
          <div className="supplier-cards">
            {active.slice(0, 3).map((batch) => (
              <SupplierBatchCard key={batch.id} batch={batch} go={go} />
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          title="No active batches"
          text="Post a produce listing to start a batch."
          action={<Button onClick={() => go("post-produce")}>Post produce</Button>}
        />
      )}
    </DashboardLayout>
  );
}

export function SupplierBatch({ batch, go, setNotice }) {
  return (
    <div className="content-width narrow-page supplier-detail">
      <ScreenTitle
        eyebrow="YOUR BATCH"
        title={`${batch.crop} · ${batch.zone}`}
        text={`Delivery ${batch.delivery} · reservations close in ${batch.closes}`}
        back="supplier"
        go={go}
      />
      <section className="supplier-batch-hero">
        <span className="status-pill">
          Open · {Math.round((batch.filled / batch.target) * 100)}%
        </span>
        <div className="supplier-count">
          <strong>{batch.filled}</strong>
          <span>
            of {batch.target} crates · {batch.target - batch.filled} to ship
          </span>
        </div>
        <div className="crate-grid">
          {Array.from({ length: batch.target }, (_, i) => (
            <i key={i} className={i < batch.filled ? "filled" : ""} />
          ))}
        </div>
      </section>
      <div className="expiry-note">
        <Icon name="clock" />
        Harvested Mon 8 Dec. About 4 days of shelf life left at delivery. Plan to pick on
        Wed.
      </div>
      <section className="info-card">
        <div className="section-heading-row">
          <h2>Buyers ({reservations.length})</h2>
          <span>Coordinator handles contact</span>
        </div>
        {reservations.slice(0, 4).map((item) => (
          <div className="info-row buyer-row" key={item.buyer}>
            <span>
              <strong>{item.buyer}</strong>
              <small>Reserved Mon 8 Dec</small>
            </span>
            <b>{item.crates} crates</b>
          </div>
        ))}
      </section>
      <Button
        disabled={batch.filled < Math.ceil(batch.target * 0.8)}
        onClick={() =>
          setNotice(
            "Supply confirmation is unavailable until the backend publishes its supplier workflow.",
          )
        }
      >
        Confirm supply
      </Button>
      <small className="privacy-note">
        Unlocks at {Math.ceil(batch.target * 0.8)} crates (80%). You confirm, then the
        coordinator books the van.
      </small>
    </div>
  );
}

export function PostProduce({ go, setNotice, previewOnly = false }) {
  const [crop, setCrop] = useState("Tomatoes");
  const { zones, selectedZoneId, setSelectedZoneId } = useDeliveryZones();
  const [zone, setZone] = useState(selectedZoneId ?? zones[0]?.id ?? "");
  const [form, setForm] = useState({
    variety: preview ? "Roma" : "",
    quantity: preview ? "40" : "",
    price: preview ? "28500" : "",
    harvest: preview ? "2026-12-15" : "",
    delivery: preview ? "2026-12-17" : "",
  });
  const [error, setError] = useState("");
  const set = (key, value) => setForm((v) => ({ ...v, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (Number(form.quantity) < 1 || Number(form.price) < 1)
      return setError("Enter a quantity and price greater than zero.");
    if (previewOnly) {
      setNotice("Development preview only. The produce listing was not submitted.");
      return;
    }
    try {
      await harvestApi.createListing();
    } catch (err) {
      setNotice(err.message);
    }
  };
  return (
    <div className="content-width narrow-page">
      <ScreenTitle
        eyebrow="SUPPLIER WORKSPACE"
        title="Post produce"
        text="Open a shared batch when your load is ready."
        back="supplier"
        go={go}
      />
      <form className="stack-form" onSubmit={submit}>
        <section className="info-card">
          <Field label="Crop">
            <div className="crop-picker">
              {["Tomatoes", "Peppers"].map((v) => (
                <button
                  type="button"
                  className={crop === v ? "selected" : ""}
                  key={v}
                  onClick={() => setCrop(v)}
                >
                  <ProduceImage
                    kind={v === "Tomatoes" ? "roma-tomatoes" : "tatashe-peppers"}
                  />
                  {v}
                </button>
              ))}
            </div>
          </Field>
          <TextInput
            label="Variety"
            value={form.variety}
            onChange={(e) => set("variety", e.target.value)}
            required
          />
        </section>
        <section className="info-card">
          <h2>Load and price</h2>
          <div className="form-grid">
            <TextInput
              label="Full load (crates)"
              type="number"
              min="1"
              value={form.quantity}
              onChange={(e) => set("quantity", e.target.value)}
              required
            />
            <TextInput
              label="Price per crate (₦)"
              type="number"
              min="1"
              value={form.price}
              onChange={(e) => set("price", e.target.value)}
              required
            />
          </div>
        </section>
        <section className="info-card">
          <h2>When and where</h2>
          <div className="form-grid">
            <TextInput
              label="Harvest"
              type="date"
              value={form.harvest}
              onChange={(e) => set("harvest", e.target.value)}
            />
            <TextInput
              label="Delivery"
              type="date"
              value={form.delivery}
              onChange={(e) => set("delivery", e.target.value)}
            />
          </div>
          <LocationSelect
            label="Delivery location"
            value={zone}
            onChange={(zoneId) => {
              setZone(zoneId);
              setSelectedZoneId(zoneId);
            }}
            zones={zones}
          />
        </section>
        <section className="batch-preview">
          <strong>
            Opens a {form.quantity}-crate{" "}
            {zones.find((item) => item.id === zone)?.name || ""} batch
          </strong>
          <div className="crate-grid">
            {Array.from({ length: 40 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        </section>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit">Publish and open batch</Button>
      </form>
    </div>
  );
}
