import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, ExternalLink
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const AuditInspectionView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [audits, setAudits] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    title: '',
    audit_type: 'Internal QMS',
    scope: '',
    lead_auditor: 'Dr. Rajiv Sharma',
    auditee_department: 'Quality Assurance',
    scheduled_start_date: '',
    scheduled_end_date: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchAudits = async () => {
    setLoading(true);
    try {
      const data = await api.getAudits(typeFilter);
      setAudits(data || []);
    } catch (err: any) {
      toast.error('Failed to load audits: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudits();
  }, [typeFilter]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.scope) {
      toast.warning('Audit title and scope are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.scheduleAudit(formData);
      toast.success('Audit scheduled successfully');
      setShowScheduleModal(false);
      setFormData({
        title: '',
        audit_type: 'Internal QMS',
        scope: '',
        lead_auditor: 'Dr. Rajiv Sharma',
        auditee_department: 'Quality Assurance',
        scheduled_start_date: '',
        scheduled_end_date: ''
      });
      fetchAudits();
    } catch (err: any) {
      toast.error('Failed to schedule audit: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Audit & Inspection Management</h1>
            <p className="text-xs text-slate-500 font-medium">Internal Audits, Vendor Audits, and CDSCO / USFDA Regulatory Inspections</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchAudits}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Audit</span>
          </button>
        </div>
      </div>

      {/* Audits List */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading audit records...
          </div>
        ) : audits.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No audits recorded.
          </div>
        ) : (
          audits.map((a) => (
            <div key={a.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {a.audit_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    a.status === 'Closed'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {a.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Audit Type:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{a.audit_type}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Lead Auditor:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{a.lead_auditor}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Timeline:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{a.scheduled_start_date} to {a.scheduled_end_date}</p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 leading-relaxed">
                <strong className="text-slate-800 font-semibold">Scope: </strong>
                {a.scope}
              </div>

              {/* Observations */}
              {(a.observations || []).length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">Findings & Observations:</h4>
                  <div className="space-y-1.5">
                    {(a.observations || []).map((obs: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-2.5 bg-amber-50/50 rounded-lg border border-amber-200 text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.2 rounded-md font-bold text-[10px] ${
                            obs.severity === 'Major' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {obs.severity}
                          </span>
                          <span className="text-slate-800 font-medium">{obs.finding}</span>
                        </div>
                        {obs.capa_linked && (
                          <button
                            onClick={() => onNavigateTab?.('qms-capas')}
                            className="text-blue-600 font-bold hover:underline cursor-pointer flex items-center gap-1 text-[11px]"
                          >
                            <span>{obs.capa_linked}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Schedule Modal */}
      {showScheduleModal && (
        <ModalOverlay label="Schedule Audit" onClose={() => setShowScheduleModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Schedule GMP Audit or Inspection</h3>
              </div>
              <button
                onClick={() => setShowScheduleModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSchedule} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Audit Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Scheduled Schedule M Self-Inspection"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Audit Type</label>
                <select
                  value={formData.audit_type}
                  onChange={(e) => setFormData({ ...formData, audit_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Internal QMS">Internal QMS Self-Inspection</option>
                  <option value="Supplier / Vendor">Supplier / Vendor Audit</option>
                  <option value="Regulatory Inspection (CDSCO / USFDA / WHO)">Regulatory Inspection (CDSCO / USFDA / WHO)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Scope *</label>
                <textarea
                  rows={2}
                  required
                  value={formData.scope}
                  onChange={(e) => setFormData({ ...formData, scope: e.target.value })}
                  placeholder="Detailed inspection scope..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    value={formData.scheduled_start_date}
                    onChange={(e) => setFormData({ ...formData, scheduled_start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">End Date</label>
                  <input
                    type="date"
                    value={formData.scheduled_end_date}
                    onChange={(e) => setFormData({ ...formData, scheduled_end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Scheduling...' : 'Save Audit'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

