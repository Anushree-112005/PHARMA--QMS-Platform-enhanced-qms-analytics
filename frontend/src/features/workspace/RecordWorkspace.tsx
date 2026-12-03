import { CauseDiagram } from "./CauseDiagram";
import React, { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Download,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  FileText,
  Link2,
  Save,
  Upload,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { getAuthHeaders } from "../../lib/api";
import {
  Module,
  QualityRecord,
  WorkspaceConfig,
  workspace,
  moduleTab,
  dateLabel,
  download,
  Schema,
  Field,
} from "../../lib/workspace";
interface Props {
  module: Module;
  config: WorkspaceConfig;
  selectedId?: string;
  onOpen: (module: Module, id?: string) => void;
  username: string;
  onReview: () => void;
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`record-status ${["Closed", "Approved", "APPROVED", "Effective"].includes(value) ? "positive" : ["Rejected", "REJECTED", "Ineffective"].includes(value) ? "negative" : ["Under Review", "Under QA Review", "PENDING"].includes(value) ? "pending" : ""}`}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}
export function ErrorNotice({
  error,
  retry,
}: {
  error: string;
  retry?: () => void;
}) {
  return (
    <div className="error-notice" role="alert">
      <AlertTriangle size={18} />
      <span>{error}</span>
      {retry && (
        <button className="button secondary" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function RecordWorkspace({
  module,
  config,
  selectedId,
  onOpen,
  username,
  onReview,
}: Props) {
  const schema = config.modules[module];
  const [records, setRecords] = useState<QualityRecord[]>([]),
    [total, setTotal] = useState(0),
    [pages, setPages] = useState(0),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [overdue, setOverdue] = useState(false),
    [type, setType] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0),
    [creating, setCreating] = useState(false),
    [detail, setDetail] = useState<any>(null),
    [editing, setEditing] = useState(false);
  const [reportScope, setReportScope] = useState<
    Record<string, string | boolean>
  >(() => {
    try {
      const scope = JSON.parse(
        sessionStorage.getItem("qms-report-filters") || "null",
      );
      if (scope?.module === module) {
        const { status: eventStatus, ...rest } = scope.filters;
        return {
          ...rest,
          ...(module === "events"
            ? { status: eventStatus || "" }
            : { event_status: eventStatus || "", cohort: true }),
          ...(scope.key === "overdue_events" ? { overdue: true } : {}),
          ...(["open_events", "open_investigations", "open_capas"].includes(
            scope.key,
          )
            ? { open_only: true }
            : {}),
          ...(scope.key === "pending_effectiveness_checks"
            ? { pending_checks: true }
            : {}),
        };
      }
    } catch {}
    return {};
  });
  useEffect(() => {
    sessionStorage.removeItem("qms-report-filters");
  }, []);
  const params = {
    ...reportScope,
    search,
    status: status || reportScope.status || "",
    page,
    overdue: overdue || reportScope.overdue || false,
    event_type: type || reportScope.event_type || "",
    date_from: from || reportScope.date_from || "",
    date_to: to || reportScope.date_to || "",
  };
  const query = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== false),
  );
  function reload() {
    setRevision((r) => r + 1);
    onReview();
  }
  useEffect(() => {
    setPage(1);
    setSearch("");
    setStatus("");
    setType("");
    setOverdue(false);
    setDetail(null);
    setCreating(false);
    setEditing(false);
  }, [module]);
  useEffect(() => {
    if (module !== "events") return;
    const run = () => {
      const text = sessionStorage.getItem("qms-search");
      if (text !== null) {
        setSearch(text);
        setPage(1);
        sessionStorage.removeItem("qms-search");
      }
    };
    run();
    window.addEventListener("qms-search", run);
    return () => window.removeEventListener("qms-search", run);
  }, [module]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const timer = setTimeout(
      () =>
        workspace
          .list(module, query)
          .then((res) => {
            if (active) {
              setRecords(res.items);
              setTotal(res.total);
              setPages(res.total_pages);
            }
          })
          .catch((e) => {
            if (active) setError(e.message);
          })
          .finally(() => {
            if (active) setLoading(false);
          }),
      150,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    module,
    search,
    status,
    page,
    overdue,
    type,
    from,
    to,
    revision,
    reportScope,
  ]);
  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let active = true;
    setError("");
    setDetail(null);
    workspace
      .detail(module, selectedId)
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [module, selectedId, revision]);
  if (creating || editing)
    return (
      <RecordForm
        schema={schema}
        module={module}
        config={config}
        username={username}
        record={editing ? detail?.record : undefined}
        onCancel={() => {
          setCreating(false);
          setEditing(false);
        }}
        onSaved={(r) => {
          setCreating(false);
          setEditing(false);
          reload();
          onOpen(module, r.id);
        }}
      />
    );
  if (selectedId)
    return (
      <section className="record-workspace">
        <button className="text-button" onClick={() => onOpen(module)}>
          <ArrowLeft size={16} />
          Back to {schema.title.toLowerCase()}
        </button>
        {error && <ErrorNotice error={error} retry={reload} />}{" "}
        {!detail ? (
          <p className="loading-state" role="status">
            Loading record and history…
          </p>
        ) : (
          <RecordDetail
            key={detail.record.id}
            detail={detail}
            module={module}
            schema={schema}
            config={config}
            username={username}
            onEdit={() => setEditing(true)}
            onOpen={onOpen}
            reload={reload}
          />
        )}
      </section>
    );
  return (
    <section className="record-workspace">
      <div className="page-heading">
        <div>
          <h1>{schema.title}</h1>
          <p>{schema.description}</p>
        </div>
        <div className="action-row">
          <button
            className="button secondary"
            onClick={async () => {
              try {
                await download(
                  `/api/v1/qms/workspace/${module}/export?${new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]))}`,
                  `${module}.csv`,
                );
              } catch (e: any) {
                setError(e.message);
              }
            }}
          >
            <Download size={16} />
            Export
          </button>
          {config.can_edit && (
            <button
              className="button primary"
              onClick={() => {
                setCreating(true);
                setError("");
              }}
            >
              <Plus size={17} />
              New {schema.singular}
            </button>
          )}
        </div>
      </div>
      {Object.keys(reportScope).length > 0 && (
        <p className="context-note">
          Showing the event cohort selected on the dashboard.{" "}
          <button className="text-button" onClick={() => setReportScope({})}>
            Clear reporting scope
          </button>
        </p>
      )}
      {module === "extensions" && (
        <p className="context-note">
          Request an extension from the linked record’s detail page to populate
          its UUID. Current deadlines and overdue work are available on the
          Executive QMS Dashboard.
        </p>
      )}
      <div className="record-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label={`Search ${schema.title}`}
            placeholder="Search ID, title, owner, product, or batch"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Status
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {schema.states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {module === "events" && (
          <label>
            Event type
            <select
              aria-label="Filter by event type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All event types</option>
              {config.modules.events.fields
                .find((f) => f.key === "event_type")
                ?.choices?.map((t) => (
                  <option key={t}>{t}</option>
                ))}
            </select>
          </label>
        )}
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={overdue}
            onChange={(e) => {
              setOverdue(e.target.checked);
              setPage(1);
            }}
          />
          Overdue only
        </label>
        <button
          className="icon-button"
          aria-label="Refresh records"
          onClick={reload}
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {error && <ErrorNotice error={error} retry={reload} />}
      <div className="table-surface" aria-busy={loading}>
        <div className="table-caption">
          <strong>{total.toLocaleString()} records</strong>
          <span>
            {loading
              ? "Updating…"
              : "Select a record to view evidence, related work, and history"}
          </span>
        </div>
        <div className="table-scroll">
          <table className="quality-table">
            <thead>
              <tr>
                <th scope="col">Record / title</th>
                <th scope="col">Status</th>
                <th scope="col">Owner</th>
                <th scope="col">Due date</th>
                <th scope="col">Product / batch</th>
                <th scope="col">
                  <span className="sr-only">Open record</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>
                    <button
                      className="record-title"
                      onClick={() => onOpen(module, r.id)}
                    >
                      <span className="record-number">{r.number}</span>
                      <strong>{r.title}</strong>
                    </button>
                  </td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td>{r.owner || "Unassigned"}</td>
                  <td>
                    <span className={r.is_overdue ? "overdue-text" : ""}>
                      {dateLabel(r.due_date)}
                    </span>
                    {r.is_overdue && (
                      <small className="overdue-text">Overdue</small>
                    )}
                  </td>
                  <td>
                    {r.values.product_name || "—"}
                    <small>{r.values.batch_no || "—"}</small>
                  </td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`Open ${r.number}`}
                      onClick={() => onOpen(module, r.id)}
                    >
                      <ArrowRight size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!records.length && !loading && (
          <div className="empty-state">
            <FileText size={30} />
            <h2>
              {error ? "Records could not be loaded" : "No matching records"}
            </h2>
            <p>
              {error
                ? "Use Try again to reload this list."
                : "Adjust the filters or create a record to begin."}
            </p>
          </div>
        )}
        <div className="pagination">
          <span>
            Page {page} of {Math.max(1, pages)}
          </span>
          <div>
            <button
              className="button secondary"
              disabled={page === 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              className="button secondary"
              disabled={page >= pages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
function RecordForm({
  schema,
  module,
  config,
  username,
  record,
  onSaved,
  onCancel,
}: {
  schema: Schema;
  module: Module;
  config: WorkspaceConfig;
  username: string;
  record?: QualityRecord;
  onSaved: (r: QualityRecord) => void;
  onCancel: () => void;
}) {
  const defaults = Object.fromEntries(
    schema.fields.map((f) => [
      f.key,
      f.type === "select" ? f.choices?.[0] || "" : f.type === "number" ? 1 : "",
    ]),
  );
  const draftKey = `qms-draft-${username}-${module}-${record?.id || "new"}`;
  const [values, setValues] = useState<Record<string, any>>(() => {
      let draft;
      try {
        draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      } catch {}
      return (
        draft || {
          ...defaults,
          owner: username,
          due_date: new Date(Date.now() + 30 * 86400000)
            .toISOString()
            .slice(0, 10),
          reported_date: new Date().toISOString().slice(0, 10),
          verification_due_date: new Date(Date.now() + 90 * 86400000)
            .toISOString()
            .slice(0, 10),
          ...(module === "extensions"
            ? JSON.parse(sessionStorage.getItem("qms-extension-target") || "{}")
            : {}),
          ...record?.values,
        }
      );
    }),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [refs, setRefs] = useState<Record<string, QualityRecord[]>>({});
  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify(values));
  }, [values, draftKey]);
  useEffect(() => {
    let active = true;
    const types = [
      ...new Set(
        schema.fields.filter((f) => f.reference).map((f) => f.reference!),
      ),
    ];
    Promise.all(
      types.map(async (m) => {
        let page = 1,
          all: QualityRecord[] = [];
        let res;
        do {
          res = await workspace.list(m, { page, page_size: 100 });
          all = all.concat(res.items);
          page++;
        } while (page <= res.total_pages);
        return [m, all] as const;
      }),
    )
      .then((rows) => {
        if (active) setRefs(Object.fromEntries(rows));
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [schema]);
  const immutable = (f: Field) =>
    !!record &&
    (f.immutable ||
      [
        "event_id",
        "investigation_id",
        "rca_id",
        "deviation_id",
        "capa_id",
        "linked_capa_id",
        "reported_date",
        "due_date",
        "verification_due_date",
      ].includes(f.key));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const filtered = Object.fromEntries(
        schema.fields
          .filter((f) => !immutable(f))
          .map((f) => [f.key, values[f.key] ?? ""]),
      );
      const res = await workspace.save(
        module,
        filtered,
        record?.id,
        record?.version,
        reason,
      );
      sessionStorage.removeItem(draftKey);
      sessionStorage.removeItem("qms-extension-target");
      onSaved(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="record-workspace">
      <button className="text-button" onClick={onCancel}>
        <ArrowLeft size={16} />
        Back to records
      </button>
      <div className="page-heading">
        <div>
          <h1>{record ? `Edit ${record.number}` : `New ${schema.singular}`}</h1>
          <p>
            Required fields are marked *. Your draft is retained in this browser
            tab until saved.
          </p>
        </div>
      </div>
      {error && <ErrorNotice error={error} />}
      <form onSubmit={submit} className="record-form">
        <div className="form-grid">
          {schema.fields.map((f) => (
            <label
              key={f.key}
              className={f.type === "textarea" ? "wide-field" : ""}
              htmlFor={`field-${f.key}`}
            >
              <span>
                {f.label}
                {f.required && <span aria-label="required"> *</span>}
              </span>
              {f.type === "textarea" ? (
                <textarea
                  id={`field-${f.key}`}
                  rows={3}
                  value={values[f.key] || ""}
                  required={f.required}
                  disabled={immutable(f)}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              ) : f.type === "select" || f.type === "reference" ? (
                <select
                  id={`field-${f.key}`}
                  value={values[f.key] || ""}
                  required={f.required}
                  disabled={immutable(f)}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                >
                  <option value="">Select {f.label.toLowerCase()}</option>
                  {f.type === "reference"
                    ? (refs[f.reference!] || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.number} — {r.title}
                        </option>
                      ))
                    : f.choices?.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                </select>
              ) : (
                <input
                  id={`field-${f.key}`}
                  type={f.type}
                  min={f.min}
                  max={f.max}
                  maxLength={f.key === "title" ? 200 : undefined}
                  value={values[f.key] ?? ""}
                  required={f.required}
                  disabled={immutable(f)}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, [f.key]: e.target.value }))
                  }
                />
              )}{" "}
              {immutable(f) && (
                <small>
                  Original information retained; deadline changes require an
                  approved extension.
                </small>
              )}
            </label>
          ))}
        </div>
        {record && (
          <label className="change-reason">
            Reason for change *
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        )}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !config.can_edit}
            className="button primary"
          >
            <Save size={16} />
            {busy ? "Saving…" : record ? "Save changes" : "Create record"}
          </button>
        </div>
      </form>
    </section>
  );
}
function RecordDetail({
  detail,
  module,
  schema,
  config,
  username,
  onEdit,
  onOpen,
  reload,
}: {
  detail: any;
  module: Module;
  schema: Schema;
  config: WorkspaceConfig;
  username: string;
  onEdit: () => void;
  onOpen: Props["onOpen"];
  reload: () => void;
}) {
  const r: QualityRecord = detail.record;
  const [error, setError] = useState(""),
    [reason, setReason] = useState(""),
    [password, setPassword] = useState(""),
    [action, setAction] = useState(""),
    [busy, setBusy] = useState(false),
    [evidenceFile, setEvidenceFile] = useState<File | null>(null),
    [evidenceDescription, setEvidenceDescription] = useState("");
  const locked = [
    "Approved",
    "Closed",
    "Under Review",
    "Under QA Review",
    "PENDING",
    "APPROVED",
    "REJECTED",
    "Effective",
    "Ineffective",
  ].includes(r.status);
  const actions = [
    ...detail.transitions,
    ...(!locked && module !== "effectiveness" ? ["submit"] : []),
    ...(["Approved", "Under Review", "Under QA Review"].includes(r.status) &&
    !detail.reviews.some((review: any) => review.status === "PENDING") &&
    config.can_review
      ? ["reopen"]
      : []),
  ];
  async function doAction(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await workspace.transition(
        module,
        r.id,
        action,
        reason,
        password,
        r.version,
      );
      setAction("");
      setReason("");
      setPassword("");
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceFile || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.append("file", evidenceFile);
      data.append("description", evidenceDescription);
      const response = await fetch(
        `/api/v1/qms/workspace/${module}/${r.id}/evidence`,
        { method: "POST", body: data, headers: getAuthHeaders() },
      );
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.detail || "Evidence upload failed.");
      }
      setEvidenceFile(null);
      setEvidenceDescription("");
      reload();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const formatted = (key: string, value: any) => {
    if (value === null || value === undefined || value === "")
      return "Not recorded";
    if (key.endsWith("date")) return dateLabel(String(value));
    if (typeof value === "object") return JSON.stringify(value, null, 2);
    return String(value);
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="record-meta">
            <span className="record-number">{r.number}</span>
            <Status value={r.status} />
            <span>Version {r.version}</span>
          </div>
          <h1>{r.title}</h1>
          <p>
            Owner: {r.owner} · Due {dateLabel(r.due_date)}
            {r.is_overdue ? " · Overdue" : ""}
          </p>
        </div>
        <div className="action-row">
          {config.can_edit && !locked && (
            <button className="button primary" onClick={onEdit}>
              Edit record
            </button>
          )}
          {config.can_edit &&
            r.due_date &&
            !["Closed", "Effective", "Ineffective"].includes(r.status) &&
            module !== "extensions" &&
            module !== "effectiveness" && (
              <button
                className="button secondary"
                onClick={() => {
                  sessionStorage.setItem(
                    "qms-extension-target",
                    JSON.stringify({ record_module: module, record_id: r.id }),
                  );
                  onOpen("extensions");
                }}
              >
                Request extension
              </button>
            )}
        </div>
      </div>
      {module === "investigations" && (
        <p className="context-note">
          Original results are retained. Passing retests do not invalidate an
          OOS result. Record disposition through your authorized quality
          procedure.
        </p>
      )}
      {error && <ErrorNotice error={error} />}
      <div className="detail-layout">
        <div className="detail-primary">
          <section className="detail-section">
            <h2>Record information</h2>
            <dl className="record-fields">
              {schema.fields.map((f) => (
                <div
                  key={f.key}
                  className={f.type === "textarea" ? "wide-field" : ""}
                >
                  <dt>{f.label}</dt>
                  <dd>
                    {f.reference && r.values[f.key] ? (
                      <button
                        className="text-button"
                        onClick={() => onOpen(f.reference!, r.values[f.key])}
                      >
                        <Link2 size={14} />
                        Open related {config.modules[f.reference!].singular}
                      </button>
                    ) : (
                      formatted(f.key, r.values[f.key])
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {module === "qbd" && (
              <p>
                Risk priority number: <strong>{r.values.rpn_score}</strong>{" "}
                (severity × occurrence × detection). Referencing ICH guidance
                does not establish compliance.
              </p>
            )}
          </section>
          {module === "rcas" && r.values.methodology === "Fishbone (6M)" && (
            <CauseDiagram values={r.values} />
          )}
          <section className="detail-section">
            <h2>Supporting evidence</h2>
            {detail.evidence.length === 0 ? (
              <p className="muted">
                No files attached. Cite reviewed source records in the evidence
                fields, or attach originals here.
              </p>
            ) : (
              <ul className="evidence-list">
                {detail.evidence.map((ev: any) => (
                  <li key={ev.id}>
                    <FileText size={18} />
                    <div>
                      <button
                        className="text-button"
                        onClick={() =>
                          download(
                            `/api/v1/qms/workspace/${module}/${r.id}/evidence/${ev.id}`,
                            ev.filename,
                          ).catch((e) => setError(e.message))
                        }
                      >
                        {ev.filename}
                      </button>
                      <p>{ev.description}</p>
                      <small>
                        Uploaded by {ev.uploaded_by} ·{" "}
                        {(ev.size_bytes / 1024).toFixed(1)} KB
                      </small>
                      <code>SHA-256 {ev.sha256}</code>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {config.can_edit && !locked && (
              <form className="evidence-form" onSubmit={upload}>
                <label>
                  Original supporting file (20 MB maximum)
                  <input
                    key={detail.evidence.length}
                    type="file"
                    required
                    accept=".pdf,.docx,.xlsx,.csv,.txt,.png,.jpg,.jpeg"
                    onChange={(e) =>
                      setEvidenceFile(e.target.files?.[0] || null)
                    }
                  />
                </label>
                <label>
                  What does this evidence support?
                  <input
                    required
                    minLength={5}
                    value={evidenceDescription}
                    onChange={(e) => setEvidenceDescription(e.target.value)}
                  />
                </label>
                <button
                  className="button secondary"
                  disabled={busy || !evidenceFile}
                >
                  <Upload size={16} />
                  {busy ? "Uploading…" : "Attach original"}
                </button>
              </form>
            )}
          </section>
          <section className="detail-section">
            <h2>Audit history</h2>
            {detail.history.length === 0 ? (
              <p className="muted">
                No workflow audit entries exist for this legacy demonstration
                record.
              </p>
            ) : (
              <ol className="history-list">
                {detail.history.map((h: any) => (
                  <li key={h.id}>
                    <div>
                      <strong>
                        {h.action.replace(/_/g, " ").toLowerCase()}
                      </strong>
                      <time>{dateLabel(h.timestamp)}</time>
                    </div>
                    <p>{h.reason}</p>
                    <small>
                      {h.performed_by} · {h.user_role} ·{" "}
                      {new Date(h.timestamp).toLocaleTimeString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}
                    </small>
                    {(h.before_state || h.after_state) && (
                      <details>
                        <summary>View recorded change</summary>
                        <pre>
                          {JSON.stringify(
                            { before: h.before_state, after: h.after_state },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        <aside className="detail-secondary">
          <section className="detail-section">
            <h2>Workflow</h2>
            {config.can_edit && actions.length > 0 ? (
              <form onSubmit={doAction}>
                <label>
                  Next action
                  <select
                    required
                    value={action}
                    onChange={(e) => setAction(e.target.value)}
                  >
                    <option value="">Choose an action</option>
                    {actions.map((a: string) => (
                      <option key={a} value={a}>
                        {a === "submit"
                          ? "Submit for independent review"
                          : a === "reopen"
                            ? "Return for correction"
                            : `Move to ${a}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Reason *
                  <textarea
                    rows={3}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                {["Closed", "Effective", "Ineffective", "reopen"].includes(
                  action,
                ) && (
                  <label>
                    Re-enter your password *
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                )}
                <button className="button primary" disabled={busy || !action}>
                  {busy ? "Recording…" : "Record action"}
                </button>
              </form>
            ) : (
              <p className="muted">
                {r.status.includes("Review") || r.status === "PENDING"
                  ? "Awaiting an independent authorized reviewer. Open Part 11 Approvals to review the submission."
                  : "No actions available for your role and this status."}
              </p>
            )}
          </section>
          <section className="detail-section">
            <h2>Related quality records</h2>
            {r.values.follow_up_capa_id && (
              <button
                className="linked-record"
                onClick={() => onOpen("capas", r.values.follow_up_capa_id)}
              >
                Open follow-up CAPA for failed effectiveness
              </button>
            )}
            {detail.linked.length ? (
              detail.linked.map((linked: any) => (
                <button
                  className="linked-record"
                  key={linked.id}
                  onClick={() => onOpen(linked.module, linked.id)}
                >
                  <span className="record-number">{linked.number}</span>
                  <strong>{linked.title}</strong>
                  <Status value={linked.status} />
                </button>
              ))
            ) : (
              <p className="muted">
                No related records yet. Link downstream work using its quality
                event field.
              </p>
            )}
          </section>
          <section className="detail-section">
            <h2>Review history</h2>
            {detail.reviews.length ? (
              detail.reviews.map((rev: any) => (
                <div className="review-entry" key={rev.id}>
                  <Status value={rev.status} />
                  <p>
                    Version {rev.record_version} · Submitted by{" "}
                    {rev.requested_by}
                  </p>
                  {rev.reviewed_by && (
                    <p>
                      {rev.reviewed_by} · {dateLabel(rev.reviewed_at)}
                    </p>
                  )}
                  <p>{rev.meaning}</p>
                  <details>
                    <summary>Signed content reference</summary>
                    <code>{rev.content_hash}</code>
                  </details>
                </div>
              ))
            ) : (
              <p className="muted">
                This record has not been submitted for review.
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
