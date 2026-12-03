import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Search,
  Plus,
  Filter,
  CheckCircle,
  AlertTriangle,
  FileText,
  Clock,
  Layers,
  History,
  X,
  BookOpen,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface SpecificationConfigViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const SpecificationConfigView: React.FC<SpecificationConfigViewProps> = ({ onNavigateTab }) => {
  const [specs, setSpecs] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductFilter, setSelectedProductFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Add Specification Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [productId, setProductId] = useState('');
  const [paramName, setParamName] = useState('');
  const [targetVal, setTargetVal] = useState('100.0');
  const [lsl, setLsl] = useState('95.0');
  const [usl, setUsl] = useState('105.0');
  const [lcl, setLcl] = useState('96.0');
  const [ucl, setUcl] = useState('104.0');
  const [unit, setUnit] = useState('%');
  const [testMethod, setTestMethod] = useState('HPLC');
  const [sopNumber, setSopNumber] = useState('SOP-QC-701');
  const [isCqa, setIsCqa] = useState(true);
  const [version, setVersion] = useState('v1.0');
  const [justificationReason, setJustificationReason] = useState('Registered approved analytical specification');
  const [submitting, setSubmitting] = useState(false);

  // Supersede Modal
  const [selectedSpecForSupersede, setSelectedSpecForSupersede] = useState<any | null>(null);
  const [newVersion, setNewVersion] = useState('v2.0');
  const [supersedeLsl, setSupersedeLsl] = useState('');
  const [supersedeUsl, setSupersedeUsl] = useState('');
  const [supersedeTarget, setSupersedeTarget] = useState('');
  const [supersedeReason, setSupersedeReason] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [sData, pData] = await Promise.all([
        api.getMasterSpecifications(),
        api.getMasterProducts()
      ]);
      setSpecs(sData || []);
      setProducts(pData || []);
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load specifications: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !paramName.trim() || !lsl || !usl) {
      toast.warning('Product, Parameter name, LSL, and USL are required.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createMasterSpecification({
        product_id: productId,
        parameter_name: paramName.trim(),
        target_value: parseFloat(targetVal) || 100.0,
        lsl: parseFloat(lsl),
        usl: parseFloat(usl),
        lcl: lcl ? parseFloat(lcl) : null,
        ucl: ucl ? parseFloat(ucl) : null,
        unit: unit.trim(),
        test_method: testMethod.trim(),
        is_cqa: isCqa,
        version: version.trim(),
        status: 'Approved',
        sop_number: sopNumber.trim(),
        reason: justificationReason.trim()
      });
      setSubmitting(false);
      setShowAddModal(false);
      setParamName('');
      toast.success(`Specification ${paramName} created successfully.`);
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating specification: ' + err.message);
    }
  };

  const handleOpenSupersede = (spec: any) => {
    setSelectedSpecForSupersede(spec);
    setNewVersion('v2.0');
    setSupersedeLsl(String(spec.lsl));
    setSupersedeUsl(String(spec.usl));
    setSupersedeTarget(String(spec.target_value));
    setSupersedeReason(`Controlled update of ${spec.parameter_name} limits. Historical tests retain ${spec.version}.`);
  };

  const handleExecuteSupersede = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpecForSupersede) return;
    if (!supersedeLsl || !supersedeUsl || !supersedeReason.trim()) {
      toast.warning('New limits and Part 11 justification reason are required.');
      return;
    }

    try {
      setSubmitting(true);
      await api.supersedeMasterSpecification(selectedSpecForSupersede.id, {
        new_version: newVersion.trim(),
        lsl: parseFloat(supersedeLsl),
        usl: parseFloat(supersedeUsl),
        target_value: parseFloat(supersedeTarget) || selectedSpecForSupersede.target_value,
        reason: supersedeReason.trim()
      });
      setSubmitting(false);
      setSelectedSpecForSupersede(null);
      toast.success(`Specification revised to ${newVersion.trim()}. Previous version marked Superseded.`);
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error revising specification: ' + err.message);
    }
  };

  const productsMap = new Map(products.map(p => [p.id, p.name]));

  const filteredSpecs = specs.filter(s => {
    if (selectedProductFilter !== 'ALL' && s.product_id !== selectedProductFilter) return false;
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchParam = (s.parameter_name || '').toLowerCase().includes(q);
      const matchMethod = (s.test_method || '').toLowerCase().includes(q);
      const matchSop = (s.sop_number || '').toLowerCase().includes(q);
      const matchProd = (productsMap.get(s.product_id) || '').toLowerCase().includes(q);
      if (!matchParam && !matchMethod && !matchSop && !matchProd) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              Specification & Test Method Configuration
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 font-mono">
              Controlled Release Criteria & Limits
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage approved analytical specifications, CQA thresholds, lower/upper release limits, units, test methods, and linked SOPs.
          </p>
        </div>

        <button
          onClick={() => {
            if (products.length > 0) setProductId(products[0].id);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Specification
        </button>
      </div>

      {/* 2. Notice / Controlled Versioning Rule */}
      <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-md text-xs text-blue-900 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">GxP Versioning Rule (FDA & CDSCO Guidance):</span> Changes to approved specifications do not silently overwrite historical parameters. When a specification is revised, a new controlled version (e.g. v2.0) is generated while historical analytical test records preserve their original release limits.
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by parameter, test method, or SOP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-slate-50 text-slate-700 focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Approved">Approved</option>
            <option value="Superseded">Superseded</option>
            <option value="Draft">Draft</option>
          </select>
        </div>
      </div>

      {/* 4. Specifications Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Parameter Name</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Release Limits [LSL – USL]</th>
                <th className="py-2.5 px-3">Target</th>
                <th className="py-2.5 px-3">Method & SOP</th>
                <th className="py-2.5 px-3">Version</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Loading Specifications...
                  </td>
                </tr>
              ) : filteredSpecs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No specifications found.
                  </td>
                </tr>
              ) : (
                filteredSpecs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {productsMap.get(s.product_id) || 'General Product'}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800">
                      {s.parameter_name}
                    </td>
                    <td className="py-2.5 px-3">
                      {s.is_cqa ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          CQA
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Non-CQA</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                      [{s.lsl} {s.unit} – {s.usl} {s.unit}]
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {s.target_value} {s.unit}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <span className="font-semibold text-slate-700">{s.test_method}</span>
                      <span className="text-slate-400 ml-1.5 font-mono">({s.sop_number || 'SOP-QC-701'})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">
                        {s.version || 'v1.0'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        s.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : s.status === 'Superseded'
                          ? 'bg-slate-100 text-slate-500 border border-slate-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {s.status === 'Approved' && (
                        <button
                          onClick={() => handleOpenSupersede(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                          title="Generate new controlled specification revision without altering historical records"
                        >
                          <History className="w-3 h-3 text-slate-500" />
                          Revise (Supersede)
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Add Specification Modal */}
      {showAddModal && (
        <ModalOverlay label="Add Analytical Specification" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">Add Controlled Specification</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSpec} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Product <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                >
                  <option value="" disabled>Select product...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Parameter Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Assay"
                    value={paramName}
                    onChange={(e) => setParamName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    LSL (Lower Limit) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lsl}
                    onChange={(e) => setLsl(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900 text-blue-700 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Target Value</label>
                  <input
                    type="number"
                    step="any"
                    value={targetVal}
                    onChange={(e) => setTargetVal(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    USL (Upper Limit) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={usl}
                    onChange={(e) => setUsl(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900 text-blue-700 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Test Method</label>
                  <input
                    type="text"
                    value={testMethod}
                    onChange={(e) => setTestMethod(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Linked SOP Number</label>
                  <input
                    type="text"
                    value={sopNumber}
                    onChange={(e) => setSopNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="cqaCheck"
                  checked={isCqa}
                  onChange={(e) => setIsCqa(e.target.checked)}
                  className="w-4 h-4 text-slate-900 rounded border-slate-300 cursor-pointer"
                />
                <label htmlFor="cqaCheck" className="text-slate-700 font-medium cursor-pointer">
                  Designate as Critical Quality Attribute (CQA)
                </label>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Part 11 Justification Reason <span className="text-red-500">*</span>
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
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Add Specification'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* 6. Supersede / Revise Modal */}
      {selectedSpecForSupersede && (
        <ModalOverlay label="Revise Specification" onClose={() => setSelectedSpecForSupersede(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Controlled Revision: {selectedSpecForSupersede.parameter_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedSpecForSupersede(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteSupersede} className="p-5 space-y-3.5 text-xs">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900">
                <span className="font-bold">Current Approved Version:</span> {selectedSpecForSupersede.version} · Limits: [{selectedSpecForSupersede.lsl} {selectedSpecForSupersede.unit} – {selectedSpecForSupersede.usl} {selectedSpecForSupersede.unit}]
                <p className="text-[11px] text-amber-800 mt-1">
                  This version will be marked <strong>Superseded</strong>. Existing lab tests will keep this original version intact.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">New Version</label>
                  <input
                    type="text"
                    required
                    value={newVersion}
                    onChange={(e) => setNewVersion(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">New LSL</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={supersedeLsl}
                    onChange={(e) => setSupersedeLsl(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold focus:ring-1 focus:ring-slate-900 text-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">New USL</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={supersedeUsl}
                    onChange={(e) => setSupersedeUsl(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold focus:ring-1 focus:ring-slate-900 text-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Change Control / Part 11 Justification Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={supersedeReason}
                  onChange={(e) => setSupersedeReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900 text-slate-700"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSpecForSupersede(null)}
                  className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Revising...' : 'Approve & Supersede'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

