import React, { useState, useEffect } from 'react';
import {
  AlertOctagon, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, ShieldAlert, Archive, Undo2
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const ComplaintsAndRecallsView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [recalls, setRecalls] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'complaints' | 'recalls'>('complaints');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  // New Complaint Form
  const [formData, setFormData] = useState({
    product_name: 'Paracetamol Tablet 500 mg',
    batch_no: 'PCM-2026-101',
    complainant: '',
    complainant_type: 'Hospital / Pharmacy',
    defect_category: 'Physical Defect',
    severity: 'Major',
    health_hazard_risk: 'Class III',
    recall_recommended: false
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cData, rData] = await Promise.all([
        api.getMarketComplaints(),
        api.getRecalls()
      ]);
      setComplaints(cData || []);
      setRecalls(rData || []);
    } catch (err: any) {
      toast.error('Failed to load complaints/recalls: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.complainant) {
      toast.warning('Complainant name is required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.registerMarketComplaint(formData);
      toast.success('Market complaint registered successfully');
      setShowAddModal(false);
      setFormData({
        product_name: 'Paracetamol Tablet 500 mg',
        batch_no: 'PCM-2026-101',
        complainant: '',
        complainant_type: 'Hospital / Pharmacy',
        defect_category: 'Physical Defect',
        severity: 'Major',
        health_hazard_risk: 'Class III',
        recall_recommended: false
      });
      fetchData();
    } catch (err: any) {
      toast.error('Failed to register complaint: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-red-50 text-red-600 rounded-xl border border-red-100">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Market Complaints & Product Recall</h1>
            <p className="text-xs text-slate-500 font-medium">Customer Quality Complaint Intake, Health Hazard Risk Triage, and Mock Recall Reconciliation</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchData}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Market Complaint</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('complaints')}
          className={`px-5 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition-colors ${
            activeTab === 'complaints'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Market Complaints ({complaints.length})
        </button>
        <button
          onClick={() => setActiveTab('recalls')}
          className={`px-5 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition-colors ${
            activeTab === 'recalls'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Recalls & Mock Recalls ({recalls.length})
        </button>
      </div>

      {activeTab === 'complaints' ? (
        <div className="space-y-4">
          {complaints.map((c) => (
            <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
                    {c.complaint_no}
                  </span>
                  <span className="font-bold text-sm text-slate-900">{c.product_name}</span>
                  {c.batch_no && (
                    <span className="font-mono text-xs font-medium text-slate-500">Batch: {c.batch_no}</span>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  {c.status}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Complainant:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.complainant} ({c.complainant_type})</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Defect Category:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.defect_category}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Health Hazard Risk:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.health_hazard_risk}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Investigation Due:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{c.investigation_due_date}</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  onClick={() => onNavigateTab?.('qms-investigations')}
                  className="px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all cursor-pointer"
                >
                  Initiate Investigation &rarr;
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {recalls.map((r) => (
            <div key={r.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
                    {r.recall_no}
                  </span>
                  <span className="font-bold text-sm text-slate-900">{r.product_name} ({r.recall_classification})</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {r.status}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium">Units Distributed:</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 font-mono">{r.units_distributed.toLocaleString()} units</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium">Units Recovered:</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 font-mono">{r.units_recovered.toLocaleString()} units</p>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                  <span className="text-emerald-700 font-medium">Reconciliation Recovery Rate:</span>
                  <p className="text-base font-bold text-emerald-800 mt-0.5 font-mono">{r.recovery_percentage}%</p>
                </div>
              </div>

              {r.closure_summary && (
                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-800 font-semibold">Summary: </strong>
                  {r.closure_summary}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Complaint Modal */}
      {showAddModal && (
        <ModalOverlay label="Log Market Complaint" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-red-600" />
                <h3 className="text-sm font-bold text-slate-900">Log Market Quality Complaint</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateComplaint} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Complainant Name / Institution *</label>
                <input
                  type="text"
                  required
                  value={formData.complainant}
                  onChange={(e) => setFormData({ ...formData, complainant: e.target.value })}
                  placeholder="e.g. Apollo Hospital Pharmacy"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Product</label>
                  <input
                    type="text"
                    value={formData.product_name}
                    onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Batch Number</label>
                  <input
                    type="text"
                    value={formData.batch_no}
                    onChange={(e) => setFormData({ ...formData, batch_no: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Defect Category</label>
                  <select
                    value={formData.defect_category}
                    onChange={(e) => setFormData({ ...formData, defect_category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Physical Defect">Physical Defect</option>
                    <option value="Packaging / Labeling">Packaging / Labeling</option>
                    <option value="Efficacy / Potency">Efficacy / Potency</option>
                    <option value="Foreign Matter">Foreign Matter</option>
                    <option value="Adverse Reaction">Adverse Reaction</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Hazard Risk</label>
                  <select
                    value={formData.health_hazard_risk}
                    onChange={(e) => setFormData({ ...formData, health_hazard_risk: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="Class III">Class III (Low)</option>
                    <option value="Class II">Class II (Reversible)</option>
                    <option value="Class I">Class I (Life-Threatening)</option>
                  </select>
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
                  className="px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Logging...' : 'Register Complaint'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

