import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  FlaskConical,
  Search,
  Plus,
  Clock,
  CheckCircle,
  FileText,
  Activity,
  Layers,
  Building,
  RefreshCw,
  GitBranch,
  X,
  Database,
  ArrowRight,
  BookOpen
} from 'lucide-react';
import { api } from '../../lib/api';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { GlobalFilterBar } from '../../components/shared/GlobalFilterBar';
import { toast } from '../../lib/notifications';
import { RecordLabTestModal } from './RecordLabTestModal';
import { CreateOOSEventModal } from './CreateOOSEventModal';
import { InvestigationWorkbenchModal } from './InvestigationWorkbenchModal';
import { AIInsightsPanel } from './ai/AIInsightsPanel';

interface InvestigationsAndOOSViewProps {
  onNavigateTab?: (tab: string) => void;
  initialSubTab?: 'investigations' | 'lab-tests';
}

export const InvestigationsAndOOSView: React.FC<InvestigationsAndOOSViewProps> = ({
  onNavigateTab,
  initialSubTab = 'lab-tests'
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'investigations' | 'lab-tests'>(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const [investigations, setInvestigations] = useState<any[]>([]);
  const [labTests, setLabTests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { filters } = useGlobalFilters();

  // Search & Filter state for lab tests
  const [labTestFilterStatus, setLabTestFilterStatus] = useState<string>('ALL');
  const [labTestSearchQuery, setLabTestSearchQuery] = useState<string>('');

  // Modals
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [selectedTestForOOS, setSelectedTestForOOS] = useState<any | null>(null);
  const [selectedInvForWorkbench, setSelectedInvForWorkbench] = useState<string | null>(null);

  // Disposition Modal state
  const [selectedInvForDisposition, setSelectedInvForDisposition] = useState<any | null>(null);
  const [dispositionChoice, setDispositionChoice] = useState('Release');
  const [dispositionReason, setDispositionReason] = useState('');
  const [closeInvestigation, setCloseInvestigation] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = () => {
    setLoading(true);
    const filterParams: Record<string, any> = { page_size: 100 };
    if (filters.year && filters.year !== 'ALL') filterParams.year = filters.year;
    if (filters.quarter && filters.quarter !== 'ALL') filterParams.quarter = filters.quarter;
    if (filters.month && filters.month !== 'ALL') filterParams.month = filters.month;
    if (filters.department && filters.department !== 'ALL') filterParams.department = filters.department;

    Promise.all([
      api.getInvestigations(filterParams),
      api.getLabTests({ page_size: 100 })
    ])
      .then(([invRes, testRes]) => {
        setInvestigations(invRes.items || (Array.isArray(invRes) ? invRes : []));
        setLabTests((testRes as any)?.items || (Array.isArray(testRes) ? testRes : []));
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading investigations and lab tests:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, [filters.year, filters.quarter, filters.month, filters.department]);

  const handleSignDisposition = async () => {
    if (!selectedInvForDisposition || !dispositionReason) {
      toast.warning('Please provide mandatory Part 11 justification reason.');
      return;
    }
    try {
      setSubmitting(true);
      await api.setInvestigationDisposition(selectedInvForDisposition.id, {
        lot_disposition: dispositionChoice,
        reason: dispositionReason,
        close_investigation: closeInvestigation
      });
      setSubmitting(false);
      setSelectedInvForDisposition(null);
      setDispositionReason('');
      toast.success('Investigation lot disposition successfully signed.');
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Disposition error: ' + (err.message || 'Failed to sign disposition'));
    }
  };

  // Filter lab tests safely
  const safeLabTests = Array.isArray(labTests) ? labTests : ((labTests as any)?.items || []);
  const filteredLabTests = safeLabTests.filter((t: any) => {
    if (labTestFilterStatus !== 'ALL' && t.status !== labTestFilterStatus) return false;
    if (labTestSearchQuery.trim()) {
      const q = labTestSearchQuery.toLowerCase();
      const matchBatch = (t.batch_no || '').toLowerCase().includes(q);
      const matchProd = (t.product_name || '').toLowerCase().includes(q);
      const matchCqa = (t.cqa_name || '').toLowerCase().includes(q);
      const matchSample = (t.sample_id || '').toLowerCase().includes(q);
      if (!matchBatch && !matchProd && !matchCqa && !matchSample) return false;
    }
    return true;
  });

  const oosTestCount = safeLabTests.filter((t: any) => t.status === 'OOS').length;
  const openInvCount = investigations.filter((i) => i.status !== 'Closed').length;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              Investigations & Out of Specification (OOS)
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              FDA OOS Guidance & CDSCO Schedule M
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Analytical Lab Release Testing, Automated OOS Flagging, Phase I Lab Invalidation & Phase II Root Cause Dossiers
          </p>
        </div>

        {/* Sub-Tab Navigation Switcher */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
          <button
            onClick={() => setActiveSubTab('lab-tests')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'lab-tests'
                ? 'bg-white text-blue-700 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-blue-600" />
            QC Lab Test Analysis ({safeLabTests.length})
          </button>
          <button
            onClick={() => setActiveSubTab('investigations')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'investigations'
                ? 'bg-white text-amber-800 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            Formal Investigations ({investigations.length})
          </button>
        </div>
      </div>

      {/* Global Multi-Dimensional Filter Bar */}
      <GlobalFilterBar onRefresh={loadData} loading={loading} />

      {/* 2. Sub-Tab 1: QC Lab Test Analysis */}
      {activeSubTab === 'lab-tests' ? (
        <div className="space-y-3">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={labTestSearchQuery}
                  onChange={(e) => setLabTestSearchQuery(e.target.value)}
                  placeholder="Filter by Batch #, Product, CQA, Sample..."
                  className="w-full text-xs pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-md bg-slate-50 focus:bg-white focus:ring-1 focus:ring-blue-600 font-medium"
                />
              </div>
              <select
                value={labTestFilterStatus}
                onChange={(e) => setLabTestFilterStatus(e.target.value)}
                className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white font-medium text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="OOS">Out of Specification (OOS)</option>
                <option value="PASS">Pass (Within Limits)</option>
                <option value="OOT">Out of Trend (OOT)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={loadData}
                disabled={loading}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                title="Refresh lab tests"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              </button>
              <button
                onClick={() => setShowRecordModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Record QC Lab Test Result
              </button>
            </div>
          </div>

          {/* Analytical Release Testing Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Analytical Release Testing & Specification Evaluation
                </h3>
                <span className="text-[11px] text-slate-500 font-mono">
                  Linked to Products, Approved Release Specifications & Calibrated Equipment
                </span>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {filteredLabTests.length} tests displayed {oosTestCount > 0 && `(${oosTestCount} OOS flagged)`}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">Sample / Test Date</th>
                    <th className="py-2.5 px-3">Product / Formulation</th>
                    <th className="py-2.5 px-3">Batch Number</th>
                    <th className="py-2.5 px-3">Test Parameter (CQA)</th>
                    <th className="py-2.5 px-3">Observed Result</th>
                    <th className="py-2.5 px-3">Approved Limits</th>
                    <th className="py-2.5 px-3">Evaluation</th>
                    <th className="py-2.5 px-3">Method / Equipment</th>
                    <th className="py-2.5 px-3 text-right">QMS Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredLabTests.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        <div className="max-w-sm mx-auto space-y-2">
                          <FlaskConical className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="text-xs font-medium text-slate-600">
                            No analytical test records matching filters.
                          </p>
                          <button
                            onClick={() => setShowRecordModal(true)}
                            className="px-3 py-1 bg-blue-50 border border-blue-200 text-blue-700 rounded text-xs font-semibold hover:bg-blue-100 transition-colors cursor-pointer"
                          >
                            + Record QC Lab Test Result
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredLabTests.map((t: any) => {
                      const isOOS = t.status === 'OOS';
                      return (
                        <tr key={t.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="py-2.5 px-3.5 font-mono text-[11px] whitespace-nowrap">
                            <span className="font-bold text-slate-900 block">{t.sample_id || 'SMP-QC-01'}</span>
                            <span className="text-[10px] text-slate-400">
                              {t.timestamp ? new Date(t.timestamp).toLocaleDateString() : 'Today'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {t.product_name || 'Paracetamol Tablet'}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                            {t.batch_no || 'PCM-2026-101'}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {t.cqa_name}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded text-xs inline-block ${
                                isOOS ? 'bg-red-100 text-red-800 border border-red-300' : 'text-slate-900'
                              }`}
                            >
                              {t.reading} {t.unit || '%'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {t.lsl !== undefined && t.usl !== undefined
                              ? `${t.lsl} – ${t.usl} ${t.unit || '%'}`
                              : 'Spec Defined'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider font-mono border ${
                                isOOS
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap">
                            <span className="font-semibold block text-slate-800">{t.test_method || 'HPLC'}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{t.equipment_name || 'HPLC-04'}</span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {isOOS && !t.linked_event_id && !t.linked_event_no ? (
                              <button
                                onClick={() => setSelectedTestForOOS(t)}
                                className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs flex items-center gap-1 ml-auto"
                              >
                                <Plus className="w-3 h-3" />
                                Create OOS Event
                              </button>
                            ) : t.linked_event_no ? (
                              <button
                                onClick={() => {
                                  // Find linked investigation if exists
                                  const inv = investigations.find(
                                    (i) => i.event_id === t.linked_event_id || i.measurement_id === t.id
                                  );
                                  if (inv) {
                                    setSelectedInvForWorkbench(inv.id);
                                  } else {
                                    setActiveSubTab('investigations');
                                  }
                                }}
                                className="px-2 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded text-[11px] font-bold font-mono cursor-pointer ml-auto flex items-center gap-1"
                              >
                                {t.linked_event_no} →
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono">Within Release Limits</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* 3. Sub-Tab 2: Investigations & OOS Register */
        <div className="space-y-3">
          {/* AI Investigation Analytics */}
          <AIInsightsPanel
            moduleName="investigation"
            moduleTitle="Investigation"
            filters={{
              department: filters.department !== 'ALL' ? filters.department : undefined
            }}
            onSelectRecordId={(recId) => setSelectedInvForWorkbench(recId)}
          />

          {/* Regulatory & Workflow Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-600 uppercase block font-mono">
                Phase I Lab Checks
              </span>
              <p className="text-xs text-slate-700 mt-1">
                Analyst interview, sample chain-of-custody, instrument calibration check, glassware inspection.
              </p>
            </div>
            <div className="bg-white border border-blue-200 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-blue-50/20">
              <span className="text-[10px] font-bold text-blue-700 uppercase block font-mono">
                Phase II Manufacturing
              </span>
              <p className="text-xs text-slate-700 mt-1">
                Granulation sensor telemetry, compression force drift analysis, raw material lot COA verification.
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-emerald-50/20">
              <span className="text-[10px] font-bold text-emerald-700 uppercase block font-mono">
                21 CFR Part 11 Signoff
              </span>
              <p className="text-xs text-slate-700 mt-1">
                Authorized QA Manager disposition signature required before lot release or rework execution.
              </p>
            </div>
          </div>

          {/* Investigations Register Table */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Formal Phase I & II Investigations Register
                </h3>
                <span className="text-[11px] text-slate-500 font-mono">
                  CDSCO Schedule M & FDA OOS Guidance Traceability
                </span>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                {investigations.length} investigations ({openInvCount} in progress)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">Inv #</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Title / Batch</th>
                    <th className="py-2.5 px-3">Test Parameter</th>
                    <th className="py-2.5 px-3">Initial Result</th>
                    <th className="py-2.5 px-3">Phase I Conclusion</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Lot Disposition</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {investigations.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        <div className="max-w-sm mx-auto space-y-2">
                          <AlertTriangle className="w-8 h-8 text-amber-300 mx-auto" />
                          <p className="text-xs font-medium text-slate-600">
                            No OOS or Phase I/II laboratory investigation records found.
                          </p>
                          <button
                            onClick={() => setActiveSubTab('lab-tests')}
                            className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            View QC Lab Tests →
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    investigations.map((inv) => (
                      <tr key={inv.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700 whitespace-nowrap">
                          {inv.investigation_no}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {inv.investigation_type}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 max-w-xs truncate text-slate-900 font-semibold">
                          <div>{inv.title}</div>
                          {inv.batch_no && (
                            <span className="font-mono text-[10px] text-slate-400">Batch: {inv.batch_no}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                          {inv.test_parameter || 'General'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-red-600 font-mono whitespace-nowrap">
                          {inv.initial_result || 'OOS'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              inv.lab_error_identified
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {inv.lab_error_identified ? 'Lab Error (Invalidated)' : 'Manufacturing Cause'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              inv.status === 'Closed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              inv.lot_disposition === 'Release'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inv.lot_disposition === 'Reject'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {inv.lot_disposition}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedInvForWorkbench(inv.id)}
                              className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                              title="Open Full Investigation Dossier & Phase I Checklist"
                            >
                              Dossier →
                            </button>
                            <button
                              onClick={() => setSelectedInvForDisposition(inv)}
                              className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-700 cursor-pointer shadow-2xs"
                            >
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
        </div>
      )}

      {/* Record Lab Test Modal */}
      {showRecordModal && (
        <RecordLabTestModal
          onClose={() => setShowRecordModal(false)}
          onSuccess={(newTest) => {
            loadData();
            if (newTest.status === 'OOS') {
              setSelectedTestForOOS(newTest);
            }
          }}
        />
      )}

      {/* Create OOS Event Modal */}
      {selectedTestForOOS && (
        <CreateOOSEventModal
          test={selectedTestForOOS}
          onClose={() => setSelectedTestForOOS(null)}
          onSuccess={(res) => {
            loadData();
            setActiveSubTab('investigations');
            if (res.investigation?.id) {
              setSelectedInvForWorkbench(res.investigation.id);
            }
          }}
        />
      )}

      {/* Investigation Workbench Modal */}
      {selectedInvForWorkbench && (
        <InvestigationWorkbenchModal
          investigationId={selectedInvForWorkbench}
          onClose={() => setSelectedInvForWorkbench(null)}
          onRefreshList={loadData}
        />
      )}

      {/* Lot Disposition Modal */}
      {selectedInvForDisposition && (
        <ModalOverlay label="Lot Disposition Decision" onClose={() => setSelectedInvForDisposition(null)}>
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Sign Lot Disposition Decision</h3>
                <span className="text-[11px] text-slate-500 font-mono">
                  {selectedInvForDisposition.investigation_no} • {selectedInvForDisposition.title}
                </span>
              </div>
              <button
                onClick={() => setSelectedInvForDisposition(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 text-xs text-slate-700">
              <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-amber-900 text-[11px]">
                <strong>21 CFR Part 11 Regulatory Requirement:</strong> Executing lot disposition requires recorded
                justification and will stamp your digital signature in the GxP audit trail.
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Lot Disposition Verdict
                </label>
                <select
                  value={dispositionChoice}
                  onChange={(e) => setDispositionChoice(e.target.value)}
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white font-medium"
                >
                  <option value="Release">Release (Lab Error Confirmed & Overruled)</option>
                  <option value="Reject">Reject (Batch Quarantined & Destroyed)</option>
                  <option value="Rework">Rework / Reprocess (Under Approved Protocol)</option>
                  <option value="Quarantined">Hold in Quarantine</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Mandatory Disposition Justification
                </label>
                <textarea
                  rows={3}
                  value={dispositionReason}
                  onChange={(e) => setDispositionReason(e.target.value)}
                  placeholder="Detail scientific rationale, reference re-testing SOP or Phase II conclusion..."
                  className="w-full border border-slate-300 rounded p-2 text-xs focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="closeInvCheck"
                  checked={closeInvestigation}
                  onChange={(e) => setCloseInvestigation(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <label htmlFor="closeInvCheck" className="text-xs text-slate-700 font-medium">
                  Close formal investigation upon disposition signature
                </label>
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                onClick={() => setSelectedInvForDisposition(null)}
                className="px-3 py-1.5 border border-slate-200 hover:bg-slate-100 rounded text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSignDisposition}
                disabled={submitting || !dispositionReason}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Signing...' : 'Sign Disposition (21 CFR Part 11)'}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

