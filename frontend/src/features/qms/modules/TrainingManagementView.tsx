import React, { useState, useEffect } from 'react';
import {
  GraduationCap, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Check, Award, UserCheck
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const TrainingManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [trainings, setTrainings] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [score, setScore] = useState<string>('100');

  const [formData, setFormData] = useState({
    trainee_name: '',
    user_id: 'user_analyst',
    department: 'Quality Control',
    role: 'QC Analyst / Lab Analyst',
    doc_no: 'SOP-QC-701',
    doc_version: 'v3.0',
    training_type: 'Read & Understand'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTrainings = async () => {
    setLoading(true);
    try {
      const data = await api.getTrainingRecords(undefined, statusFilter);
      setTrainings(data || []);
    } catch (err: any) {
      toast.error('Failed to load training records: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainings();
  }, [statusFilter]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.trainee_name || !formData.doc_no) {
      toast.warning('Trainee name and document number are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.assignTraining(formData);
      toast.success(`Training assigned to ${formData.trainee_name}`);
      setShowAssignModal(false);
      setFormData({
        trainee_name: '',
        user_id: 'user_analyst',
        department: 'Quality Control',
        role: 'QC Analyst / Lab Analyst',
        doc_no: 'SOP-QC-701',
        doc_version: 'v3.0',
        training_type: 'Read & Understand'
      });
      fetchTrainings();
    } catch (err: any) {
      toast.error('Failed to assign training: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async (trainingId: string) => {
    try {
      await api.completeTraining(trainingId, { assessment_score: parseFloat(score) || 100 });
      toast.success('Training marked as completed successfully');
      setCompletingId(null);
      fetchTrainings();
    } catch (err: any) {
      toast.error('Failed to complete training: ' + (err.message || 'Error'));
    }
  };

  const filtered = trainings.filter(t => {
    const q = search.toLowerCase();
    return (
      t.trainee_name?.toLowerCase().includes(q) ||
      t.doc_no?.toLowerCase().includes(q) ||
      t.department?.toLowerCase().includes(q) ||
      t.role?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Training Management System</h1>
            <p className="text-xs text-slate-500 font-medium">Role-Based Training Matrix, Document Version Qualification, and Assessment Tracking</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchTrainings}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowAssignModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Assign Training</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/60 p-3 rounded-xl border border-slate-200">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee, SOP, department, role..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-medium text-slate-500">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="PENDING">Pending</option>
            <option value="OVERDUE">Overdue</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Trainee / Role</th>
              <th className="py-3 px-4">Document / Version</th>
              <th className="py-3 px-4">Training Type</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4">Score</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                  Loading training matrix...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                  No training records found.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{t.trainee_name}</div>
                    <div className="text-[11px] text-slate-500">{t.role} ({t.department})</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                      {t.doc_no} ({t.doc_version})
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 font-medium">{t.training_type}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{t.due_date}</td>
                  <td className="py-3 px-4">
                    {t.assessment_score !== null ? (
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {t.assessment_score}%
                      </span>
                    ) : (
                      <span className="text-slate-400">&mdash;</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      t.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {t.status !== 'COMPLETED' ? (
                      <button
                        onClick={() => setCompletingId(t.id)}
                        className="px-2.5 py-1 text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg font-bold shadow-2xs transition-all cursor-pointer"
                      >
                        Record Completion
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-medium">Verified by {t.verified_by || 'QA'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Completion Modal */}
      {completingId && (
        <ModalOverlay label="Record Training Completion" onClose={() => setCompletingId(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Record Assessment Score</h3>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Score Percentage (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold text-base"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setCompletingId(null)}
                className="px-3 py-1.5 text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleComplete(completingId)}
                className="px-4 py-1.5 text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold cursor-pointer"
              >
                Confirm Completion
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Assign Modal */}
      {showAssignModal && (
        <ModalOverlay label="Assign Training" onClose={() => setShowAssignModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Assign Training Requirement</h3>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAssign} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Employee / Trainee Name *</label>
                <input
                  type="text"
                  required
                  value={formData.trainee_name}
                  onChange={(e) => setFormData({ ...formData, trainee_name: e.target.value })}
                  placeholder="e.g. Rahul Gupta"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Role</label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">SOP / Doc Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.doc_no}
                    onChange={(e) => setFormData({ ...formData, doc_no: e.target.value })}
                    placeholder="e.g. SOP-QC-701"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Version</label>
                  <input
                    type="text"
                    value={formData.doc_version}
                    onChange={(e) => setFormData({ ...formData, doc_version: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Training Type</label>
                <select
                  value={formData.training_type}
                  onChange={(e) => setFormData({ ...formData, training_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Read & Understand">Read & Understand</option>
                  <option value="Classroom Workshop">Classroom Workshop</option>
                  <option value="Practical Hands-On">Practical Hands-On</option>
                  <option value="Refresher">SOP Refresher</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Assigning...' : 'Assign Training'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

