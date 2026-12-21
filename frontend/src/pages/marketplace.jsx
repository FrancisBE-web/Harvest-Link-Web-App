import React, { useMemo, useState } from "react";
import { harvestApi } from "../api.js";
import { BatchCard } from "../components/batches.jsx";
import { LocationSelect } from "../components/LocationSelect.jsx";
import { Button, EmptyState, Icon } from "../components/primitives.jsx";
import { ProduceImage } from "../components/ProduceImage.jsx";
import { useDeliveryZones } from "../hooks/useDeliveryZones.js";
import { fmt } from "../utils/format.js";
export function Marketplace({
  batches,
  go,
  openBatch,
  protectedGo,
  loading = false,
  error = "",
}) {
  const [crop, setCrop] = useState("All crops");
  const [selectedBatch, setSelectedBatch] = useState(batches[0] ?? null);
  const { zones, selectedZoneId, setSelectedZoneId } = useDeliveryZones();
  const [period, setPeriod] = useState("all");
  const zone = selectedZoneId ?? zones[0]?.id ?? "";
  const openBatches = batches.filter((batch) => batch.closes !== "Closed");
  const dayFilters = [
    { label: "All days", value: "all" },
    ...[
      ...new Map(
        openBatches.map((batch) => [
          String(batch.days),
          {
            label: batch.delivery.split(" ").slice(0, 2).join(" "),
            value: String(batch.days),
          },
        ]),
      ).values(),
    ].sort((left, right) => Number(left.value) - Number(right.value)),
  ];
  const filtered = useMemo(
    () =>
      openBatches.filter(
        (batch) =>
          (crop === "All crops" ||
            batch.crop.toLowerCase().includes(crop.toLowerCase().replace(/s$/, ""))) &&
          (period === "all" || batch.days === Number(period)) &&
          (!zone || batch.zoneId === zone),
      ),
    [openBatches, crop, period, zone],
  );
  const visibleSelectedBatch = filtered.some((batch) => batch.id === selectedBatch?.id)
    ? selectedBatch
    : (filtered[0] ?? null);
  return (
    <div className="content-width market-page">
      <div className="market-place-header">
        <LocationSelect
          label="Delivering to"
          value={zone}
          onChange={setSelectedZoneId}
          zones={zones}
          includeAll
          allLabel="Choose a location"
          className="market-location-select"
        />
        <button
          className="market-calendar-button"
          aria-label="Show all delivery dates"
          onClick={() => setPeriod("all")}
        >
          <Icon name="calendar" size={18} />
        </button>
      </div>
      <div className="market-filters">
        <div className="filter-row day-filter-row" aria-label="Delivery day">
          {dayFilters.map(({ label, value }) => (
            <button
              key={value}
              onClick={() => setPeriod(value)}
              className={`filter-pill ${period === value ? "selected" : ""}`}
            >
              <span>
                {value === "all" ? (
                  <>
                    All
                    <br />
                    days
                  </>
                ) : (
                  label
                )}
              </span>
              <small>
                {value === "all"
                  ? openBatches.filter((batch) => !zone || batch.zoneId === zone).length
                  : openBatches.filter(
                      (batch) =>
                        batch.days === Number(value) && (!zone || batch.zoneId === zone),
                    ).length}{" "}
                {value === "all" ? "batches" : "batch"}
              </small>
            </button>
          ))}
        </div>
        <div className="filter-row">
          {[
            ["All crops", "All"],
            ["Tomatoes", "Tomatoes"],
            ["Peppers", "Peppers"],
          ].map(([value, desktopLabel]) => (
            <button
              key={value}
              onClick={() => setCrop(value)}
              className={`filter-pill ${crop === value ? "selected" : ""}`}
            >
              <span className="mobile-crop-label">{value}</span>
              <span className="desktop-crop-label">{desktopLabel}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="market-toolbar">
        <div>
          <h1>
            Open batches in{" "}
            {zones.find((item) => item.id === zone)?.name || "your location"}
          </h1>
        </div>
      </div>
      {loading ? (
        <EmptyState icon="leaf" title="Loading available batches" text="Checking current produce availability for this location." />
      ) : error ? (
        <EmptyState icon="leaf" title="Marketplace could not load" text={error} />
      ) : !batches.length ? (
        <EmptyState
          icon="leaf"
          title="No open batches in this location"
          text="Check another delivery location or come back when suppliers post produce."
        />
      ) : (
        <div className="market-results-layout">
          <div className="batch-grid">
            {filtered.map((batch) => (
              <BatchCard
                key={batch.id}
                batch={batch}
                onClick={() => {
                  if (window.matchMedia("(min-width: 960px)").matches) {
                    setSelectedBatch(batch);
                    return;
                  }
                  openBatch(batch);
                }}
                protectedGo={protectedGo}
                selected={visibleSelectedBatch?.id === batch.id}
              />
            ))}
          </div>
          <DesktopBatchPanel batch={visibleSelectedBatch} protectedGo={protectedGo} />
        </div>
      )}
      <div className="location-note">
        <Icon name="pin" size={17} />
        <span>Connecting buyers and suppliers across locations.</span>
      </div>
    </div>
  );
}

function DesktopBatchPanel({ batch, protectedGo }) {
  const [quantity, setQuantity] = useState(4);
  if (!batch) return null;
  const confirmed = batch.filled + quantity;
  const minimum = Math.ceil(batch.target * 0.8);
  const toConfirm = Math.max(minimum - confirmed, 0);
  return (
    <aside className="desktop-batch-panel">
      <div className="desktop-batch-heading">
        <div>
          <h2>
            {batch.crop} ({batch.variety})
          </h2>
          <p>
            {batch.supplier} · delivery {batch.delivery}
          </p>
        </div>
        <strong>
          {fmt(batch.price)}
          <small> / {batch.unit}</small>
        </strong>
      </div>
      <div
        className="crate-grid"
        aria-label={`${confirmed} of ${batch.target} with yours`}
      >
        {Array.from({ length: batch.target }, (_, index) => (
          <i
            key={index}
            className={index < batch.filled ? "filled" : index < confirmed ? "yours" : ""}
          />
        ))}
      </div>
      <div className="desktop-batch-caption">
        <span>
          {confirmed} of {batch.target} with yours
        </span>
        <strong>{toConfirm} more to confirm</strong>
      </div>
      <div className="desktop-quantity">
        <div className="stepper">
          <button
            aria-label="Decrease quantity"
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
          >
            −
          </button>
          <strong>{quantity}</strong>
          <button
            aria-label="Increase quantity"
            onClick={() =>
              setQuantity(
                Math.min(Math.max(1, batch.target - batch.filled), quantity + 1),
              )
            }
          >
            +
          </button>
        </div>
        <span className="desktop-quantity-summary">
          {batch.unit}s · {fmt(batch.price * quantity)} on delivery
        </span>
      </div>
      <Button onClick={() => protectedGo(`reserve/${batch.id}`)}>
        Reserve {quantity} {batch.unit}s
      </Button>
      <small className="desktop-no-charge">
        No payment now. If the batch is under 80% when reservations close, you are
        released at no cost. Delivered quantity can differ by up to 10%.
      </small>
    </aside>
  );
}

export function BatchDetails({ batch, go, protectedGo, setNotice }) {
  if (!batch)
    return (
      <div className="content-width">
        <EmptyState
          title="Batch not found"
          text="Return to the marketplace to choose another batch."
          action={<Button onClick={() => go("market")}>Back to market</Button>}
        />
      </div>
    );
  return (
    <div className="content-width detail-layout">
      <div className="detail-main">
        <section className="batch-detail-hero">
          <div className="detail-hero-actions">
            <button className="back-link" onClick={() => go("market")}>
              <Icon name="back" size={17} /> Marketplace
            </button>
            <button
              className="icon-button"
              aria-label="Share batch"
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({
                      title: `${batch.crop} (${batch.variety})`,
                      url: window.location.href,
                    });
                  } else {
                    await navigator.clipboard.writeText(window.location.href);
                    setNotice("Batch link copied.");
                  }
                } catch (error) {
                  if (error.name !== "AbortError")
                    setNotice("This device could not share the batch link.");
                }
              }}
            >
              <Icon name="share" size={18} />
            </button>
          </div>
          <div className="detail-image">
            <ProduceImage kind={batch.image} />
          </div>
          <div className="detail-heading">
            <span className="eyebrow">{batch.supplier}</span>
            <h1>
              {batch.crop} <span>({batch.variety})</span>
            </h1>
            <p>
              <Icon name="pin" size={16} />
              {batch.zone} · delivery {batch.delivery}
            </p>
          </div>
          <div className="detail-total">
            <strong>{batch.filled}</strong>
            <span>
              of {batch.target} {batch.unit}s
            </span>
            <b>
              {fmt(batch.price)}
              <small> / {batch.unit}</small>
            </b>
          </div>
          <div
            className="crate-grid"
            aria-label={`${batch.filled} of ${batch.target} units reserved`}
          >
            {Array.from({ length: batch.target }, (_, i) => (
              <i key={i} className={i < batch.filled ? "filled" : ""} />
            ))}
          </div>
          <div className="progress-caption">
            <span>{batch.target - batch.filled} more to ship</span>
            <span>{Math.round((batch.filled / batch.target) * 100)}% filled</span>
          </div>
        </section>
        <section className="info-card batch-delivery-notes">
          <h2>Delivery details</h2>
          <div className="delivery-detail-row">
            <span>Drop point</span>
            <strong>{batch.zone}</strong>
          </div>
          <div className="delivery-detail-row">
            <span>Delivery</span>
            <strong>{batch.delivery}</strong>
          </div>
          <p>
            Reserve a quantity. The batch only ships when it reaches its target; if it
            doesn’t fill, there is no charge.
          </p>
          <div className="benefit-list">
            <span>
              <Icon name="check" />
              No ship, no charge
            </span>
            <span>
              <Icon name="check" />
              Pay on delivery
            </span>
          </div>
        </section>
      </div>
      <aside className="detail-aside">
        <div className="reserve-card">
          <div className="reserve-summary">
            <span>Price per {batch.unit}</span>
            <strong>{fmt(batch.price)}</strong>
          </div>
          <p>
            <Icon name="clock" size={16} />
            {batch.closes === "Closed"
              ? "This batch is closed"
              : `Reservations close in ${batch.closes}`}
          </p>
          <Button onClick={() => protectedGo(`reserve/${batch.id}`)}>
            Reserve {batch.unit}s
          </Button>
          <small>No payment now. Pay on delivery.</small>
        </div>
      </aside>
    </div>
  );
}

export function Reserve({ batch, go, setNotice, previewOnly = false }) {
  const available = Math.max(0, batch.target - batch.filled);
  const [qty, setQty] = useState(Math.min(2, available) || 1);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (previewOnly) {
      setNotice("Development preview only. No reservation was submitted.");
      return;
    }
    setBusy(true);
    try {
      await harvestApi.reserve({ batchId: batch.id, quantity: qty });
      setNotice("Reservation placed successfully.");
      go("orders");
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="reserve-modal-backdrop">
      <button
        className="reserve-backdrop-close"
        aria-label="Close reservation"
        onClick={() => go(`batch/${batch.id}`)}
      />
      <section
        className="reserve-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reserve-title"
      >
        <div className="reserve-sheet-handle" />
        <button
          className="icon-button reserve-close"
          aria-label="Close reservation"
          onClick={() => go(`batch/${batch.id}`)}
        >
          <Icon name="close" size={18} />
        </button>
        <div className="reserve-product">
          <ProduceImage kind={batch.image} />
          <div>
            <strong>
              {batch.crop} · {batch.zone}
            </strong>
            <span>{batch.supplier}</span>
          </div>
          <b>
            {fmt(batch.price)}
            <small>/{batch.unit}</small>
          </b>
        </div>
        <div className="reserve-sheet-heading">
          <div>
            <h1 id="reserve-title">How many {batch.unit}s?</h1>
            <p>
              {available} {batch.unit}s available in this batch
            </p>
          </div>
          <div className="stepper">
            <button
              aria-label="Decrease quantity"
              onClick={() => setQty(Math.max(1, qty - 1))}
            >
              −
            </button>
            <strong aria-live="polite">{qty}</strong>
            <button
              aria-label="Increase quantity"
              onClick={() => setQty(Math.min(available, qty + 1))}
            >
              +
            </button>
          </div>
        </div>
        <div className="reserve-presets" aria-label="Choose quantity">
          {[1, 2, 4, 8].map((amount) => (
            <button
              key={amount}
              className={qty === amount ? "selected" : ""}
              disabled={amount > available}
              onClick={() => setQty(amount)}
            >
              {amount}
            </button>
          ))}
        </div>
        <div
          className="reserve-crates"
          aria-label={`${batch.filled} already reserved and ${qty} selected for you`}
        >
          {Array.from({ length: batch.target }, (_, index) => (
            <i
              key={index}
              className={
                index < batch.filled
                  ? "reserved"
                  : index < batch.filled + qty
                    ? "yours"
                    : ""
              }
            />
          ))}
        </div>
        <div className="reserve-legend">
          <span>
            <i className="reserved" /> Reserved
          </span>
          <span>
            <i className="yours" /> Your crates
          </span>
          <span>
            <i /> Available
          </span>
        </div>
        <div className="reserve-price-row">
          <span>
            {qty} × {fmt(batch.price)} / {batch.unit}
          </span>
          <strong>{fmt(qty * batch.price)}</strong>
        </div>
        <div className="reserve-submit-area">
          <Button onClick={submit} disabled={busy || !available || qty > available}>
            {busy ? "Placing reservation…" : `Reserve ${qty} ${batch.unit}`}
            {qty === 1 ? "" : "s"}
          </Button>
          <small>No ship, no charge. Pay on delivery.</small>
        </div>
      </section>
    </div>
  );
}
