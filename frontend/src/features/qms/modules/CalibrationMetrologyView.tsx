import React, { useState, useEffect } from 'react';
import {
  Wrench, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, Activity
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const CalibrationMetrologyView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [calibrations, setCalibrations] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    equipment_name: 'HPLC-04 (Waters Alliance e2695)',
    equipment_code: 'WAT-HPLC-8821',
    service_provider: 'Waters Metrology Specialist',
    standard_traceability: 'NIST / NABL Traceable Flowmeter',
    as_found_status: 'Within Tolerance',
    as_left_status: 'Calibrated',
    oot_impact_assessment: 'All parameter deviations within +/- 0.5% tolerance. No impact to prior tests.',
    validity_days: 180
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchCalibrations = async () => {
    setLoading(true);
    try {
      const data = await api.getCalibrations();
      setCalibrations(data || []);
    } catch (err: any) {
      toast.error('Failed to load calibrations: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalibrations();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.recordCalibration(formData);
      toast.success('Calibration activity logged');
      setShowAddModal(false);
      fetchCalibrations();
    } catch (err: any) {
      toast.error('Failed to log calibration: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Calibration & Preventive Maintenance</h1>
            <p className="text-xs text-slate-500 font-medium">Instrument Metrology, As-Found / As-Left Tolerance Verification, and OOT Impact Assessment</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchCalibrations}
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
            <span>Log Calibration</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading calibration history...
          </div>
        ) : calibrations.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No calibration activities found.
          </div>
        ) : (
          calibrations.map((c) => (
            <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {c.cal_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{c.equipment_name} ({c.equipment_code})</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {c.status}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">As-Found Status:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.as_found_status}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">As-Left Status:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.as_left_status}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Traceability Standard:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.standard_traceability}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Next Due Date:</span>
                  <p className="font-semibold text-slate-800 mt-0.5 font-mono">{c.due_date}</p>
                </div>
              </div>

              {c.oot_impact_assessment && (
                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 leading-relaxed border border-slate-100">
                  <strong className="text-slate-800 font-semibold">OOT Impact Assessment: </strong>
                  {c.oot_impact_assessment}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Log Calibration Activity" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Record Metrology Calibration</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">Equipment / Instrument Name *</label>
                <input
                  type="text"
                  required
                  value={formData.equipment_name}
                  onChange={(e) => setFormData({ ...formData, equipment_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Equipment Code *</label>
                <input
                  type="text"
                  required
                  value={formData.equipment_code}
                  onChange={(e) => setFormData({ ...formData, equipment_code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">As-Found Status</label>
                  <select
                    value={formData.as_found_status}
                    onChange={(e) => setFormData({ ...formData, as_found_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Within Tolerance">Within Tolerance</option>
                    <option value="Out of Tolerance (OOT)">Out of Tolerance (OOT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Validity (Days)</label>
                  <input
                    type="number"
                    value={formData.validity_days}
                    onChange={(e) => setFormData({ ...formData, validity_days: parseInt(e.target.value) || 180 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">OOT Impact Assessment</label>
                <textarea
                  rows={2}
                  value={formData.oot_impact_assessment}
                  onChange={(e) => setFormData({ ...formData, oot_impact_assessment: e.target.value })}
                  placeholder="Evaluate impact on batches tested since previous calibration..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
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
                  {isSubmitting ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

