import React, { useState, useEffect } from 'react';
import {
  Cpu, Plus, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, ArrowRight, Play, Check
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const EBMRExecutionView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [executions, setExecutions] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showStepModal, setShowStepModal] = useState<boolean>(false);

  // Step entry form for real-time validation testing
  const [stepData, setStepData] = useState({
    batch_no: 'PCM-2026-101',
    step_name: 'Rotary Tablet Compression',
    parameter_name: 'Tablet Core Weight',
    target_value: 100.0,
    min_tolerance: 99.7,
    max_tolerance: 100.3,
    actual_value: 100.5,
    unit: 'mg'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationResult, setValidationResult] = useState<any | null>(null);

  const fetchExecutions = async () => {
    setLoading(true);
    try {
      const data = await api.getEBMRExecutions();
      setExecutions(data || []);
    } catch (err: any) {
      toast.error('Failed to load eBMR executions: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExecutions();
  }, []);

  const handleStepValidation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await api.validateEBMRStep(stepData);
      setValidationResult(res);
      if (res.is_in_range) {
        toast.success(`Value ${stepData.actual_value} ${stepData.unit} is within range (${stepData.min_tolerance} - ${stepData.max_tolerance})`);
      } else {
        toast.error(`Value ${stepData.actual_value} ${stepData.unit} is OUT OF RANGE! Linked Deviation ${res.linked_deviation} generated.`);
      }
      fetchExecutions();
    } catch (err: any) {
      toast.error('Validation failed: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Electronic BMR (eBMR) Execution & Validation</h1>
            <p className="text-xs text-slate-500 font-medium">Real-Time Step Range Validation, Tolerance Enforcement (e.g. 99.7–100.3 mg), and Automatic Deviation Routing</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchExecutions}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => { setShowStepModal(true); setValidationResult(null); }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Execute & Validate Step</span>
          </button>
        </div>
      </div>

      {/* Specification Reference Alert */}
      <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl text-xs text-blue-900 leading-relaxed flex items-start gap-3">
        <div className="p-1.5 bg-blue-100 rounded-lg shrink-0 mt-0.5">
          <CheckCircle2 className="w-4 h-4 text-blue-700" />
        </div>
        <div>
          <strong className="font-bold">Configured Range Validation Rule:</strong>
          <span className="block mt-0.5 text-blue-800">
            Target: <strong>100.0 mg</strong> &bull; Allowed Range: <strong>99.7 – 100.3 mg</strong>.
            Measurements of 100.0 mg and 100.2 mg validate as <strong className="text-emerald-700">Within Range</strong>.
            A measurement of 100.5 mg flags an <strong className="text-red-700">Out of Range Exception</strong> and triggers an automated Deviation record.
          </span>
        </div>
      </div>

      {/* Executions Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading executed eBMR batches...
          </div>
        ) : executions.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No eBMR batch executions logged yet.
          </div>
        ) : (
          executions.map((e) => (
            <div key={e.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {e.execution_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{e.product_name} &bull; Batch: <strong className="font-mono text-blue-700">{e.batch_no}</strong></h3>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  e.status === 'Completed'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {e.status}
                </span>
              </div>

              {/* Steps table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Step ID & Name</th>
                      <th className="py-2.5 px-3">Parameter</th>
                      <th className="py-2.5 px-3">Target</th>
                      <th className="py-2.5 px-3">Allowed Tolerance</th>
                      <th className="py-2.5 px-3">Actual Value</th>
                      <th className="py-2.5 px-3 text-right">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(e.steps || []).map((s: any, idx: number) => {
                      const isPass = s.validation_result === 'Within Range';
                      return (
                        <tr key={idx} className={isPass ? 'hover:bg-slate-50/50' : 'bg-red-50/30'}>
                          <td className="py-2.5 px-3">
                            <span className="font-mono font-bold text-slate-700 mr-1.5">{s.step_id}</span>
                            <span className="font-semibold text-slate-900">{s.step_name}</span>
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-700">{s.parameter_name}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{s.target_value} {s.unit}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{s.min_tolerance} - {s.max_tolerance} {s.unit}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{s.actual_value} {s.unit}</td>
                          <td className="py-2.5 px-3 text-right">
                            {isPass ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Within Range (PASS)
                              </span>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                  Out of Range (EXCEPTION)
                                </span>
                                {s.linked_deviation_id && (
                                  <button
                                    onClick={() => onNavigateTab?.('qms-deviations')}
                                    className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                                  >
                                    Linked: {s.linked_deviation_id} &rarr;
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Step Validation Modal */}
      {showStepModal && (
        <ModalOverlay label="Execute and Validate eBMR Step" onClose={() => setShowStepModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Execute Step & Validate Range</h3>
              </div>
              <button
                onClick={() => setShowStepModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStepValidation} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Batch Number</label>
                  <input
                    type="text"
                    value={stepData.batch_no}
                    onChange={(e) => setStepData({ ...stepData, batch_no: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Step Name</label>
                  <input
                    type="text"
                    value={stepData.step_name}
                    onChange={(e) => setStepData({ ...stepData, step_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Parameter Name</label>
                <input
                  type="text"
                  value={stepData.parameter_name}
                  onChange={(e) => setStepData({ ...stepData, parameter_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500">Target Value</label>
                  <input
                    type="number"
                    step="any"
                    value={stepData.target_value}
                    onChange={(e) => setStepData({ ...stepData, target_value: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Min Allowed</label>
                  <input
                    type="number"
                    step="any"
                    value={stepData.min_tolerance}
                    onChange={(e) => setStepData({ ...stepData, min_tolerance: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500">Max Allowed</label>
                  <input
                    type="number"
                    step="any"
                    value={stepData.max_tolerance}
                    onChange={(e) => setStepData({ ...stepData, max_tolerance: parseFloat(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 font-bold"
                  />
                </div>
              </div>

              {/* Actual Measured Value */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <label className="block text-slate-800 font-bold mb-1">Operator Actual Measured Value ({stepData.unit}) *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={stepData.actual_value}
                  onChange={(e) => setStepData({ ...stepData, actual_value: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono font-bold text-base text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Try entering 100.0 or 100.2 (Pass) versus 100.5 (Triggers Exception).
                </span>
              </div>

              {/* Validation Result Box */}
              {validationResult && (
                <div className={`p-3 rounded-xl border text-xs ${
                  validationResult.is_in_range
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}>
                  <div className="font-bold">{validationResult.validation_result}</div>
                  <div className="mt-0.5">{validationResult.message}</div>
                  {validationResult.linked_deviation && (
                    <div className="mt-1 font-mono font-bold">Deviation Created: {validationResult.linked_deviation}</div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowStepModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Evaluating...' : 'Evaluate Step'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
