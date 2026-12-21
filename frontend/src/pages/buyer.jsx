import React, { useEffect, useState } from "react";
import { harvestApi } from "../api.js";
import {
  Button,
  EmptyState,
  Field,
  Icon,
  OrderProgress,
  ScreenTitle,
  TextInput,
} from "../components/primitives.jsx";
import { ProduceImage } from "../components/ProduceImage.jsx";
import { useDeliveryZones } from "../hooks/useDeliveryZones.js";
import { fmt } from "../utils/format.js";
import { preview } from "../config/preview.js";
import { designOrderPreview } from "../data.js";
export function Orders({ go, setNotice, previewOnly = false }) {
  if (!preview) return <LiveOrders setNotice={setNotice} />;
  const confirmReceipt = async () => {
    if (previewOnly) {
      setNotice("Development preview only. Receipt confirmation was not submitted.");
      return;
    }
    try {
      await harvestApi.confirmReceipt({});
    } catch (error) {
      setNotice(error.message);
    }
  };
  const { active, earlier } = designOrderPreview;
  return (
    <div className="content-width">
      <ScreenTitle
        eyebrow="YOUR HARVESTLINK ACTIVITY"
        title="My orders"
        text="Follow each batch from reservation to delivery."
      />
      <div className="orders-layout">
        <section className="order-card active-order">
          <div className="order-status-top">
            <div>
              <span className="status-label">
                <i /> On the way
              </span>
              <h2>
                {active.quantity} crates of {active.crop} · {active.zone}
              </h2>
              <p>{active.deliveryLabel}</p>
            </div>
            <span className="order-truck">
              <Icon name="truck" size={22} />
            </span>
          </div>
          <OrderProgress />
          <div className="timeline-list">
            {active.timeline.map((event) => (
              <div key={event.time + event.label}>
                <span>{event.time}</span>
                <p>{event.label}</p>
              </div>
            ))}
          </div>
          <div className="order-actions">
            <Button
              kind="outline"
              onClick={() =>
                setNotice(
                  "Coordinator contact details are not available until the backend provides order contact data.",
                )
              }
            >
              Contact coordinator
            </Button>
            <Button kind="soft" onClick={confirmReceipt}>
              Confirm receipt
            </Button>
          </div>
          <p className="privacy-note">
            After delivery you have 24 hours to confirm or report a problem with a photo.
          </p>
        </section>
        <section>
          <h2 className="section-heading">Earlier</h2>
          <div className="earlier-list">
            {earlier.map((order) => (
              <button key={order.title} onClick={() => go(order.destination)}>
                <span>
                  <strong>{order.title}</strong>
                  <small>{order.detail}</small>
                </span>
                <span className={"badge " + order.statusTone}>{order.status}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function LiveOrders({ setNotice }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmingId, setConfirmingId] = useState("");

  const loadOrders = async () => {
    setError("");
    try {
      const result = await harvestApi.listOrders();
      setOrders(result.orders);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const confirmReceipt = async (orderId) => {
    setConfirmingId(orderId);
    try {
      await harvestApi.confirmReceipt(orderId);
      setNotice("Delivery confirmed.");
      await loadOrders();
    } catch (requestError) {
      setNotice(requestError.message);
    } finally {
      setConfirmingId("");
    }
  };

  return (
    <div className="content-width">
      <ScreenTitle
        eyebrow="YOUR HARVESTLINK ACTIVITY"
        title="My orders"
        text="Follow each batch from reservation to delivery."
      />
      {loading ? (
        <EmptyState title="Loading your orders" text="Getting the latest order updates." />
      ) : error ? (
        <EmptyState title="Orders could not load" text={error} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          text="Your reservations will appear here after you join a batch."
        />
      ) : (
        <div className="orders-layout">
          <section className="order-card active-order">
            {orders.map((order) => {
              const batch = order.batch || {};
              const listing = batch.listing || {};
              const zone = batch.zone?.name || "Delivery location";
              const crop = listing.produceName || "Produce";
              const unit = listing.unit?.toLowerCase() || "unit";
              return (
                <article className="live-order-row" key={order.id}>
                  <div className="order-status-top">
                    <div>
                      <span className="status-label">
                        <i /> {String(order.status || "RESERVED").replaceAll("_", " ")}
                      </span>
                      <h2>
                        {order.quantity} {unit}{order.quantity === 1 ? "" : "s"} of {crop} · {zone}
                      </h2>
                      <p>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "Order date unavailable"}</p>
                    </div>
                  </div>
                  {order.status === "IN_TRANSIT" && (
                    <div className="order-actions">
                      <Button
                        kind="soft"
                        disabled={confirmingId === order.id}
                        onClick={() => confirmReceipt(order.id)}
                      >
                        {confirmingId === order.id ? "Confirming…" : "Confirm receipt"}
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}

export function ReportIssue({ go, setNotice }) {
  const [issue, setIssue] = useState("Bruised or spoiled");
  const [qty, setQty] = useState(2);
  const [photo, setPhoto] = useState(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!photo) return setError("Add a clear photo of the affected crates.");
    setNotice(
      "Issue reporting is unavailable until the backend publishes its issue and photo upload APIs.",
    );
  };
  return (
    <div className="content-width narrow-page">
      <ScreenTitle
        eyebrow="DELIVERY SUPPORT"
        title="Report a problem"
        text="6 crates of tomatoes, delivered Thu 4 Dec. You have 21 hours left to report."
        back="orders"
        go={go}
      />
      <form className="stack-form" onSubmit={submit}>
        <fieldset className="choice-field">
          <legend>What went wrong?</legend>
          <div className="choice-pills">
            {["Bruised or spoiled", "Fewer crates", "Wrong crop", "Something else"].map(
              (item) => (
                <button
                  type="button"
                  key={item}
                  className={issue === item ? "selected" : ""}
                  onClick={() => setIssue(item)}
                >
                  {item}
                </button>
              ),
            )}
          </div>
        </fieldset>
        <div className="quantity-row">
          <strong>Crates affected</strong>
          <div className="stepper">
            <button type="button" onClick={() => setQty(Math.max(1, qty - 1))}>
              −
            </button>
            <strong>{qty}</strong>
            <button type="button" onClick={() => setQty(Math.min(6, qty + 1))}>
              +
            </button>
          </div>
        </div>
        <label className="upload-box">
          <Icon name="camera" size={25} />
          <strong>{photo ? photo.name : "Take or add a photo"}</strong>
          <span>Required. Show the crates clearly.</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            aria-label="Add a photo"
          />
        </label>
        <Field label="Anything else? (optional)">
          <textarea
            rows="4"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Bottom layer soft in 2 crates"
          />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit">Send report</Button>
        <small className="privacy-note">
          Your coordinator reviews the photo and follows up with you.
        </small>
      </form>
    </div>
  );
}

export function BatchEmpty({ go, setNotice, previewOnly = false }) {
  const [choice, setChoice] = useState("next");
  const batch = designOrderPreview.unfilled;
  const fill = Math.round((batch.filled / batch.target) * 100);
  return (
    <div className="content-width narrow-page">
      <ScreenTitle
        eyebrow="RESERVATION UPDATE"
        title="This batch didn’t fill"
        text="Choose what you’d like to happen to your reservation."
        back="orders"
        go={go}
      />
      <section className="failure-card">
        <div className="failure-intro">
          <ProduceImage kind="tatashe-peppers" />
          <div>
            <h2>{batch.crop} batch didn’t fill</h2>
            <span>
              {batch.zone} · delivery was {batch.deliveryDate}
            </span>
          </div>
        </div>
        <div className="crate-grid small-grid">
          {Array.from({ length: batch.target }, (_, i) => (
            <i key={i} className={i < batch.filled ? "warm" : ""} />
          ))}
        </div>
        <p>
          It reached {batch.filled} of {batch.target} {batch.unit} ({fill}%) when
          reservations closed. It needed {Math.ceil(batch.target * 0.8)}. Nobody is
          charged.
        </p>
      </section>
      <fieldset className="choice-field">
        <legend>What should happen to your {batch.buyerQuantity} bags?</legend>
        <button
          type="button"
          className={`choice-card ${choice === "next" ? "selected" : ""}`}
          onClick={() => setChoice("next")}
        >
          <i className="radio" />
          <span>
            <strong>Move to the next batch</strong>
            <small>
              {batch.nextDeliveryDate} · {batch.nextSupplier} · {batch.nextFilled} of{" "}
              {batch.target} bags so far. Same price.
            </small>
          </span>
        </button>
        <button
          type="button"
          className={`choice-card ${choice === "release" ? "selected" : ""}`}
          onClick={() => setChoice("release")}
        >
          <i className="radio" />
          <span>
            <strong>Release my reservation</strong>
            <small>No charge. You can join another batch any time.</small>
          </span>
        </button>
      </fieldset>
      <Button
        onClick={async () => {
          if (previewOnly) {
            setNotice("Development preview only. Your choice was not submitted.");
            return;
          }
          try {
            await harvestApi.resolveUnfilledReservation({ choice });
          } catch (e) {
            setNotice(`Your choice wasn’t submitted. ${e.message}`);
          }
        }}
      >
        {choice === "next"
          ? "Move my " + batch.buyerQuantity + " bags"
          : "Release my reservation"}
      </Button>
      <p className="privacy-note">No answer by {batch.closesAt}, and we release it.</p>
    </div>
  );
}

export function Account({ user, go, setNotice, onSignOut }) {
  const { zones } = useDeliveryZones();
  const zone =
    (user.zone && typeof user.zone === "object" ? user.zone.name : user.zone) ||
    zones.find((item) => item.id === user.zoneId)?.name ||
    "";
  return (
    <div className="content-width narrow-page">
      <ScreenTitle eyebrow="YOUR PROFILE" title="Account" />
      <div className="profile-card">
        <span className="avatar large">
          {user.name?.slice(0, 2).toUpperCase() || "HL"}
        </span>
        <div>
          <strong>{user.business || user.name}</strong>
          <span>
            {user.role === "BUYER"
              ? "Buyer"
              : user.role === "SUPPLIER"
                ? "Supplier"
                : "Coordinator"}{" "}
            · {zone} · {user.phone || ""}
          </span>
        </div>
      </div>
      <section className="settings-card">
        {[
          ["Business details", "Name, contact person"],
          ["Delivery zone", zone],
          ["Change password", "Last updated by you"],
        ].map(([title, sub]) => (
          <button
            key={title}
            onClick={() =>
              setNotice(
                `${title} updates are unavailable until the backend publishes its account API.`,
              )
            }
          >
            <span>
              <strong>{title}</strong>
              <small>{sub}</small>
            </span>
            <b>›</b>
          </button>
        ))}
      </section>
      <section className="settings-card">
        {[
          ["Your data", "See or delete what HarvestLink stores"],
          ["Help", "Contact your coordinator"],
        ].map(([title, sub]) => (
          <button
            key={title}
            onClick={() =>
              setNotice(`${title} is unavailable until the backend supports it.`)
            }
          >
            <span>
              <strong>{title}</strong>
              <small>{sub}</small>
            </span>
            <b>›</b>
          </button>
        ))}
      </section>
      <Button kind="danger-text" onClick={onSignOut}>
        Log out
      </Button>
      <p className="privacy-note">Logging out ends this session on this device only.</p>
    </div>
  );
}
