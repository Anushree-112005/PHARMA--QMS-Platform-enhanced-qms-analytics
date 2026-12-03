import React, { useState, useEffect } from 'react';
import {
  Wind, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, ShieldAlert, Droplets, Activity
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const EnvironmentalMonitoringView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [readings, setReadings] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [gradeFilter, setGradeFilter] = useState<string>('ALL');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    point_id: 'EM-LAF-02',
    cleanroom_grade: 'Grade A',
    area_name: 'Aseptic Filling Line 1',
    sampling_type: 'Non-Viable Particulate (>=0.5µm)',
    reading_value: 14.0,
    unit: 'particles/m3',
    alert_limit: 20.0,
    action_limit: 3520.0
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchReadings = async () => {
    setLoading(true);
    try {
      const data = await api.getEnvironmentalReadings(gradeFilter);
      setReadings(data || []);
    } catch (err: any) {
      toast.error('Failed to load environmental readings: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReadings();
  }, [gradeFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.logEnvironmentalReading(formData);
      toast.success('Environmental reading logged successfully');
      setShowAddModal(false);
      fetchReadings();
    } catch (err: any) {
      toast.error('Failed to log reading: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <Wind className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Environmental & Utility Monitoring</h1>
            <p className="text-xs text-slate-500 font-medium">Cleanroom Classification (Grade A/B/C/D), Viable & Non-Viable Particulates, and WFI Loop Monitoring</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchReadings}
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
            <span>Log Reading</span>
          </button>
        </div>
      </div>

      {/* Grade Selector */}
      <div className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
        <span className="font-bold text-slate-600 mr-2">Cleanroom Grade:</span>
        {['ALL', 'Grade A', 'Grade B', 'Grade C', 'Grade D', 'Utility Loop'].map((g) => (
          <button
            key={g}
            onClick={() => setGradeFilter(g)}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              gradeFilter === g
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Grid of Points */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            Loading monitoring stations...
          </div>
        ) : readings.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            No readings found for selected grade.
          </div>
        ) : (
          readings.map((r) => (
            <div key={r.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {r.point_id}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{r.cleanroom_grade}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  r.status === 'NORMAL'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {r.status}
                </span>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-800">{r.area_name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{r.sampling_type}</div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Observed Reading</span>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {r.reading_value.toLocaleString()} <span className="text-xs font-normal text-slate-500">{r.unit}</span>
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-500 space-y-0.5">
                  <div>Alert: <strong className="text-slate-700">{r.alert_limit}</strong></div>
                  <div>Action: <strong className="text-red-600">{r.action_limit}</strong></div>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 pt-1 flex items-center justify-between">
                <span>Sampling Date: {r.reading_date ? new Date(r.reading_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
                <span className="font-medium text-emerald-600">Continuous Monitoring</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Log Environmental Reading" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Wind className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Record Environmental Sampling</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Point ID *</label>
                  <input
                    type="text"
                    required
                    value={formData.point_id}
                    onChange={(e) => setFormData({ ...formData, point_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cleanroom Grade</label>
                  <select
                    value={formData.cleanroom_grade}
                    onChange={(e) => setFormData({ ...formData, cleanroom_grade: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="Grade A">Grade A</option>
                    <option value="Grade B">Grade B</option>
                    <option value="Grade C">Grade C</option>
                    <option value="Grade D">Grade D</option>
                    <option value="Utility Loop">Utility Loop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Area Name</label>
                <input
                  type="text"
                  value={formData.area_name}
                  onChange={(e) => setFormData({ ...formData, area_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Reading Value *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.reading_value}
                    onChange={(e) => setFormData({ ...formData, reading_value: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Unit</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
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
                  {isSubmitting ? 'Saving...' : 'Save Reading'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

