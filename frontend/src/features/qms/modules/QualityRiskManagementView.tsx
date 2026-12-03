import React, { useState, useEffect } from 'react';
import {
  ShieldAlert, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, ArrowRight, Activity
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const QualityRiskManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    title: '',
    process_or_system: 'Solid Oral Dosage Manufacturing',
    failure_mode: '',
    potential_effect: '',
    initial_severity: 8,
    initial_occurrence: 5,
    initial_detection: 4,
    risk_mitigation_plan: '',
    residual_severity: 4,
    residual_occurrence: 2,
    residual_detection: 2
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchAssessments = async () => {
    setLoading(true);
    try {
      const data = await api.getRiskAssessments();
      setAssessments(data || []);
    } catch (err: any) {
      toast.error('Failed to load risk assessments: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.failure_mode) {
      toast.warning('Title and failure mode are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.createRiskAssessment(formData);
      toast.success('ICH Q9 / FMEA Risk Assessment recorded');
      setShowAddModal(false);
      setFormData({
        title: '',
        process_or_system: 'Solid Oral Dosage Manufacturing',
        failure_mode: '',
        potential_effect: '',
        initial_severity: 8,
        initial_occurrence: 5,
        initial_detection: 4,
        risk_mitigation_plan: '',
        residual_severity: 4,
        residual_occurrence: 2,
        residual_detection: 2
      });
      fetchAssessments();
    } catch (err: any) {
      toast.error('Failed to save risk assessment: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Quality Risk Management (ICH Q9 / FMEA)</h1>
            <p className="text-xs text-slate-500 font-medium">Failure Modes and Effects Analysis (FMEA), Severity, Occurrence, Detection, and Initial vs Residual RPN</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchAssessments}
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
            <span>Create FMEA Risk</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading risk assessments...
          </div>
        ) : assessments.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No risk assessments found.
          </div>
        ) : (
          assessments.map((ra) => {
            const initialRpn = ra.initial_rpn || (ra.initial_severity * ra.initial_occurrence * ra.initial_detection);
            const residualRpn = ra.residual_rpn || (ra.residual_severity * ra.residual_occurrence * ra.residual_detection);
            const reduction = Math.round(((initialRpn - residualRpn) / initialRpn) * 100);

            return (
              <div key={ra.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                      {ra.risk_no}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{ra.title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {ra.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 font-medium">
                  Process / System: <strong className="text-slate-800">{ra.process_or_system}</strong>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 bg-red-50/50 rounded-xl border border-red-100">
                    <span className="text-red-700 font-bold">Failure Mode:</span>
                    <p className="text-slate-800 font-medium mt-1">{ra.failure_mode}</p>
                    <span className="text-slate-500 text-[11px] block mt-1">Effect: {ra.potential_effect}</span>
                  </div>

                  <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100">
                    <span className="text-emerald-700 font-bold">Mitigation Strategy:</span>
                    <p className="text-slate-800 font-medium mt-1">{ra.risk_mitigation_plan}</p>
                  </div>
                </div>

                {/* RPN Comparison Card */}
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Initial RPN</span>
                      <div className="text-lg font-mono font-bold text-red-600 mt-0.5">
                        {initialRpn} <span className="text-xs font-normal text-slate-500">(S:{ra.initial_severity} O:{ra.initial_occurrence} D:{ra.initial_detection})</span>
                      </div>
                    </div>

                    <ArrowRight className="w-5 h-5 text-slate-400" />

                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Residual RPN</span>
                      <div className="text-lg font-mono font-bold text-emerald-600 mt-0.5">
                        {residualRpn} <span className="text-xs font-normal text-slate-500">(S:{ra.residual_severity} O:{ra.residual_occurrence} D:{ra.residual_detection})</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Risk Reduction</span>
                    <div className="text-base font-bold text-emerald-700 mt-0.5">
                      -{reduction}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Create FMEA Risk" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">New ICH Q9 / FMEA Assessment</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">Assessment Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Granulation Moisture Risk Assessment"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Process / System</label>
                <input
                  type="text"
                  value={formData.process_or_system}
                  onChange={(e) => setFormData({ ...formData, process_or_system: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Failure Mode *</label>
                  <textarea
                    rows={2}
                    required
                    value={formData.failure_mode}
                    onChange={(e) => setFormData({ ...formData, failure_mode: e.target.value })}
                    placeholder="Potential failure..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Potential Effect</label>
                  <textarea
                    rows={2}
                    value={formData.potential_effect}
                    onChange={(e) => setFormData({ ...formData, potential_effect: e.target.value })}
                    placeholder="Effect on batch/CQA..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              {/* Severity, Occurrence, Detection */}
              <div>
                <span className="font-bold text-slate-800 block mb-1">Initial Scoring (1 - 10)</span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500">Severity (S)</label>
                    <input
                      type="number" min="1" max="10"
                      value={formData.initial_severity}
                      onChange={(e) => setFormData({ ...formData, initial_severity: parseInt(e.target.value) || 1 })}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Occurrence (O)</label>
                    <input
                      type="number" min="1" max="10"
                      value={formData.initial_occurrence}
                      onChange={(e) => setFormData({ ...formData, initial_occurrence: parseInt(e.target.value) || 1 })}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Detection (D)</label>
                    <input
                      type="number" min="1" max="10"
                      value={formData.initial_detection}
                      onChange={(e) => setFormData({ ...formData, initial_detection: parseInt(e.target.value) || 1 })}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Risk Mitigation Plan</label>
                <textarea
                  rows={2}
                  value={formData.risk_mitigation_plan}
                  onChange={(e) => setFormData({ ...formData, risk_mitigation_plan: e.target.value })}
                  placeholder="Controls and corrective barriers to reduce RPN..."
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
                  {isSubmitting ? 'Saving...' : 'Save Assessment'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

