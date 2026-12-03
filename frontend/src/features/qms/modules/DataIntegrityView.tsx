import React, { useState, useEffect } from 'react';
import {
  FileKey, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, ShieldCheck
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const DataIntegrityView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    system_name: 'Empower 3 CDS (QC HPLC Network)',
    frequency: 'Weekly',
    sample_rationale: '100% review of chromatographic injection sequences and audit logs',
    findings_detail: 'No unauthorized manual integrations or baseline manipulations detected.'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const data = await api.getDataIntegrityReviews();
      setReviews(data || []);
    } catch (err: any) {
      toast.error('Failed to load data integrity reviews: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createDataIntegrityReview(formData);
      toast.success('Data integrity review recorded');
      setShowAddModal(false);
      fetchReviews();
    } catch (err: any) {
      toast.error('Failed to log review: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <FileKey className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Data Integrity Governance & Audit Trail Review</h1>
            <p className="text-xs text-slate-500 font-medium">ALCOA+ Compliance, Computerized System Audit Trail Reviews (Empower 3 CDS, LIMS, MES), and Electronic Records Verification</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchReviews}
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
            <span>Record DI Review</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading data integrity reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No data integrity reviews found.
          </div>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {r.review_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{r.system_name} ({r.frequency})</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {r.status}
                </span>
              </div>

              <div className="text-xs text-slate-600">
                <strong className="text-slate-800 font-semibold">Sampling Rationale: </strong>
                {r.sample_rationale}
              </div>

              <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-xs">
                <strong className="text-emerald-900 font-bold block mb-0.5">Findings & Verification:</strong>
                <p className="text-emerald-800">{r.findings_detail}</p>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-100">
                <span>DI Officer: <strong className="text-slate-700">{r.reviewer}</strong></span>
                <span>QA Signoff: <strong className="text-slate-700">{r.qa_signoff || 'QA Lead'}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Log Data Integrity Review" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <FileKey className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Record Audit Trail Review</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">System / Application *</label>
                <input
                  type="text"
                  required
                  value={formData.system_name}
                  onChange={(e) => setFormData({ ...formData, system_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Review Frequency</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Batch-wise">Batch-wise</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Sample Selection Rationale</label>
                <textarea
                  rows={2}
                  value={formData.sample_rationale}
                  onChange={(e) => setFormData({ ...formData, sample_rationale: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Findings Details</label>
                <textarea
                  rows={2}
                  value={formData.findings_detail}
                  onChange={(e) => setFormData({ ...formData, findings_detail: e.target.value })}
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
                  {isSubmitting ? 'Saving...' : 'Save DI Review'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

