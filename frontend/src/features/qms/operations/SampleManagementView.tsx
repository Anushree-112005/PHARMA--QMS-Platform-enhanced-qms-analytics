import React, { useState, useEffect } from 'react';
import {
  TestTube2, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, Layers, MapPin
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const SampleManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [samples, setSamples] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    sample_id: '',
    batch_no: 'PCM-2026-101',
    product_name: 'Paracetamol Tablet 500 mg',
    sample_type: 'Finished Product',
    sample_quantity: '50 Tablets',
    storage_location: 'QC Sample Vault Room 102'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSamples = async () => {
    setLoading(true);
    try {
      const data = await api.getSamples(undefined, statusFilter);
      setSamples(data || []);
    } catch (err: any) {
      toast.error('Failed to load samples: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSamples();
  }, [statusFilter]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.sample_id || !formData.batch_no) {
      toast.warning('Sample ID and Batch number are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.registerSample(formData);
      toast.success(`Sample ${formData.sample_id} registered`);
      setShowAddModal(false);
      setFormData({
        sample_id: '',
        batch_no: 'PCM-2026-101',
        product_name: 'Paracetamol Tablet 500 mg',
        sample_type: 'Finished Product',
        sample_quantity: '50 Tablets',
        storage_location: 'QC Sample Vault Room 102'
      });
      fetchSamples();
    } catch (err: any) {
      toast.error('Failed to register sample: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = samples.filter(s => {
    const q = search.toLowerCase();
    return (
      s.sample_id?.toLowerCase().includes(q) ||
      s.batch_no?.toLowerCase().includes(q) ||
      s.sample_type?.toLowerCase().includes(q) ||
      s.product_name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <TestTube2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Sample Management</h1>
            <p className="text-xs text-slate-500 font-medium">Controlled Sample Intake, Batch Traceability, Quantity Reconciliation, and Test Linkage</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchSamples}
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
            <span>Register Sample</span>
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
            placeholder="Search sample ID, batch, type..."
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
            <option value="Sampled">Sampled</option>
            <option value="In Testing">In Testing</option>
            <option value="Tested">Tested</option>
            <option value="Retained">Retained</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            Loading sample inventory...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            No samples found.
          </div>
        ) : (
          filtered.map((s) => (
            <div key={s.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {s.sample_id}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {s.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">{s.product_name}</h3>
                <p className="text-xs font-mono font-medium text-slate-500 mt-0.5">Batch: {s.batch_no}</p>
                <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 mt-1.5">
                  {s.sample_type}
                </span>
              </div>

              <div className="space-y-1 pt-3 border-t border-slate-100 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Quantity:</span>
                  <strong className="text-slate-800">{s.sample_quantity}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Location:</span>
                  <span className="text-slate-700 truncate max-w-[150px]">{s.storage_location}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>Sampled by: {s.sampled_by}</span>
                  <span>{s.sample_date}</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => onNavigateTab?.('qms-lab-tests')}
                  className="w-full py-1.5 text-center text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all cursor-pointer"
                >
                  Link to QC Lab Test &rarr;
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Register Sample" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <TestTube2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Register Controlled Sample</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegister} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Sample ID *</label>
                <input
                  type="text"
                  required
                  value={formData.sample_id}
                  onChange={(e) => setFormData({ ...formData, sample_id: e.target.value })}
                  placeholder="e.g. SMP-PCM-2026-101-FIN2"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Batch Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.batch_no}
                    onChange={(e) => setFormData({ ...formData, batch_no: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Quantity</label>
                  <input
                    type="text"
                    value={formData.sample_quantity}
                    onChange={(e) => setFormData({ ...formData, sample_quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Sample Type</label>
                <select
                  value={formData.sample_type}
                  onChange={(e) => setFormData({ ...formData, sample_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="Finished Product">Finished Product</option>
                  <option value="In-Process Core">In-Process Core</option>
                  <option value="Granulation Blend">Granulation Blend</option>
                  <option value="Raw Material API">Raw Material API</option>
                  <option value="Stability Sample">Stability Sample</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Storage Location</label>
                <input
                  type="text"
                  value={formData.storage_location}
                  onChange={(e) => setFormData({ ...formData, storage_location: e.target.value })}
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
                  {isSubmitting ? 'Registering...' : 'Save Sample'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
