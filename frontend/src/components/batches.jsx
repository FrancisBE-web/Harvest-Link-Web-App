import React from "react";
import { Icon } from "./primitives.jsx";
import { ProduceImage } from "./ProduceImage.jsx";
import { fmt } from "../utils/format.js";
export function BatchCard({ batch, onClick, selected = false }) {
  const fill = Math.round((batch.filled / batch.target) * 100);
  return (
    <article className={`batch-card ${selected ? "selected" : ""}`}>
      <button className="batch-card-main" onClick={onClick}>
        <div className="batch-card-top batch-card-top-text-only">
          <div>
            <span className="card-kicker">{batch.supplier}</span>
            <h3>
              {batch.crop} <span>({batch.variety})</span>
            </h3>
            <p>
              <Icon name="pin" size={14} />
              {batch.zone} · {batch.delivery}
            </p>
          </div>
          <span className="card-price">
            {fmt(batch.price)}
            <small>/{batch.unit}</small>
          </span>
        </div>
        <div className="progress-label">
          <span>
            {batch.filled}/{batch.target} {batch.unit}s · {batch.buyers} buyers
          </span>
          <span>{Math.max(batch.target - batch.filled, 0)} to ship</span>
        </div>
        <div className="batch-progress-segments" aria-hidden="true">
          {Array.from({ length: 16 }, (_, index) => (
            <i
              key={index}
              className={index < Math.ceil((fill / 100) * 16) ? "filled" : ""}
            />
          ))}
        </div>
        <div className="batch-card-bottom">
          <span>
            <Icon name="clock" size={14} />
            {batch.closes === "Closed" ? "Batch closed" : `Closes in ${batch.closes}`}
          </span>
          <span>{fill}% pooled</span>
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
