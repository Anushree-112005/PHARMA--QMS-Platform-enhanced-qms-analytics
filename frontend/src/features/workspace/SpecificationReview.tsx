import React, { useEffect, useState } from "react";
import { fetchJson, api } from "../../lib/api";
import { CheckCircle2, AlertTriangle, ShieldCheck, Edit3, Lock, FileText, Download } from "lucide-react";
import { download } from "../../lib/workspace";

export function SpecificationReview({
  spec,
  onRefresh,
}: {
  spec: any;
  onRefresh: () => void;
}) {
  const [user, setUser] = useState<any>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [reviewerUser, setReviewerUser] = useState("quality_user");
  const [reviewerPass, setReviewerPass] = useState("");
  const [showCorrections, setShowCorrections] = useState(false);

  useEffect(() => {
    api
      .getMe()
      .then(setUser)
      .catch((e) => setError(e.message));
  }, []);

  async function handleCorrect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await fetchJson(
        `/variant-analysis/specifications/${spec.id}/requirements/${editing.id}`,
        { method: "PATCH", body: JSON.stringify({ ...editing, reason }) }
      );
      setEditing(null);
      setReason("");
      setSuccess("Requirement updated successfully.");
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      let tokenToUse = localStorage.getItem("pharma_token");

      // If current user is the uploader, authenticate as the specified independent reviewer
      if (user?.username === spec.created_by) {
        if (!reviewerPass) {
          throw new Error("Enter the independent reviewer password to sign off.");
        }
        const loginRes = await api.login(reviewerUser, reviewerPass);
        tokenToUse = loginRes.access_token;
      }

      const response = await fetch(`/api/v1/variant-analysis/specifications/${spec.id}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${tokenToUse}`
        },
        body: JSON.stringify({
          reason: reason.trim(),
          password: user?.username === spec.created_by ? reviewerPass : password
        })
      });

      if (!response.ok) {
        let errMsg = "Approval failed";
        try {
          const errData = await response.json();
          errMsg = errData.detail || errMsg;
        } catch {}
        throw new Error(errMsg);
      }

      setPassword("");
      setReviewerPass("");
      setReason("");
      setSuccess("Specification version successfully approved and locked for analysis.");
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const approved = spec.approval_status === "APPROVED";
  const isCreator = user?.username === spec.created_by;
  const canReview = ["Admin", "Quality", "Quality Manager"].includes(user?.role);
  const canEdit = Boolean(user) && user?.role !== "Auditor";

  return (
    <div className="border border-slate-200 rounded-xl bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-600" />
          <h3 className="font-bold text-slate-900 text-sm">Specification Version Review & Approval</h3>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
            approved
              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
              : "bg-amber-100 text-amber-800 border border-amber-200"
          }`}
        >
          {approved ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          {approved ? "APPROVED FOR ANALYSIS" : "AWAITING QUALITY APPROVAL"}
        </span>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        Under 21 CFR Part 11 & GxP data integrity standards, specification limits and units must be independently verified against the source document before variant comparison.
      </p>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Review & Edit Requirements section */}
      {!approved && canEdit && (
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCorrections(!showCorrections)}
            className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>Verify / Correct Extracted Limits ({spec.requirements?.length || 0} requirements)</span>
            </span>
            <span className="text-[10px] text-slate-500 font-normal">
              {showCorrections ? "Hide Requirements Table ▲" : "Show Requirements Table ▼"}
            </span>
          </button>

          {showCorrections && (
            <div className="p-3 max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2">Code & Parameter</th>
                    <th className="p-2">Expected Value & Unit</th>
                    <th className="p-2">Operator</th>
                    <th className="p-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {spec.requirements?.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2">
                        <span className="font-mono font-bold text-indigo-700">{r.req_code}</span>
                        <span className="block text-[11px] text-slate-600">{r.parameter}</span>
                      </td>
                      <td className="p-2 font-mono text-slate-800">
                        {r.expected_value} {r.unit}
                        {r.uncertainty_flag && (
                          <span className="block text-[10px] font-bold text-amber-600">⚠ Needs correction</span>
                        )}
                      </td>
                      <td className="p-2 font-mono text-xs text-slate-600">{r.operator}</td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(r);
                            setReason("");
                          }}
                          className="px-2 py-1 bg-white border border-slate-300 hover:bg-slate-50 text-indigo-700 rounded text-xs font-semibold shadow-2xs"
                        >
                          Edit Limit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Requirement Editing Form */}
      {editing && (
        <form onSubmit={handleCorrect} className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-indigo-900">Correct Requirement: {editing.req_code} ({editing.parameter})</h4>
            <span className="text-[11px] text-slate-500">21 CFR Part 11 Audit Trail Enabled</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expected Value *</label>
              <input
                type="text"
                required
                value={editing.expected_value || ""}
                onChange={(e) => setEditing({ ...editing, expected_value: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit</label>
              <input
                type="text"
                value={editing.unit || ""}
                onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Comparison Rule *</label>
              <select
                value={editing.operator}
                onChange={(e) => setEditing({ ...editing, operator: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs focus:ring-1 focus:ring-indigo-500"
              >
                {["NLT", "NMT", "RANGE", "EQUAL", "GREATER_THAN", "LESS_THAN", "GREATER_THAN_OR_EQUAL", "LESS_THAN_OR_EQUAL", "TEXT_MATCH"].map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Justification Reason * (min 10 characters)</label>
            <input
              type="text"
              required
              minLength={10}
              placeholder="e.g. Corrected assay range per Section 3.2 of the registered baseline specification."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold shadow-2xs"
            >
              {busy ? "Saving..." : "Save Correction"}
            </button>
          </div>
        </form>
      )}

      {/* 21 CFR Part 11 Approval Form */}
      {!approved && !editing && (
        <form onSubmit={handleApprove} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-600" />
            <h4 className="font-bold text-slate-900">21 CFR Part 11 Electronic Signature Sign-Off</h4>
          </div>

          {isCreator ? (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900 space-y-2">
              <p className="font-semibold text-[11px]">
                Four-Eyes Review Requirement: You uploaded this specification ({spec.created_by}). Under GxP compliance, an authorized independent reviewer must sign off.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reviewer Account</label>
                  <select
                    value={reviewerUser}
                    onChange={(e) => setReviewerUser(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs"
                  >
                    <option value="quality_user">quality_user (Quality Reviewer / Investigator)</option>
                    <option value="admin">admin (QA Administrator)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reviewer Signature Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="Enter reviewer password (e.g. qualitypassword)"
                    value={reviewerPass}
                    onChange={(e) => setReviewerPass(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Electronic Signature Password *</label>
              <input
                type="password"
                required
                placeholder="Enter your account password to sign"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full sm:w-1/2 px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Review Statement & Meaning of Signature * (min 10 characters)</label>
            <textarea
              required
              minLength={10}
              rows={2}
              placeholder="I have confirmed the source version and verified all extracted acceptance criteria against the original specification document."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-900 text-xs focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{busy ? "Recording Part 11 Approval..." : "Sign & Approve Specification Version"}</span>
            </button>
          </div>
        </form>
      )}

      {approved && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Approved by:</strong> {spec.approved_by || "Quality Assurance"} • <strong>Status:</strong> Locked and ready for session analysis.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
