import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle,
  ShieldAlert,
  Search,
  Filter,
  ArrowRight,
  FileText,
  User,
  CheckSquare,
  Shield,
  X
} from 'lucide-react';
import { api } from '../../lib/api';
import { toast } from '../../lib/notifications';

export const SLAEffectivenessView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [extensions, setExtensions] = useState<any[]>([]);
  const [overdueEvents, setOverdueEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Extension Review Modal State
  const [selectedExt, setSelectedExt] = useState<any | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.getExtensions(),
      api.getQualityEvents({ is_overdue: true, page_size: 50 })
    ])
      .then(([extRes, ovRes]) => {
        setExtensions(extRes || []);
        setOverdueEvents(ovRes.items || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading SLA data:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReviewExtension = async () => {
    if (!selectedExt || !comments) {
      toast.warning('Please enter mandatory review justification comments.');
      return;
    }
    try {
      setSubmitting(true);
      await api.reviewExtension(selectedExt.id, {
        decision,
        comments
      });
      setSubmitting(false);
      setSelectedExt(null);
      setComments('');
      toast.success(`Extension request ${decision.toLowerCase()} successfully.`);
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error updating extension: ' + err.message);
    }
  };

  const pendingExtensions = extensions.filter(e => e.status === 'PENDING');

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">SLA & Due Date Governance</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              CDSCO Schedule M & Part 11 Timelines
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Formal SLA tracking, audit-trailed extension requests & electronic QA approval queue pursuant to regulatory timeliness standards
          </p>
        </div>
      </div>

      {/* 2. Top SLA Threshold Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <div className="flex items-center justify-between text-red-600 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Critical Excursions</span>
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-red-600 font-mono">15 Days SLA</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Requires immediate QA notification within 24h</p>
        </div>

        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Major Excursions</span>
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-amber-700 font-mono">30 Days SLA</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Phase I/II root cause investigation window</p>
        </div>

        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <div className="flex items-center justify-between text-blue-600 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Minor Excursions</span>
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-blue-700 font-mono">45 Days SLA</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Internal procedural or documentation review</p>
        </div>

        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <div className="flex items-center justify-between text-blue-700 mb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Pending Extensions</span>
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono">{pendingExtensions.length} Requests</div>
          <p className="text-[11px] text-slate-500 mt-0.5">Awaiting QA Director review & signoff</p>
        </div>
      </div>

      {/* 3. Due Date Extension Requests Queue */}
      <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Due Date Extension Queue ({extensions.length})</h3>
            <p className="text-[11px] text-slate-500">Requires formal justification category and electronic QA review</p>
          </div>
          {pendingExtensions.length > 0 && (
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 font-mono">
              {pendingExtensions.length} Actions Required
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3.5">Extension #</th>
                <th className="py-2.5 px-3">Record Type</th>
                <th className="py-2.5 px-3">Record #</th>
                <th className="py-2.5 px-3">Current Due</th>
                <th className="py-2.5 px-3">Requested Due</th>
                <th className="py-2.5 px-3">Days</th>
                <th className="py-2.5 px-3">Justification Category</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {extensions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No extension requests pending or logged.
                  </td>
                </tr>
              ) : (
                extensions.map((ext) => (
                  <tr key={ext.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{ext.extension_no}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{ext.record_type}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{ext.record_no}</td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{ext.current_due_date}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 font-mono text-[11px]">{ext.requested_due_date}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                        +{ext.extension_days}d
                      </span>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate text-slate-700">{ext.justification_category}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        ext.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                        ext.status === 'REJECTED' ? 'bg-red-50 text-red-700 border-red-200' :
                        'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {ext.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {ext.status === 'PENDING' ? (
                        <button
                          onClick={() => setSelectedExt(ext)}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
                        >
                          Review Request →
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Active Overdue Excursions Escalation Table */}
      <div className="bg-white rounded-md border border-red-200 shadow-2xs overflow-hidden">
        <div className="p-3 border-b border-red-100 bg-red-50/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
            <h3 className="text-xs font-bold text-red-900 uppercase tracking-wider">Active Overdue Excursions ({overdueEvents.length})</h3>
          </div>
          <span className="text-[11px] text-red-700 font-semibold font-mono">Regulatory Audit Priority</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3.5">Event #</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Reported</th>
                <th className="py-2.5 px-3">Target Due</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {overdueEvents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Zero overdue quality events. All GxP milestones are currently within regulatory SLAs.
                  </td>
                </tr>
              ) : (
                overdueEvents.map((ov) => (
                  <tr key={ov.id} className="hover:bg-red-50/20 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-red-700">{ov.event_no}</td>
                    <td className="py-2.5 px-3">{ov.event_type}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{ov.title}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                        {ov.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">{ov.department}</td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{ov.reported_date}</td>
                    <td className="py-2.5 px-3 text-red-600 font-bold font-mono text-[11px]">{ov.target_due_date}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        {ov.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Extension Modal */}
      {selectedExt && (
        <ModalOverlay label="Review Extension Request" onClose={() => setSelectedExt(null)}>
          <div className="bg-white rounded-md shadow-xl max-w-md w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase">Review Extension Request</h3>
                <p className="text-[10px] text-slate-500 font-mono">{selectedExt.extension_no} ({selectedExt.record_no})</p>
              </div>
              <button
                onClick={() => setSelectedExt(null)}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 rounded border border-slate-200 space-y-1">
                <span className="text-[10px] font-semibold text-slate-500 uppercase block">Investigator Justification</span>
                <p className="text-slate-800">{selectedExt.detailed_reason}</p>
                <div className="flex justify-between pt-1 text-[11px] text-slate-500">
                  <span>Current: <strong>{selectedExt.current_due_date}</strong></span>
                  <span>Requested: <strong className="text-blue-700">{selectedExt.requested_due_date}</strong> (+{selectedExt.extension_days}d)</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">QA Review Decision *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDecision('APPROVED')}
                    className={`p-2 rounded border text-center font-semibold text-xs transition-colors cursor-pointer ${
                      decision === 'APPROVED' ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-2xs' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Approve Extension
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecision('REJECTED')}
                    className={`p-2 rounded border text-center font-semibold text-xs transition-colors cursor-pointer ${
                      decision === 'REJECTED' ? 'bg-red-50 text-red-800 border-red-400 shadow-2xs' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Reject Extension
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">21 CFR Part 11 Electronic Signature Comments *</label>
                <textarea
                  rows={2}
                  required
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Enter regulatory rationale for approving or rejecting due date extension..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-200">
              <button
                onClick={() => setSelectedExt(null)}
                className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                onClick={handleReviewExtension}
                disabled={submitting || !comments}
                className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded text-xs font-semibold shadow-2xs cursor-pointer"
              >
                {submitting ? 'Signing...' : 'Sign & Complete Review'}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

    </div>
  );
};
