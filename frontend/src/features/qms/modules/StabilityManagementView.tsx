import React, { useState, useEffect } from 'react';
import {
  ThermometerSnowflake, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, Layers
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const StabilityManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [studies, setStudies] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    product_name: 'Paracetamol Tablet 500 mg',
    batch_no: 'PCM-2026-101',
    study_type: 'Long Term (25°C/60% RH)',
    chamber_id: 'Chamber ST-02 (25°C ± 2°C / 60% RH ± 5%)',
    planned_duration_months: 24
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchStudies = async () => {
    setLoading(true);
    try {
      const data = await api.getStabilityStudies();
      setStudies(data || []);
    } catch (err: any) {
      toast.error('Failed to load stability studies: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudies();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createStabilityStudy(formData);
      toast.success('Stability study protocol initiated');
      setShowAddModal(false);
      fetchStudies();
    } catch (err: any) {
      toast.error('Failed to initiate stability study: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
            <ThermometerSnowflake className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Stability Program Management</h1>
            <p className="text-xs text-slate-500 font-medium">ICH Stability Storage Chambers, Protocol Time Points (0M, 3M, 6M, 12M, 24M), and Sample Pull Verification</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchStudies}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Initiate Study</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading stability studies...
          </div>
        ) : studies.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No stability studies recorded.
          </div>
        ) : (
          studies.map((s) => (
            <div key={s.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {s.study_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{s.product_name} &bull; Batch: {s.batch_no}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {s.status}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Condition & Chamber:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{s.study_type} ({s.chamber_id})</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Study Start Date:</span>
                  <p className="font-semibold text-slate-800 mt-0.5 font-mono">{s.start_date}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Lead Analyst:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{s.lead_analyst}</p>
                </div>
              </div>

              {/* Timepoints Timeline */}
              <div>
                <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">Time Points & Pull Schedule:</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {(s.time_points || []).map((tp: any, idx: number) => {
                    const isDone = tp.status === 'COMPLETED';
                    const isInProg = tp.status === 'IN_PROGRESS';
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          isDone
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                            : isInProg
                            ? 'bg-amber-50/70 border-amber-200 text-amber-800'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="font-bold text-xs">{tp.point}</div>
                        <div className="text-[10px] font-mono mt-0.5">{tp.due_date || 'TBD'}</div>
                        <div className="text-[9px] font-semibold mt-1">
                          {isDone ? 'Completed' : isInProg ? 'In Testing' : 'Scheduled'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Initiate Stability Study" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ThermometerSnowflake className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Initiate Stability Protocol</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.product_name}
                  onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Batch Number *</label>
                <input
                  type="text"
                  required
                  value={formData.batch_no}
                  onChange={(e) => setFormData({ ...formData, batch_no: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Storage Condition</label>
                <select
                  value={formData.study_type}
                  onChange={(e) => setFormData({ ...formData, study_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Long Term (25°C/60% RH)">Long Term (25°C ± 2°C / 60% RH ± 5%)</option>
                  <option value="Intermediate (30°C/65% RH)">Intermediate (30°C ± 2°C / 65% RH ± 5%)</option>
                  <option value="Accelerated (40°C/75% RH)">Accelerated (40°C ± 2°C / 75% RH ± 5%)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Initiating...' : 'Start Study'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

