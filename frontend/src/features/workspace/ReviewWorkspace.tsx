import React, { useEffect, useState } from "react";
import { CheckCircle, RefreshCw, ArrowRight } from "lucide-react";
import {
  workspace,
  WorkspaceConfig,
  Module,
  dateLabel,
  download,
} from "../../lib/workspace";
import { ErrorNotice, Status } from "./RecordWorkspace";
export function ReviewWorkspace({
  config,
  username,
  onOpen,
  onChanged,
}: {
  config: WorkspaceConfig;
  username: string;
  onOpen: (module: Module, id?: string) => void;
  onChanged: () => void;
}) {
  const [reviews, setReviews] = useState<any[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0),
    [selected, setSelected] = useState<any>(null),
    [decision, setDecision] = useState(""),
    [reason, setReason] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [onlyPending, setOnlyPending] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    workspace
      .reviews()
      .then((r) => {
        if (active) setReviews(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await workspace.decide(selected.id, decision, reason, password);
      setSelected(null);
      setPassword("");
      setReason("");
      setDecision("");
      setRevision((r) => r + 1);
      onChanged();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="record-workspace">
      <div className="page-heading">
        <div>
          <h1>Part 11 Approvals</h1>
          <p>
            Review the submitted record version, supporting evidence, and
            signature meaning before deciding.
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() => setRevision((r) => r + 1)}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
        <button
          className="button secondary"
          onClick={() =>
            download(
              "/api/v1/qms/workspace/reviews/export",
              "approval-history.csv",
            ).catch((e) => setError(e.message))
          }
        >
          Export approval history
        </button>
      </div>
      <p className="context-note">
        An independent authorized reviewer must reauthenticate for each
        decision. Signatures retain the submitted version and a content hash.
        These controls require validation for the intended regulated use.
      </p>
      {error && <ErrorNotice error={error} />}
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={onlyPending}
          onChange={(e) => setOnlyPending(e.target.checked)}
        />
        Pending reviews only
      </label>
      {loading && <p role="status">Loading review queue…</p>}
      {selected && (
        <form className="signature-form" onSubmit={submit}>
          <h2>Review {selected.record_no}</h2>
          <p>
            Submitted by {selected.requested_by} · Version{" "}
            {selected.record_version} · {dateLabel(selected.created_at)}
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => onOpen(selected.module, selected.record_id)}
          >
            Open complete record and evidence
            <ArrowRight size={15} />
          </button>
          <details open>
            <summary>Submitted content</summary>
            <dl className="record-fields">
              {config.modules[selected.module as Module].fields.map((f) => (
                <div
                  key={f.key}
                  className={f.type === "textarea" ? "wide-field" : ""}
                >
                  <dt>{f.label}</dt>
                  <dd>{String(selected.snapshot[f.key] ?? "Not recorded")}</dd>
                </div>
              ))}
            </dl>
          </details>
          <label>
            Review decision *
            <select
              required
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            >
              <option value="">Choose decision</option>
              <option value="APPROVED">Approve</option>
              <option value="REJECTED">Reject</option>
              <option value="RETURNED">Return for correction</option>
            </select>
          </label>
          <label>
            Signature meaning / review reason *
            <textarea
              minLength={10}
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain your assessment of the evidence and the meaning of this decision."
            />
          </label>
          <label>
            Re-enter your password *
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <div className="action-row">
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setSelected(null);
                setPassword("");
              }}
            >
              Cancel
            </button>
            <button className="button primary" disabled={busy}>
              {busy ? "Recording decision…" : "Sign and record decision"}
            </button>
          </div>
        </form>
      )}
      <div className="table-surface">
        <div className="table-scroll">
          <table className="quality-table">
            <thead>
              <tr>
                <th>Record / version</th>
                <th>Submitted by</th>
                <th>Status</th>
                <th>Reviewer / decision date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reviews
                .filter((r) => !onlyPending || r.status === "PENDING")
                .map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        className="record-title"
                        onClick={() => onOpen(r.module, r.record_id)}
                      >
                        <span className="record-number">{r.record_no}</span>
                        <strong>
                          {config.modules[r.module as Module]?.title} · v
                          {r.record_version}
                        </strong>
                      </button>
                    </td>
                    <td>
                      {r.requested_by}
                      <small>{dateLabel(r.created_at)}</small>
                    </td>
                    <td>
                      <Status value={r.status} />
                    </td>
                    <td>
                      {r.reviewed_by || "Awaiting reviewer"}
                      <small>
                        {r.reviewed_at ? dateLabel(r.reviewed_at) : ""}
                      </small>
                    </td>
                    <td>
                      {r.status === "PENDING" &&
                      config.can_review &&
                      r.requested_by !== username ? (
                        <button
                          className="button secondary"
                          onClick={() => {
                            setSelected(r);
                            setError("");
                            setReason("");
                            setDecision("");
                            setPassword("");
                          }}
                        >
                          Review
                        </button>
                      ) : (
                        <span className="muted">
                          {r.status === "PENDING"
                            ? r.requested_by === username
                              ? "Independent reviewer required"
                              : "Review permission required"
                            : "Decision recorded"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!loading &&
          !reviews.filter((r) => !onlyPending || r.status === "PENDING")
            .length && (
            <div className="empty-state">
              <CheckCircle size={28} />
              <h2>No {onlyPending ? "pending " : ""}reviews</h2>
              <p>
                Submitted quality records and extension requests appear here.
              </p>
            </div>
          )}
      </div>
    </section>
  );
}
