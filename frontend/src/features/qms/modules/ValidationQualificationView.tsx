import React, { useState, useEffect } from 'react';
import {
  FileCheck2, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, Layers
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const ValidationQualificationView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [validations, setValidations] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    title: '',
    validation_type: 'Process Validation',
    system_or_equipment: '',
    protocol_number: '',
    summary_findings: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchValidations = async () => {
    setLoading(true);
    try {
      const data = await api.getValidations();
      setValidations(data || []);
    } catch (err: any) {
      toast.error('Failed to load validations: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchValidations();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.system_or_equipment) {
      toast.warning('Title and system/equipment are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.createValidation(formData);
      toast.success('Validation protocol registered');
      setShowAddModal(false);
      setFormData({
        title: '',
        validation_type: 'Process Validation',
        system_or_equipment: '',
        protocol_number: '',
        summary_findings: ''
      });
      fetchValidations();
    } catch (err: any) {
      toast.error('Failed to save validation: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-50 text-purple-600 rounded-xl border border-purple-100">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Validation & Qualification Lifecycle</h1>
            <p className="text-xs text-slate-500 font-medium">Validation Master Plan (VMP), IQ/OQ/PQ, Process Performance Qualification (PPQ), and CSV</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchValidations}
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
            <span>Create Protocol</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            Loading validation records...
          </div>
        ) : validations.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            No validation records found.
          </div>
        ) : (
          validations.map((v) => (
            <div key={v.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {v.val_no} &bull; {v.protocol_number}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {v.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">{v.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{v.validation_type} &bull; {v.system_or_equipment}</p>
                {v.summary_findings && (
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">{v.summary_findings}</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Validator: <strong className="text-slate-800">{v.lead_validator}</strong></span>
                <span>Revalidation Due: <strong className="text-slate-800">{v.revalidation_due_date || 'N/A'}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Create Validation Protocol" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">Initiate Validation Protocol</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">Validation Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. PPQ for Paracetamol 500 mg"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Validation Type</label>
                <select
                  value={formData.validation_type}
                  onChange={(e) => setFormData({ ...formData, validation_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Process Validation">Process Validation (PPQ)</option>
                  <option value="Cleaning Validation">Cleaning Validation</option>
                  <option value="CSV">Computerized System Validation (CSV)</option>
                  <option value="IQ/OQ/PQ">Equipment Qualification (IQ/OQ/PQ)</option>
                  <option value="VMP">Validation Master Plan (VMP)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">System / Equipment *</label>
                <input
                  type="text"
                  required
                  value={formData.system_or_equipment}
                  onChange={(e) => setFormData({ ...formData, system_or_equipment: e.target.value })}
                  placeholder="e.g. Granulation & Compression Line 1"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Protocol Number</label>
                <input
                  type="text"
                  value={formData.protocol_number}
                  onChange={(e) => setFormData({ ...formData, protocol_number: e.target.value })}
                  placeholder="e.g. PROT-VAL-PPQ-102"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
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
                  {isSubmitting ? 'Saving...' : 'Register Protocol'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

