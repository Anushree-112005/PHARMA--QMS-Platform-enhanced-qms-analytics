import React, { useEffect, useState } from "react";
import { RefreshCw, Download, ArrowRight } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  workspace,
  Module,
  WorkspaceConfig,
  dateLabel,
  download,
} from "../../lib/workspace";
import { ErrorNotice, Status } from "./RecordWorkspace";
export function QualityDashboard({
  config,
  onOpen,
  trending = false,
}: {
  config: WorkspaceConfig;
  onOpen: (m: Module, id?: string) => void;
  trending?: boolean;
}) {
  const [data, setData] = useState<any>(null),
    [filters, setFilters] = useState<Record<string, string>>({}),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [rev, setRev] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    workspace
      .summary(filters)
      .then((d) => {
        if (active) setData(d);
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
  }, [filters, rev]);
  const update = (key: string, value: string) =>
    setFilters((f) => {
      const next = { ...f };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  const counts = [
    ["All quality events", "total_events", "events"],
    ["Open quality events", "open_events", "events"],
    ["Open investigations", "open_investigations", "investigations"],
    ["Open CAPAs", "open_capas", "capas"],
    ["Overdue events", "overdue_events", "events"],
    ["Awaiting effectiveness", "pending_effectiveness_checks", "effectiveness"],
  ];
  return (
    <section className="record-workspace">
      <div className="page-heading">
        <div>
          <h1>
            {trending ? "Trending & Analytics" : "Executive QMS Dashboard"}
          </h1>
          <p>
            {trending
              ? "Review historical counts and underlying records. Patterns support investigation; they do not prove a cause."
              : "Quality status, pending work, and deadlines calculated from stored records."}
          </p>
        </div>
        <div className="action-row">
          <button
            className="button secondary"
            onClick={() => setRev((v) => v + 1)}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            className="button secondary"
            onClick={() =>
              download(
                `/api/v1/qms/workspace/events/export?${new URLSearchParams(filters)}`,
                "quality-report.csv",
              ).catch((e) => setError(e.message))
            }
          >
            <Download size={16} />
            Export records
          </button>
        </div>
      </div>
      <div className="record-toolbar">
        <label>
          From
          <input
            type="date"
            value={filters.date_from || ""}
            onChange={(e) => update("date_from", e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            min={filters.date_from}
            value={filters.date_to || ""}
            onChange={(e) => update("date_to", e.target.value)}
          />
        </label>
        <label>
          Event type
          <select
            value={filters.event_type || ""}
            onChange={(e) => update("event_type", e.target.value)}
          >
            <option value="">All types</option>
            {config.modules.events.fields
              .find((f) => f.key === "event_type")
              ?.choices?.map((t) => (
                <option key={t}>{t}</option>
              ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={filters.status || ""}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {config.modules.events.states.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {["product", "batch"].map((k) => (
          <label key={k}>
            {k === "product" ? "Product" : "Batch"}
            <input
              placeholder={`Exact ${k} name`}
              value={filters[k] || ""}
              onChange={(e) => update(k, e.target.value)}
            />
          </label>
        ))}
        <button className="text-button" onClick={() => setFilters({})}>
          Clear filters
        </button>
      </div>
      {error && (
        <ErrorNotice error={error} retry={() => setRev((r) => r + 1)} />
      )}{" "}
      {loading && <p role="status">Updating report…</p>}
      {data && (
        <>
          <div className="metric-strip">
            {counts.map(([label, key, module]) => (
              <button
                key={key}
                onClick={() => {
                  sessionStorage.setItem(
                    "qms-report-filters",
                    JSON.stringify({ module, filters, key }),
                  );
                  onOpen(module as Module);
                }}
              >
                <span>{label}</span>
                <strong>{data.kpis[key]?.toLocaleString() ?? "—"}</strong>
                <ArrowRight size={17} />
              </button>
            ))}
          </div>
          <div className="report-rates">
            <div>
              <span>On-time event closure</span>
              <strong>
                {data.kpis.on_time_closure_rate === null
                  ? "Not available"
                  : `${data.kpis.on_time_closure_rate}%`}
              </strong>
              <small>
                Closed on or before approved due date / all closed events
              </small>
            </div>
            <div>
              <span>CAPA effectiveness</span>
              <strong>
                {data.kpis.capa_effectiveness_rate === null
                  ? "Not available"
                  : `${data.kpis.capa_effectiveness_rate}%`}
              </strong>
              <small>Effective / all completed verification checks</small>
            </div>
            <div>
              <span>Overdue investigations / CAPAs</span>
              <strong>
                {data.kpis.overdue_investigations} / {data.kpis.overdue_capas}
              </strong>
              <small>Deadline before today; completed records excluded</small>
            </div>
          </div>
          <div className="report-grid">
            <section className="detail-section">
              <h2>Monthly quality events</h2>
              <p className="muted">
                Counts by discovery and closure month in the selected event
                cohort.
              </p>
              {data.monthly_trends.length ? (
                <div className="chart-frame">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthly_trends}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fontSize: 11 }}
                        minTickGap={22}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        name="Created"
                        dataKey="created"
                        fill="#4f46e5"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        name="Closed"
                        dataKey="closed"
                        fill="#0f766e"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="empty-state">No event records in this period.</p>
              )}
            </section>
            <section className="detail-section">
              <h2>Events by type</h2>
              <p className="muted">
                Counts from {data.kpis.total_events} events in the selected
                cohort.
              </p>
              <div className="breakdown-list">
                {Object.entries(data.type_breakdown)
                  .sort((a: any, b: any) => b[1] - a[1])
                  .map(([name, count]: any) => (
                    <button
                      key={name}
                      onClick={() => {
                        sessionStorage.setItem(
                          "qms-report-filters",
                          JSON.stringify({
                            module: "events",
                            filters: { ...filters, event_type: name },
                          }),
                        );
                        onOpen("events");
                      }}
                    >
                      <span>{name}</span>
                      <meter
                        min={0}
                        max={Math.max(1, data.kpis.total_events)}
                        value={count}
                      />
                      <strong>{count}</strong>
                    </button>
                  ))}
              </div>
              <h2>Severity</h2>
              <div className="severity-summary">
                {Object.entries(data.severity_breakdown).map(
                  ([name, count]: any) => (
                    <span key={name}>
                      {name}
                      <strong>{count}</strong>
                    </span>
                  ),
                )}
              </div>
            </section>
          </div>
          <section className="table-surface">
            <div className="table-caption">
              <h2>Upcoming and overdue work</h2>
              <span>Earliest {data.deadlines.length} open deadlines</span>
            </div>
            <div className="table-scroll">
              <table className="quality-table">
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Owner</th>
                    <th>Status</th>
                    <th>Due date</th>
                    <th>Days overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.deadlines.map((r: any) => (
                    <tr key={r.id}>
                      <td>
                        <button
                          className="record-title"
                          onClick={() => onOpen(r.module, r.id)}
                        >
                          <span className="record-number">{r.number}</span>
                          <strong>{r.title}</strong>
                        </button>
                      </td>
                      <td>{r.owner}</td>
                      <td>
                        <Status value={r.status} />
                      </td>
                      <td className={r.is_overdue ? "overdue-text" : ""}>
                        {dateLabel(r.due_date)}
                      </td>
                      <td>
                        {r.is_overdue
                          ? Math.floor(
                              (Date.now() -
                                new Date(r.due_date + "T00:00:00Z").getTime()) /
                                86400000,
                            )
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.deadlines.length && (
              <p className="empty-state">No open deadlines.</p>
            )}
          </section>
          {trending && (
            <section className="detail-section">
              <h2>Root-cause categories</h2>
              <p className="muted">
                Recorded analyses include proposals awaiting review.
              </p>
              {Object.entries(data.rca_breakdown).map(
                ([category, count]: any) => (
                  <div className="category-line" key={category}>
                    <span>{category}</span>
                    <strong>{count}</strong>
                  </div>
                ),
              )}
            </section>
          )}
          <details className="calculation-notes">
            <summary>Calculation rules and reporting scope</summary>
            <dl>
              {Object.entries(data.calculation_rules).map(
                ([key, rule]: any) => (
                  <div key={key}>
                    <dt>{key.replace(/_/g, " ")}</dt>
                    <dd>{rule}</dd>
                  </div>
                ),
              )}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}
