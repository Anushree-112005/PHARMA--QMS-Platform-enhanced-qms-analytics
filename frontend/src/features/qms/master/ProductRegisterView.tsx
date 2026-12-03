import React, { useState, useEffect } from 'react';
import {
  Pill,
  Search,
  Plus,
  Filter,
  CheckCircle,
  AlertTriangle,
  Building2,
  FileText,
  Clock,
  Eye,
  ShieldCheck,
  X,
  Layers,
  FlaskConical,
  Database
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface ProductRegisterViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const ProductRegisterView: React.FC<ProductRegisterViewProps> = ({ onNavigateTab }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Create Product Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [dosageForm, setDosageForm] = useState('Tablet');
  const [strength, setStrength] = useState('500 mg');
  const [description, setDescription] = useState('');
  const [storageConditions, setStorageConditions] = useState('Store below 25°C in a dry place');
  const [shelfLifeMonths, setShelfLifeMonths] = useState(36);
  const [justificationReason, setJustificationReason] = useState('Registered product formulation in QMS master data');
  const [submitting, setSubmitting] = useState(false);

  // Selected Product for Details Dossier
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [linkedFormulations, setLinkedFormulations] = useState<any[]>([]);
  const [linkedSpecs, setLinkedSpecs] = useState<any[]>([]);
  const [linkedBatches, setLinkedBatches] = useState<any[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await api.getMasterProducts(false);
      setProducts(data || []);
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load products: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleOpenDetails = async (prod: any) => {
    setSelectedProduct(prod);
    setLoadingDetails(true);
    try {
      const [forms, specs, batches] = await Promise.all([
        api.getMasterFormulations(prod.id),
        api.getMasterSpecifications(prod.id),
        api.getMasterBatches(prod.id)
      ]);
      setLinkedFormulations(forms || []);
      setLinkedSpecs(specs || []);
      setLinkedBatches(batches || []);
    } catch (err: any) {
      toast.error('Failed to load product details: ' + err.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      toast.warning('Product name and unique code are required.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createMasterProduct({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        dosage_form: dosageForm,
        strength: strength.trim(),
        description: description.trim(),
        storage_conditions: storageConditions.trim(),
        shelf_life_months: shelfLifeMonths,
        reason: justificationReason.trim()
      });
      setSubmitting(false);
      setShowCreateModal(false);
      setName('');
      setCode('');
      setDescription('');
      toast.success(`Product ${code.trim().toUpperCase()} registered successfully.`);
      loadProducts();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating product: ' + err.message);
    }
  };

  const filteredProducts = products.filter(p => {
    if (activeFilter === 'ACTIVE' && p.is_active === false) return false;
    if (activeFilter === 'INACTIVE' && p.is_active !== false) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (p.name || '').toLowerCase().includes(q);
      const matchCode = (p.code || '').toLowerCase().includes(q);
      const matchForm = (p.dosage_form || '').toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchForm) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Product Register</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
              Master Data & Configuration
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Central repository of authorized pharmaceutical products, dosage forms, active formulations, and shelf-life parameters.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Product
          </button>
        </div>
      </div>

      {/* 2. Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Products</span>
            <Pill className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{products.length}</div>
          <span className="text-[10px] text-slate-400">Controlled formulations</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Active Status</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700">
            {products.filter(p => p.is_active !== false).length}
          </div>
          <span className="text-[10px] text-slate-400">Available for commercial batches</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Formulation Links</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-700">
            {products.reduce((acc, p) => acc + (p.formulation_count || 0), 0)}
          </div>
          <span className="text-[10px] text-slate-400">Authorized master BOMs</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Approved Specs</span>
            <FlaskConical className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">
            {products.reduce((acc, p) => acc + (p.approved_spec_count || 0), 0)}
          </div>
          <span className="text-[10px] text-slate-400">Controlled release limits</span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search products by code, name, dosage form..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center border border-slate-200 rounded overflow-hidden text-xs">
            <button
              onClick={() => setActiveFilter('ACTIVE')}
              className={`px-3 py-1 cursor-pointer font-medium ${
                activeFilter === 'ACTIVE'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setActiveFilter('ALL')}
              className={`px-3 py-1 cursor-pointer font-medium border-l border-slate-200 ${
                activeFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveFilter('INACTIVE')}
              className={`px-3 py-1 cursor-pointer font-medium border-l border-slate-200 ${
                activeFilter === 'INACTIVE'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Inactive
            </button>
          </div>
        </div>
      </div>

      {/* 4. Products Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">Product Code</th>
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">Dosage & Strength</th>
                <th className="py-2.5 px-3">Formulations</th>
                <th className="py-2.5 px-3">Approved Specs</th>
                <th className="py-2.5 px-3">Storage Conditions</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading Product Register...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No products found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">
                      {prod.code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {prod.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <span className="font-medium text-slate-700">{prod.dosage_form}</span>
                      <span className="text-slate-400 ml-1">· {prod.strength}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        <Layers className="w-3 h-3 text-slate-400" />
                        {prod.formulation_count} BOMs
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        <FlaskConical className="w-3 h-3 text-slate-400" />
                        {prod.approved_spec_count} Specs
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-[200px] truncate" title={prod.storage_conditions}>
                      {prod.storage_conditions}
                    </td>
                    <td className="py-2.5 px-3">
                      {prod.is_active !== false ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleOpenDetails(prod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        View Dossier
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Product Dossier Modal */}
      {selectedProduct && (
        <ModalOverlay label="Product Master Dossier" onClose={() => setSelectedProduct(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedProduct.name} ({selectedProduct.code})
                </h3>
                <span className="text-xs text-slate-500">· Master Product Dossier</span>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Product Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Dosage Form</span>
                  <span className="font-semibold text-slate-800">{selectedProduct.dosage_form}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Strength</span>
                  <span className="font-semibold text-slate-800">{selectedProduct.strength}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Shelf Life</span>
                  <span className="font-semibold text-slate-800">{selectedProduct.shelf_life_months} Months</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 font-medium block">Storage</span>
                  <span className="font-semibold text-slate-800">{selectedProduct.storage_conditions}</span>
                </div>
              </div>

              {selectedProduct.description && (
                <div className="bg-slate-50/60 p-3 rounded border border-slate-200 text-slate-700">
                  <span className="text-[10px] uppercase text-slate-400 font-medium block mb-1">Description</span>
                  <p>{selectedProduct.description}</p>
                </div>
              )}

              {/* Linked Formulations */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    Authorized Formulations ({linkedFormulations.length})
                  </h4>
                  {onNavigateTab && (
                    <button
                      onClick={() => {
                        setSelectedProduct(null);
                        onNavigateTab('qms-formulations');
                      }}
                      className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Manage Formulations →
                    </button>
                  )}
                </div>
                {linkedFormulations.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-400 text-center">
                    No formulation records registered for this product.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-100">
                    {linkedFormulations.map((f: any) => (
                      <div key={f.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-700">{f.code}</span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                              {f.version}
                            </span>
                            <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {f.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 mt-1 block">
                            Standard Batch: {f.batch_size?.toLocaleString()} {f.unit} · {f.ingredients?.length || 0} Ingredients BOM
                          </span>
                        </div>
                        {f.approved_by && (
                          <span className="text-[11px] text-slate-400">Approved by {f.approved_by}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Approved Specifications */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FlaskConical className="w-3.5 h-3.5 text-amber-600" />
                    Approved Specifications ({linkedSpecs.length})
                  </h4>
                  {onNavigateTab && (
                    <button
                      onClick={() => {
                        setSelectedProduct(null);
                        onNavigateTab('qms-specifications');
                      }}
                      className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Manage Specifications →
                    </button>
                  )}
                </div>
                {linkedSpecs.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-400 text-center">
                    No analytical specifications registered.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-100">
                    {linkedSpecs.map((s: any) => (
                      <div key={s.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50">
                        <div>
                          <span className="font-bold text-slate-800">{s.parameter_name}</span>
                          <span className="text-slate-500 ml-2 font-mono">
                            Limits: [{s.lsl} {s.unit} – {s.usl} {s.unit}] · Target: {s.target_value} {s.unit}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">Method: {s.test_method}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Linked Batches */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-blue-600" />
                    Manufacturing Batches ({linkedBatches.length})
                  </h4>
                  {onNavigateTab && (
                    <button
                      onClick={() => {
                        setSelectedProduct(null);
                        onNavigateTab('qms-batches');
                      }}
                      className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Batch Register →
                    </button>
                  )}
                </div>
                {linkedBatches.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-400 text-center">
                    No production batches recorded for this product yet.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-100 max-h-40 overflow-y-auto">
                    {linkedBatches.map((b: any) => (
                      <div key={b.id} className="p-2.5 flex items-center justify-between bg-white hover:bg-slate-50">
                        <span className="font-mono font-bold text-slate-800">{b.batch_no}</span>
                        <span className="text-slate-500 font-mono">Campaign: {b.campaign}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          b.status === 'RELEASED' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
                        }`}>
                          {b.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium rounded text-xs cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* 6. Register Product Modal */}
      {showCreateModal && (
        <ModalOverlay label="Register New Product" onClose={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Register Product in Master Data</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Product Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PRC-500"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono uppercase focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Dosage Form <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={dosageForm}
                    onChange={(e) => setDosageForm(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="Tablet">Tablet (Solid Oral)</option>
                    <option value="Capsule">Capsule (Hard/Soft Gelatin)</option>
                    <option value="Liquid Oral">Liquid Oral (Syrup / Suspension)</option>
                    <option value="Injectable">Injectable (Small / Large Volume)</option>
                    <option value="Ointment">Topical (Ointment / Cream)</option>
                    <option value="Lyophilized Powder">Lyophilized Powder</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Paracetamol Tablet"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Strength</label>
                  <input
                    type="text"
                    placeholder="e.g. 500 mg"
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Storage Conditions</label>
                  <input
                    type="text"
                    value={storageConditions}
                    onChange={(e) => setStorageConditions(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Shelf Life (Months)</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={shelfLifeMonths}
                    onChange={(e) => setShelfLifeMonths(parseInt(e.target.value) || 24)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Description / Pharmacopeial Standard</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Finished dosage form manufactured under CDSCO Schedule M compliance."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                />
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
                  {submitting ? 'Registering...' : 'Register Product'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

