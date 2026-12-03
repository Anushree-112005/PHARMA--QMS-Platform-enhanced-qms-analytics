import React, { useState, useEffect } from 'react';
import {
  FileBadge, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, Landmark
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const RegulatoryCommitmentsView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [commitments, setCommitments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    product_name: 'Paracetamol Tablet 500 mg',
    market: 'India (CDSCO)',
    authority: 'CDSCO',
    source_document: 'Manufacturing License Renewal Form 25',
    commitment_text: '',
    filing_type: 'Annual Report',
    due_date: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchCommitments = async () => {
    setLoading(true);
    try {
      const data = await api.getRegulatoryCommitments(statusFilter);
      setCommitments(data || []);
    } catch (err: any) {
      toast.error('Failed to load commitments: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommitments();
  }, [statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.commitment_text) {
      toast.warning('Commitment text is required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.createRegulatoryCommitment(formData);
      toast.success('Regulatory commitment recorded');
      setShowAddModal(false);
      setFormData({
        product_name: 'Paracetamol Tablet 500 mg',
        market: 'India (CDSCO)',
        authority: 'CDSCO',
        source_document: 'Manufacturing License Renewal Form 25',
        commitment_text: '',
        filing_type: 'Annual Report',
        due_date: ''
      });
      fetchCommitments();
    } catch (err: any) {
      toast.error('Failed to save commitment: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Regulatory Affairs & Commitments</h1>
            <p className="text-xs text-slate-500 font-medium">Regulatory Authority Commitments, Change-Filing Impact (CBE-30, PAS, Annual Report), and Deadline Compliance</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchCommitments}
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
            <span>Add Commitment</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading regulatory commitments...
          </div>
        ) : commitments.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No regulatory commitments recorded.
          </div>
        ) : (
          commitments.map((c) => (
            <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {c.commitment_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{c.product_name} &bull; {c.market}</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    Filing: {c.filing_type}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  c.status === 'FULFILLED'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {c.status}
                </span>
              </div>

              <div className="text-xs text-slate-600">
                <strong className="text-slate-800 font-semibold">Source: </strong>
                {c.source_document}
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-800 leading-relaxed border border-slate-100">
                <strong className="text-slate-900 font-bold block mb-0.5">Commitment Requirement:</strong>
                {c.commitment_text}
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                <span>Owner: <strong className="text-slate-700">{c.owner}</strong></span>
                <span>Due Date: <strong className="font-mono text-slate-800">{c.due_date}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Add Commitment" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Add Regulatory Commitment</h3>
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
                  <label className="block text-slate-700 font-semibold mb-1">Product</label>
                  <input
                    type="text"
                    value={formData.product_name}
                    onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Market</label>
                  <select
                    value={formData.market}
                    onChange={(e) => setFormData({ ...formData, market: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    <option value="India (CDSCO)">India (CDSCO)</option>
                    <option value="US (FDA)">US (FDA)</option>
                    <option value="EU (EMA)">EU (EMA)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Source Regulatory Document</label>
                <input
                  type="text"
                  value={formData.source_document}
                  onChange={(e) => setFormData({ ...formData, source_document: e.target.value })}
                  placeholder="e.g. Schedule M Inspection Notice"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Commitment Requirement *</label>
                <textarea
                  rows={2}
                  required
                  value={formData.commitment_text}
                  onChange={(e) => setFormData({ ...formData, commitment_text: e.target.value })}
                  placeholder="Specific regulatory commitment text..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Filing Impact</label>
                  <select
                    value={formData.filing_type}
                    onChange={(e) => setFormData({ ...formData, filing_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="None">None</option>
                    <option value="Annual Report">Annual Report</option>
                    <option value="CBE-30">CBE-30</option>
                    <option value="PAS">Prior Approval Supplement (PAS)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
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
                  {isSubmitting ? 'Saving...' : 'Save Commitment'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
