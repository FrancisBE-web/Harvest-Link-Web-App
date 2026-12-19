import React from "react";
import { Icon } from "./primitives.jsx";
import { ProduceImage } from "./ProduceImage.jsx";
import { fmt } from "../utils/format.js";
export function BatchCard({ batch, onClick, selected = false }) {
  const fill = Math.round((batch.filled / batch.target) * 100);
  const remainingToShip = Math.max(Math.ceil(batch.target * 0.8) - batch.filled, 0);
  return (
    <article className={`batch-card ${selected ? "selected" : ""}`}>
      <button className="batch-card-main" onClick={onClick}>
        <div className="batch-card-top">
          <ProduceImage kind={batch.image} className="market-produce-image" />
          <div className="batch-card-description">
            <h3>
              {batch.crop} <span>({batch.variety})</span>
            </h3>
            <p className="batch-card-supplier">{batch.supplier}</p>
          </div>
          <span className="card-price">
            {fmt(batch.price)}
            <small>per {batch.unit}</small>
          </span>
        </div>
        <div className="batch-progress-segments" aria-hidden="true">
          {Array.from({ length: batch.target }, (_, index) => (
            <i key={index} className={index < batch.filled ? "filled" : ""} />
          ))}
          <i className="batch-progress-marker" style={{ left: "80%" }} />
        </div>
        <div className="batch-card-bottom">
          <span className="batch-card-progress-copy">
            <span className="mobile-progress-copy">
              {batch.filled}/{batch.target}{" "}
              {remainingToShip > 0
                ? `${remainingToShip} more to ship`
                : "confirmed, will ship"}
            </span>
            <span className="desktop-progress-copy">
              {batch.filled} of {batch.target} {batch.unit}s
            </span>
          </span>
          <span className="mobile-close-copy">
            <Icon name="clock" size={14} />
            {batch.closes === "Closed" ? "Batch closed" : `Closes in ${batch.closes}`}
          </span>
          <span className="desktop-close-copy">Delivery {batch.delivery}</span>
        </div>
      </button>
    </article>
  );
}

export function SupplierBatchCard({ batch, go }) {
  const fill = Math.round((batch.filled / batch.target) * 100);
  return (
    <button className="supplier-list-card" onClick={() => go("supplier-batch")}>
      <div className="batch-card-top">
        <ProduceImage kind={batch.image} />
        <div>
          <h3>
            {batch.crop} · {batch.zone}
          </h3>
          <p>
            Delivery {batch.delivery} · {batch.buyers} buyers
          </p>
        </div>
        <span className="badge">{fill}%</span>
      </div>
      <div className="progress-track">
        <span style={{ width: `${fill}%` }} />
      </div>
      <p className="fill-copy">
        {batch.filled}/{batch.target} · {batch.target - batch.filled} more to ship
      </p>
      <div className="expiry-note">
        <Icon name="clock" size={15} />
        Reservations close in {batch.closes}
      </div>
    </button>
  );
}
