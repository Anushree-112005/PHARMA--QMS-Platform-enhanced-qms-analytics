import React, { useState, useEffect } from 'react';
import {
  Layers,
  Search,
  Plus,
  Filter,
  CheckCircle,
  AlertTriangle,
  FileText,
  Clock,
  Eye,
  ShieldCheck,
  X,
  Pill,
  Trash2,
  ExternalLink,
  ShieldAlert,
  GitBranch
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface FormulationRegisterViewProps {
  onNavigateTab?: (tab: string) => void;
}

interface IngredientItem {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  tolerance_pct: number;
}

export const FormulationRegisterView: React.FC<FormulationRegisterViewProps> = ({ onNavigateTab }) => {
  const [formulations, setFormulations] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Approved' | 'Draft' | 'Obsolete'>('ALL');
  const [selectedProductFilter, setSelectedProductFilter] = useState<string>('ALL');

  // Create Formulation Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [code, setCode] = useState('');
  const [version, setVersion] = useState('v1.0');
  const [batchSize, setBatchSize] = useState(100000);
  const [unit, setUnit] = useState('Tablets');
  const [ingredients, setIngredients] = useState<IngredientItem[]>([
    { name: '', category: 'Active Pharmaceutical Ingredient (API)', quantity: 0, unit: 'mg/tab', tolerance_pct: 2.0 }
  ]);
  const [storageConditions, setStorageConditions] = useState('Store below 25°C in dry place');
  const [shelfLifeMonths, setShelfLifeMonths] = useState(36);
  const [justificationReason, setJustificationReason] = useState('Registered master formulation record');
  const [submitting, setSubmitting] = useState(false);

  // Selected Formulation for BOM Viewer & Review
  const [selectedFormulation, setSelectedFormulation] = useState<any | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [forms, prods] = await Promise.all([
        api.getMasterFormulations(),
        api.getMasterProducts()
      ]);
      setFormulations(forms || []);
      setProducts(prods || []);
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load formulation register: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddIngredient = () => {
    setIngredients(prev => [
      ...prev,
      { name: '', category: 'Inactive Excipient', quantity: 0, unit: 'mg/tab', tolerance_pct: 5.0 }
    ]);
  };

  const handleRemoveIngredient = (idx: number) => {
    setIngredients(prev => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateIngredient = (idx: number, field: keyof IngredientItem, value: any) => {
    setIngredients(prev =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleCreateFormulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !code.trim()) {
      toast.warning('Product selection and formulation code are required.');
      return;
    }
    if (ingredients.some(ing => !ing.name.trim() || ing.quantity <= 0)) {
      toast.warning('All ingredient rows must have valid names and quantities greater than 0.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createMasterFormulation({
        product_id: selectedProductId,
        code: code.trim().toUpperCase(),
        version: version.trim(),
        batch_size: batchSize,
        unit: unit.trim(),
        status: 'Approved',
        ingredients,
        storage_conditions: storageConditions,
        shelf_life_months: shelfLifeMonths,
        reason: justificationReason.trim()
      });
      setSubmitting(false);
      setShowCreateModal(false);
      setCode('');
      setIngredients([{ name: '', category: 'Active Pharmaceutical Ingredient (API)', quantity: 0, unit: 'mg/tab', tolerance_pct: 2.0 }]);
      toast.success(`Formulation ${code.trim().toUpperCase()} registered successfully.`);
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating formulation: ' + err.message);
    }
  };

  const handleApproveFormulation = async (form: any) => {
    const ok = await dialog.confirm({
      title: 'Approve Formulation BOM',
      message: `Are you sure you want to approve formulation "${form.code} (${form.version})"? This will lock the Bill of Materials for commercial batch manufacture.`,
      confirmText: 'Approve Formulation',
      variant: 'primary'
    });
    if (!ok) return;

    try {
      await api.approveMasterFormulation(form.id, {
        reason: 'Authorized QA release of master formulation record'
      });
      toast.success(`Formulation ${form.code} approved successfully.`);
      loadData();
      if (selectedFormulation?.id === form.id) {
        setSelectedFormulation({ ...form, status: 'Approved' });
      }
    } catch (err: any) {
      toast.error('Approval failed: ' + err.message);
    }
  };

  const filteredFormulations = formulations.filter(f => {
    if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
    if (selectedProductFilter !== 'ALL' && f.product_id !== selectedProductFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCode = (f.code || '').toLowerCase().includes(q);
      const matchProd = (f.product_name || '').toLowerCase().includes(q);
      const matchVer = (f.version || '').toLowerCase().includes(q);
      if (!matchCode && !matchProd && !matchVer) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Formulation Register</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
              Bill of Materials (BOM) & Recipe Governance
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Authorized pharmaceutical recipes, active and inactive ingredient percentages, compounding batch sizes, and versioned change records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (products.length > 0) setSelectedProductId(products[0].id);
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Formulation
          </button>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by formulation code, product name, or revision..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Product Filter */}
          <select
            value={selectedProductFilter}
            onChange={(e) => setSelectedProductFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-slate-50 text-slate-700 focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Products</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-slate-50 text-slate-700 focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Approved">Approved</option>
            <option value="Draft">Draft</option>
            <option value="Obsolete">Obsolete</option>
          </select>
        </div>
      </div>

      {/* 3. Formulations Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Formulation Code</th>
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">Revision</th>
                <th className="py-2.5 px-3">Standard Batch Size</th>
                <th className="py-2.5 px-3">BOM Ingredients</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Approved By</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading Formulations...
                  </td>
                </tr>
              ) : filteredFormulations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No formulation records found.
                  </td>
                </tr>
              ) : (
                filteredFormulations.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                      {f.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {f.product_name || 'General Product'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                        {f.version}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {f.batch_size?.toLocaleString()} {f.unit}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200">
                        {f.ingredients?.length || 0} Ingredients
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        f.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : f.status === 'Draft'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {f.approved_by || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedFormulation(f)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          View BOM
                        </button>
                        {f.status === 'Draft' && (
                          <button
                            onClick={() => handleApproveFormulation(f)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs cursor-pointer transition-colors"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Formulation BOM Modal */}
      {selectedFormulation && (
        <ModalOverlay label="Formulation Bill of Materials" onClose={() => setSelectedFormulation(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedFormulation.code} ({selectedFormulation.version}) · {selectedFormulation.product_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedFormulation(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Batch Size</span>
                  <span className="font-semibold text-slate-800">
                    {selectedFormulation.batch_size?.toLocaleString()} {selectedFormulation.unit}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Status</span>
                  <span className="font-semibold text-emerald-700">{selectedFormulation.status}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Approved By</span>
                  <span className="font-semibold text-slate-800">{selectedFormulation.approved_by || 'Pending QA Approval'}</span>
                </div>
              </div>

              {/* Bill of Materials Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                  Bill of Materials (BOM) Formula Breakdown
                </h4>
                <div className="border border-slate-200 rounded overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                        <th className="py-2 px-3">#</th>
                        <th className="py-2 px-3">Ingredient Name</th>
                        <th className="py-2 px-3">Functional Role</th>
                        <th className="py-2 px-3">Standard Qty</th>
                        <th className="py-2 px-3">Tolerance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedFormulation.ingredients || []).map((ing: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50/60">
                          <td className="py-2 px-3 text-slate-400 font-mono">{i + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-800">{ing.name}</td>
                          <td className="py-2 px-3 text-slate-600">{ing.category}</td>
                          <td className="py-2 px-3 font-mono font-medium text-blue-700">
                            {ing.quantity} {ing.unit}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            ±{ing.tolerance_pct || 2.0}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Change History */}
              {selectedFormulation.change_history && selectedFormulation.change_history.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Revision Audit History
                  </h4>
                  <div className="border border-slate-200 rounded divide-y divide-slate-100">
                    {selectedFormulation.change_history.map((h: any, i: number) => (
                      <div key={i} className="p-2.5 flex items-center justify-between text-slate-600">
                        <div>
                          <span className="font-semibold text-slate-800">{h.action || h.change_description}</span>
                          <span className="text-slate-400 ml-2">by {h.user || h.approved_by || 'QA'}</span>
                        </div>
                        <span className="text-slate-400 font-mono text-[11px]">{h.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                onClick={() => setSelectedFormulation(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium rounded text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* 5. Create Formulation Modal */}
      {showCreateModal && (
        <ModalOverlay label="Create Formulation Record" onClose={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">Create Formulation & Master BOM</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFormulation} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Select Product <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="" disabled>Select an approved product...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Formulation Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. FORM-PCM-500-A"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono uppercase focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Revision / Version</label>
                  <input
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Standard Batch Size</label>
                  <input
                    type="number"
                    value={batchSize}
                    onChange={(e) => setBatchSize(parseFloat(e.target.value) || 100000)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              {/* Ingredients List */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Ingredients & Bill of Materials ({ingredients.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Ingredient
                  </button>
                </div>

                <div className="space-y-2">
                  {ingredients.map((ing, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white p-2 border border-slate-200 rounded">
                      <input
                        type="text"
                        placeholder="Ingredient name (e.g. Paracetamol IP)"
                        value={ing.name}
                        onChange={(e) => handleUpdateIngredient(idx, 'name', e.target.value)}
                        className="flex-1 px-2 py-1 border border-slate-200 rounded text-xs"
                      />
                      <select
                        value={ing.category}
                        onChange={(e) => handleUpdateIngredient(idx, 'category', e.target.value)}
                        className="w-40 px-2 py-1 border border-slate-200 rounded text-xs"
                      >
                        <option value="Active Pharmaceutical Ingredient (API)">Active (API)</option>
                        <option value="Binder / Disintegrant">Binder / Disintegrant</option>
                        <option value="Lubricant">Lubricant</option>
                        <option value="Glidant">Glidant</option>
                        <option value="Coating Agent">Coating Agent</option>
                        <option value="Solvent / Vehicle">Solvent / Vehicle</option>
                      </select>
                      <input
                        type="number"
                        placeholder="Qty"
                        value={ing.quantity || ''}
                        onChange={(e) => handleUpdateIngredient(idx, 'quantity', parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 border border-slate-200 rounded text-xs font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={ing.unit}
                        onChange={(e) => handleUpdateIngredient(idx, 'unit', e.target.value)}
                        className="w-16 px-2 py-1 border border-slate-200 rounded text-xs font-mono"
                      />
                      {ingredients.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveIngredient(idx)}
                          className="text-slate-400 hover:text-red-500 cursor-pointer p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  21 CFR Part 11 Justification Reason <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={justificationReason}
                  onChange={(e) => setJustificationReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900 text-slate-700"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Formulation'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

