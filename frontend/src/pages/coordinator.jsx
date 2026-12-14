import React, { useState } from "react";
import {
  Button,
  Field,
  Icon,
  OrderProgress,
  ScreenTitle,
  Stat,
  TextInput,
} from "../components/primitives.jsx";
import { ProduceImage } from "../components/ProduceImage.jsx";
import { DashboardLayout } from "../components/layouts.jsx";
import { reservations } from "../data.js";
import { fmt } from "../utils/format.js";
import { preview } from "../config/preview.js";
import { EmptyState } from "../components/primitives.jsx";
export function CoordinatorDashboard({ batches, go }) {
  if (!preview)
    return (
      <DashboardLayout
        role="Coordinator"
        title="Batches"
        subtitle="Coordinator batch data is not connected yet."
        active="coordinator"
        go={go}
      >
        <EmptyState
          title="No live batches to show"
          text="Batch information will appear when the backend publishes coordinator data."
        />
      </DashboardLayout>
    );
  const rows = batches.slice(0, 5);
  const total = rows.reduce((sum, b) => sum + b.filled, 0);
  return (
    <DashboardLayout
      role="Coordinator"
      title="Batches this week"
      subtitle="Review pooled orders and keep deliveries moving."
      active="coordinator"
      go={go}
    >
      <div className="stat-grid">
        <Stat value={rows.length} label="active batches" />
        <Stat value={total} label="crates and bags pooled" />
        <Stat value="20" label="buyers · 2 suppliers" />
      </div>
      <div className="coordinator-grid coordinator-dashboard-grid">
        <section className="table-card coordinator-table-card">
          <h2>Batch overview</h2>
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Delivery</th>
                  <th>Closes</th>
                  <th>Pooled</th>
                  <th>Buyers</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.crop}</strong>
                      <small>{b.zone}</small>
                    </td>
                    <td>{b.delivery}</td>
                    <td>{b.closes}</td>
                    <td>
                      {b.filled}/{b.target}
                    </td>
                    <td>{b.buyers}</td>
                    <td>
                      <span
                        className={`badge ${b.filled >= b.target * 0.8 ? "badge-ok" : ""}`}
                      >
                        {b.filled >= b.target * 0.8 ? "Confirmed" : "Open"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-link"
                        onClick={() => go("coordinator-batch")}
                      >
                        Open batch
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}

export function CoordinatorBatch({ batch, go, setNotice }) {
  const [delivered, setDelivered] = useState({});
  const [note, setNote] = useState("");
  const [issueType, setIssueType] = useState("Late delivery");
  return (
    <div className="content-width coordinator-detail">
      <ScreenTitle
        eyebrow="COORDINATOR WORKSPACE"
        title={`${batch.crop} · ${batch.zone}`}
        text={`${batch.supplier} · delivery ${batch.delivery} · ${batch.filled} of ${batch.target} crates · ${batch.buyers} buyers`}
        back="coordinator"
        go={go}
        action={
          <Button
            kind="outline"
            icon="share"
            onClick={() =>
              setNotice(
                "WhatsApp sharing will be available when the backend provides a shareable batch link.",
              )
            }
          >
            Share update
          </Button>
        }
      />
      <OrderProgress />
      <div className="coordinator-grid">
        <section className="table-card">
          <h2>Buyers and delivered counts</h2>
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Phone</th>
                  <th>Reserved</th>
                  <th>Delivered</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((item, i) => (
                  <tr key={item.buyer}>
                    <td>{item.buyer}</td>
                    <td>{item.phone}</td>
                    <td>{item.crates}</td>
                    <td>
                      <input
                        className="small-number"
                        aria-label={`Delivered count for ${item.buyer}`}
                        type="number"
                        min="0"
                        max={item.crates}
                        value={delivered[i] ?? item.crates}
                        onChange={(e) =>
                          setDelivered((v) => ({ ...v, [i]: e.target.value }))
                        }
                      />
                    </td>
                    <td>
                      <span className="badge">Not yet</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="needs-action">
          <h2>Open issue</h2>
          <div className="action-card issue-action">
            <div className="issue-thumb">
              <ProduceImage kind="roma-tomatoes" />
              <ProduceImage kind="tatashe-peppers" />
            </div>
            <strong>Mama Ngozi Kitchen · earlier batch</strong>
            <p>2 of 6 crates bruised. Flag window ends soon.</p>
            <div className="form-grid">
              <Button
                onClick={() =>
                  setNotice(
                    "Issue resolution is unavailable until the backend publishes its coordinator API.",
                  )
                }
              >
                Credit 2 crates
              </Button>
              <Button
                kind="outline"
                onClick={() =>
                  setNotice(
                    "Issue resolution is unavailable until the backend publishes its coordinator API.",
                  )
                }
              >
                Reject with note
              </Button>
            </div>
          </div>
          <div className="action-card">
            <h2>Record an issue</h2>
            <Field label="Type">
              <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                {["Late delivery", "Quality concern", "Short delivery", "Other"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </Field>
            <Field label="Note">
              <textarea
                rows="3"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What happened and what you agreed"
              />
            </Field>
            <Button
              kind="soft"
              onClick={() =>
                setNotice(
                  "Issue recording is unavailable until the backend publishes its coordinator API.",
                )
              }
            >
              Save to batch history
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
