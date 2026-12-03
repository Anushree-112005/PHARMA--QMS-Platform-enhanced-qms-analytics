import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  UserCheck,
  FileText
} from 'lucide-react';
import { StatusChip } from '../../components/shared/StatusChip';
import { ApprovalModal } from '../../components/shared/ApprovalModal';
import { api } from '../../lib/api';

interface ApprovalsViewProps {
  onRefreshCount?: () => void;
}

export const ApprovalsView: React.FC<ApprovalsViewProps> = ({ onRefreshCount }) => {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedRec, setSelectedRec] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadData = () => {
    api.getRecommendations().then(data => {
      setRecommendations(data);
      if (onRefreshCount) onRefreshCount();
    }).catch(console.error);

    api.getAuditTrail().then(data => setAuditLogs(data)).catch(console.error);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleConfirmDecision = async (decision: 'APPROVED' | 'REJECTED', reason: string) => {
    if (!selectedRec) return;
    await api.decideRecommendation(selectedRec.id, decision, reason);
    loadData();
  };

  const pendingRecs = recommendations.filter(r => r.status === 'PENDING');
  const decidedRecs = recommendations.filter(r => r.status !== 'PENDING');

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="pb-2 border-b border-hairline">
        <div className="eyebrow-label">Governance & Compliance</div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          21 CFR Part 11 Human Approval Queue
        </h1>
        <p className="text-xs text-slate-500">
          All autonomous AI recommendations require authorized electronic signature before execution.
        </p>
      </div>

      {/* Pending Queue */}
      <div className="bg-white rounded-xl border border-hairline p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Pending Decision Queue</h2>
            <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-bold text-[11px] flex items-center justify-center">
              {pendingRecs.length}
            </span>
          </div>
          <span className="text-xs text-slate-500 font-mono">Signatory Role Required: Quality or Admin</span>
        </div>

        {pendingRecs.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
            No actions currently pending approval. All recommended drafts processed.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRecs.map((rec) => (
              <div key={rec.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-brand-700 uppercase tracking-wider text-[10px] bg-brand-50 px-2 py-0.5 rounded">
                      {rec.category}
                    </span>
                    <span className="font-bold text-slate-900 text-sm">{rec.title}</span>
                  </div>
                  <p className="text-slate-600 max-w-2xl">{rec.proposed_action}</p>
                  <div className="text-[11px] text-slate-400 font-mono">
                    Proposed by: {rec.agent_name} · Confidence: {(rec.confidence * 100).toFixed(0)}%
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedRec(rec);
                    setIsModalOpen(true);
                  }}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg shadow-sm whitespace-nowrap self-start sm:self-auto transition-all"
                >
                  Electronically Sign →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Signed History & Part 11 Audit Trail */}
      <div className="bg-white rounded-xl border border-hairline p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Signed Electronic Records & Audit Trail (Append-Only)</h2>
          <span className="text-xs font-mono text-slate-500">Immutable Audit Log</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 uppercase font-semibold text-[11px]">
                <th className="py-2.5 px-4">Action / Event</th>
                <th className="py-2.5 px-4">Signatory User</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">GxP Stated Reason</th>
                <th className="py-2.5 px-4">Timestamp (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {auditLogs.slice(0, 10).map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 font-mono">
                  <td className="py-2.5 px-4 font-bold text-slate-900">{log.action}</td>
                  <td className="py-2.5 px-4 text-brand-700 font-semibold">{log.performed_by}</td>
                  <td className="py-2.5 px-4 text-slate-600">{log.user_role}</td>
                  <td className="py-2.5 px-4 text-slate-600 font-sans max-w-sm truncate">{log.reason}</td>
                  <td className="py-2.5 px-4 text-slate-400 text-[11px]">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {selectedRec && (
        <ApprovalModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          recId={selectedRec.id}
          recTitle={selectedRec.title}
          recAction={selectedRec.proposed_action}
          onConfirm={handleConfirmDecision}
        />
      )}
    </div>
  );
};
