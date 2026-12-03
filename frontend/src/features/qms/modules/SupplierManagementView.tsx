import React, { useState, useEffect } from 'react';
import {
  Truck, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, ShieldAlert, Award, FileText
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const SupplierManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    name: '',
    category: 'API Manufacturer',
    qualification_status: 'QUALIFIED',
    quality_agreement_status: 'Active',
    risk_score: '15.0',
    quality_rating: 'Grade A',
    contact_email: '',
    address: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const data = await api.getSupplierEvaluations();
      setSuppliers(data || []);
    } catch (err: any) {
      toast.error('Failed to load suppliers: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      toast.warning('Supplier name is required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.createSupplierEvaluation(formData);
      toast.success(`Supplier ${formData.name} added to Approved Vendor List`);
      setShowAddModal(false);
      setFormData({
        name: '',
        category: 'API Manufacturer',
        qualification_status: 'QUALIFIED',
        quality_agreement_status: 'Active',
        risk_score: '15.0',
        quality_rating: 'Grade A',
        contact_email: '',
        address: ''
      });
      fetchSuppliers();
    } catch (err: any) {
      toast.error('Failed to save supplier: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = suppliers.filter(s => {
    const q = search.toLowerCase();
    return (
      s.name?.toLowerCase().includes(q) ||
      s.supplier_no?.toLowerCase().includes(q) ||
      s.category?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Supplier & Vendor Management</h1>
            <p className="text-xs text-slate-500 font-medium">Approved Vendor List (AVL), Quality Agreements, and Periodic Vendor Audit Lifecycle</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchSuppliers}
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
            <span>Add Vendor</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            Loading supplier database...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium text-xs">
            No suppliers found.
          </div>
        ) : (
          filtered.map((s) => (
            <div key={s.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {s.supplier_no}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {s.qualification_status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-2">{s.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{s.category}</p>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-slate-100 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Rating:</span>
                  <span className="font-bold text-slate-900">{s.quality_rating}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Quality Agreement:</span>
                  <span className="font-semibold text-emerald-700">{s.quality_agreement_status}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Next Audit Due:</span>
                  <span className="font-mono font-medium text-slate-800">{s.next_audit_due_date || 'N/A'}</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => onNavigateTab?.('qms-audits')}
                  className="w-full py-1.5 text-center text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-all cursor-pointer"
                >
                  View Audit History &rarr;
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Add Vendor" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Add Approved Supplier</h3>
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
                <label className="block text-slate-700 font-semibold mb-1">Supplier / Vendor Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Granules India Ltd"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                >
                  <option value="API Manufacturer">API Manufacturer</option>
                  <option value="Excipient Supplier">Excipient Supplier</option>
                  <option value="Primary Packaging">Primary Packaging</option>
                  <option value="Secondary Packaging">Secondary Packaging</option>
                  <option value="Contract Testing Lab">Contract Testing Lab</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Rating</label>
                  <select
                    value={formData.quality_rating}
                    onChange={(e) => setFormData({ ...formData, quality_rating: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Grade A">Grade A (Preferred)</option>
                    <option value="Grade B">Grade B (Acceptable)</option>
                    <option value="Grade C">Grade C (Conditional)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Quality Agreement</label>
                  <select
                    value={formData.quality_agreement_status}
                    onChange={(e) => setFormData({ ...formData, quality_agreement_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Active">Active</option>
                    <option value="Under Revision">Under Revision</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Contact Email</label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  placeholder="qa@supplier.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
                  {isSubmitting ? 'Saving...' : 'Save Vendor'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

