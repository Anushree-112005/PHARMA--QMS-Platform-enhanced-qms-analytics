import React, { useState, useEffect } from 'react';
import {
  Database,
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
  Lock,
  ArrowRight
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

interface BatchRegisterViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const BatchRegisterView: React.FC<BatchRegisterViewProps> = ({ onNavigateTab }) => {
  const [batches, setBatches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [formulations, setFormulations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductFilter, setSelectedProductFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create Batch Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [batchNo, setBatchNo] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedFormulationId, setSelectedFormulationId] = useState('');
  const [lineId, setLineId] = useState('LINE-01');
  const [batchSize, setBatchSize] = useState(200000);
  const [campaign, setCampaign] = useState('2026-Q1');
  const [justificationReason, setJustificationReason] = useState('Initiated commercial manufacturing batch record');
  const [submitting, setSubmitting] = useState(false);

  // Batch Release Modal
  const [selectedBatchForRelease, setSelectedBatchForRelease] = useState<any | null>(null);
  const [releaseAction, setReleaseAction] = useState<'RELEASED' | 'ON_HOLD' | 'REJECTED'>('RELEASED');
  const [releaseReason, setReleaseReason] = useState('');
  const [releasing, setReleasing] = useState(false);

  // Linked Lab Tests Modal
  const [selectedBatchForTests, setSelectedBatchForTests] = useState<any | null>(null);
  const [batchLabTests, setBatchLabTests] = useState<any[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bData, pData, fData] = await Promise.all([
        api.getMasterBatches(),
        api.getMasterProducts(),
        api.getMasterFormulations()
      ]);
      setBatches(bData || []);
      setProducts(pData || []);
      setFormulations(fData || []);
      setLoading(false);
    } catch (err: any) {
      toast.error('Failed to load batch register: ' + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter formulations based on selected product in Create Modal
  const availableFormulations = formulations.filter(
    f => !selectedProductId || f.product_id === selectedProductId
  );

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchNo.trim() || !selectedProductId) {
      toast.warning('Batch number and product selection are required.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createMasterBatch({
        batch_no: batchNo.trim().toUpperCase(),
        product_id: selectedProductId,
        formulation_id: selectedFormulationId || undefined,
        department_name: 'Manufacturing / Production',
        line_id: lineId.trim(),
        batch_size: batchSize,
        campaign: campaign.trim(),
        status: 'IN_PROCESS',
        reason: justificationReason.trim()
      });
      setSubmitting(false);
      setShowCreateModal(false);
      setBatchNo('');
      toast.success(`Batch ${batchNo.trim().toUpperCase()} created successfully.`);
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating batch: ' + err.message);
    }
  };

  const handleExecuteStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchForRelease || !releaseReason.trim()) {
      toast.warning('Please provide a justification comment.');
      return;
    }

    try {
      setReleasing(true);
      await api.updateBatchStatus(selectedBatchForRelease.id, {
        status: releaseAction,
        reason: releaseReason.trim()
      });
      setReleasing(false);
      setSelectedBatchForRelease(null);
      setReleaseReason('');
      toast.success(`Batch ${selectedBatchForRelease.batch_no} status updated to ${releaseAction}.`);
      loadData();
    } catch (err: any) {
      setReleasing(false);
      toast.error('Status update failed: ' + err.message);
    }
  };

  const handleViewLabTests = async (b: any) => {
    setSelectedBatchForTests(b);
    setLoadingTests(true);
    try {
      const res = await api.getLabTests({ batch_no: b.batch_no });
      const tests = Array.isArray(res) ? res : (res?.items || []);
      setBatchLabTests(tests);
    } catch (err: any) {
      toast.error('Failed to load lab tests: ' + err.message);
    } finally {
      setLoadingTests(false);
    }
  };

  const filteredBatches = batches.filter(b => {
    if (selectedProductFilter !== 'ALL' && b.product_id !== selectedProductFilter) return false;
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNo = (b.batch_no || '').toLowerCase().includes(q);
      const matchProd = (b.product_name || '').toLowerCase().includes(q);
      const matchCamp = (b.campaign || '').toLowerCase().includes(q);
      if (!matchNo && !matchProd && !matchCamp) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Batch Register</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
              Quality Operations & Batch Disposition
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Commercial batch records, production genealogy, compounding timestamps, and QA lot disposition release sign-offs.
          </p>
        </div>

        <button
          onClick={() => {
            if (products.length > 0) {
              setSelectedProductId(products[0].id);
              const forms = formulations.filter(f => f.product_id === products[0].id);
              if (forms.length > 0) setSelectedFormulationId(forms[0].id);
            }
            setShowCreateModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Production Batch
        </button>
      </div>

      {/* 2. Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Batches</span>
            <Database className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{batches.length}</div>
          <span className="text-[10px] text-slate-400">Recorded production lots</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">In Process</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">
            {batches.filter(b => b.status === 'IN_PROCESS').length}
          </div>
          <span className="text-[10px] text-slate-400">Active manufacturing & QC testing</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Released Batches</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700">
            {batches.filter(b => b.status === 'RELEASED').length}
          </div>
          <span className="text-[10px] text-slate-400">QA authorized for commercial distribution</span>
        </div>

        <div className="bg-white rounded-md border border-slate-200/80 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Quarantine / Hold</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-700">
            {batches.filter(b => b.status === 'ON_HOLD' || b.status === 'REJECTED' || b.status === 'QUARANTINE').length}
          </div>
          <span className="text-[10px] text-slate-400">Under deviation / OOS containment</span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by batch number, product, campaign..."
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
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-slate-50 text-slate-700 focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="IN_PROCESS">IN_PROCESS</option>
            <option value="RELEASED">RELEASED</option>
            <option value="ON_HOLD">ON_HOLD</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </div>

      {/* 4. Batches Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                <th className="py-2.5 px-3">Batch Number</th>
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">Formulation BOM</th>
                <th className="py-2.5 px-3">Batch Size</th>
                <th className="py-2.5 px-3">Manufacturing Date</th>
                <th className="py-2.5 px-3">Campaign</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Release Disposition</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Loading Batch Register...
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No batch records found.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                      {b.batch_no}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {b.product_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                      {b.formulation_code || 'Standard BOM'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {b.batch_size?.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                      {b.manufacturing_date || (b.start_time ? b.start_time.slice(0, 10) : '—')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {b.campaign}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        b.status === 'RELEASED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : b.status === 'IN_PROCESS'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {b.released_by ? (
                        <span className="text-emerald-700 font-medium">
                          Authorized ({b.released_by})
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Pending QA Disposition</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewLabTests(b)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs cursor-pointer transition-colors"
                          title="View all QC lab tests recorded for this batch"
                        >
                          <FlaskConical className="w-3 h-3 text-slate-500" />
                          QC Tests
                        </button>
                        <button
                          onClick={() => {
                            setSelectedBatchForRelease(b);
                            setReleaseAction(b.status === 'RELEASED' ? 'ON_HOLD' : 'RELEASED');
                            setReleaseReason('');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs cursor-pointer transition-colors"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          Disposition
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Create Batch Modal */}
      {showCreateModal && (
        <ModalOverlay label="Create Production Batch" onClose={() => setShowCreateModal(false)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Initiate Manufacturing Batch Record</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBatch} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Batch Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PCM-2026-102"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono uppercase focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Product <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={selectedProductId}
                    onChange={(e) => {
                      setSelectedProductId(e.target.value);
                      const fList = formulations.filter(f => f.product_id === e.target.value);
                      if (fList.length > 0) setSelectedFormulationId(fList[0].id);
                      else setSelectedFormulationId('');
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="" disabled>Select product...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Linked Formulation BOM
                  </label>
                  <select
                    value={selectedFormulationId}
                    onChange={(e) => setSelectedFormulationId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900"
                  >
                    <option value="">Default Standard Recipe</option>
                    {availableFormulations.map(f => (
                      <option key={f.id} value={f.id}>{f.code} ({f.version}) - {f.status}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Manufacturing Line</label>
                  <input
                    type="text"
                    value={lineId}
                    onChange={(e) => setLineId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Batch Size (Units)</label>
                  <input
                    type="number"
                    value={batchSize}
                    onChange={(e) => setBatchSize(parseFloat(e.target.value) || 100000)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Campaign</label>
                  <input
                    type="text"
                    value={campaign}
                    onChange={(e) => setCampaign(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono focus:ring-1 focus:ring-slate-900"
                  />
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
                  {submitting ? 'Creating...' : 'Create Batch'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* 6. Batch Disposition Modal */}
      {selectedBatchForRelease && (
        <ModalOverlay label="Batch Quality Disposition" onClose={() => setSelectedBatchForRelease(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Batch Disposition: {selectedBatchForRelease.batch_no}
                </h3>
              </div>
              <button
                onClick={() => setSelectedBatchForRelease(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteStatusUpdate} className="p-5 space-y-3.5 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded text-slate-700">
                <span className="font-bold">Product:</span> {selectedBatchForRelease.product_name}
                <br />
                <span className="font-bold">Current Status:</span> {selectedBatchForRelease.status}
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Target Disposition Decision</label>
                <select
                  value={releaseAction}
                  onChange={(e) => setReleaseAction(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-semibold focus:ring-1 focus:ring-slate-900"
                >
                  <option value="RELEASED">RELEASED (Authorized for commercial distribution)</option>
                  <option value="ON_HOLD">ON_HOLD (Quarantine under QA containment)</option>
                  <option value="REJECTED">REJECTED (Permanent lot rejection / disposal)</option>
                  <option value="IN_PROCESS">IN_PROCESS (Return to active compounding)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Electronic Signature & Review Comments <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter mandatory QA disposition review summary and verification notes..."
                  value={releaseReason}
                  onChange={(e) => setReleaseReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-slate-900 text-slate-800"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBatchForRelease(null)}
                  className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={releasing}
                  className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {releasing ? 'Signing...' : 'Sign Disposition'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}

      {/* 7. Linked Lab Tests Modal */}
      {selectedBatchForTests && (
        <ModalOverlay label="Batch Lab Tests" onClose={() => setSelectedBatchForTests(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  QC Lab Tests for Batch {selectedBatchForTests.batch_no}
                </h3>
              </div>
              <button
                onClick={() => setSelectedBatchForTests(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto text-xs space-y-3">
              {loadingTests ? (
                <div className="py-8 text-center text-slate-400">Loading batch lab test records...</div>
              ) : batchLabTests.length === 0 ? (
                <div className="py-8 text-center text-slate-400">
                  No QC lab tests recorded for this batch yet.
                </div>
              ) : (
                <div className="border border-slate-200 rounded divide-y divide-slate-100">
                  {batchLabTests.map((t) => (
                    <div key={t.id} className="p-3 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{t.cqa_name}</span>
                          <span className={`px-2 py-0.2 rounded text-[10px] font-bold ${
                            t.status === 'PASS' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}>
                            {t.status}
                          </span>
                        </div>
                        <span className="text-slate-500 text-[11px] mt-0.5 block">
                          Reading: <strong className="text-slate-800">{t.reading} {t.unit}</strong> (Limits: {t.lsl} – {t.usl} {t.unit}) · Method: {t.test_method}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        Analyst: {t.analyst}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedBatchForTests(null)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium rounded text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

