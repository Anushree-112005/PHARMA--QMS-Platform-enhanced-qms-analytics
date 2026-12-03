import React, { useState, useEffect } from 'react';
import {
  Users2, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, ListChecks
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const ManagementReviewView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    title: 'Executive Pharmaceutical Quality System Review',
    chairperson: 'Dr. Rajiv Sharma (QA Head)',
    executive_decisions: 'Approved capital equipment procurement and scheduled Schedule M internal audits.'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      const data = await api.getManagementReviews();
      setMeetings(data || []);
    } catch (err: any) {
      toast.error('Failed to load management reviews: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeetings();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.createManagementReview(formData);
      toast.success('Management review meeting recorded');
      setShowAddModal(false);
      fetchMeetings();
    } catch (err: any) {
      toast.error('Failed to save meeting: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Users2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Executive Management Review (ICH Q10)</h1>
            <p className="text-xs text-slate-500 font-medium">Periodic Leadership Quality Review, KPI Evaluation, Resource Allocation, and Action Tracking</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchMeetings}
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
            <span>Record Meeting</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading management reviews...
          </div>
        ) : meetings.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No management review meetings found.
          </div>
        ) : (
          meetings.map((m) => (
            <div key={m.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {m.meeting_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{m.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {m.status}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Chairperson:</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{m.chairperson}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Date:</span>
                  <p className="font-semibold text-slate-800 mt-0.5 font-mono">{m.scheduled_date}</p>
                </div>
              </div>

              {/* Agenda */}
              <div>
                <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">Reviewed Agenda Items:</h4>
                <div className="space-y-1">
                  {(m.agenda_items || []).map((item: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Decisions */}
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs">
                <strong className="text-blue-900 font-bold block mb-1">Executive Decisions:</strong>
                <p className="text-blue-800 leading-relaxed">{m.executive_decisions}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Record Management Review" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Users2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Record Management Review Meeting</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">Meeting Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Chairperson</label>
                <input
                  type="text"
                  value={formData.chairperson}
                  onChange={(e) => setFormData({ ...formData, chairperson: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Executive Decisions & Directions</label>
                <textarea
                  rows={3}
                  value={formData.executive_decisions}
                  onChange={(e) => setFormData({ ...formData, executive_decisions: e.target.value })}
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
                  {isSubmitting ? 'Saving...' : 'Save Review'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

