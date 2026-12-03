import React, { useState, useEffect, useCallback } from 'react';
import {
  FlaskConical,
  Search,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  FileText,
  Activity,
  Sparkles,
  ShieldAlert,
  Upload,
  Sliders,
  RefreshCw,
  Clock,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { api } from '../../lib/api';

export interface AnalyticalRecord {
  case_id: string;
  type: 'OOS' | 'OOT' | 'OOS+OOT' | 'OOL' | 'PASS';
  classifications?: string[];
  title?: string;
  product_id: string;
  product_name: string;
  batch_no: string;
  parameter_type?: string;
  parameter_name: string;
  test_name: string;
  test_method: string;
  method?: string;
  observed_value: number;
  unit: string;
  lower_limit?: number | null;
  upper_limit?: number | null;
  target_value?: number | null;
  specification_limits: string;
  deviation_amount: number;
  historical_mean?: number | null;
  historical_sd?: number | null;
  z_score?: number | null;
  t0_value?: number | null;
  pct_change_from_baseline: number;
  pct_change_from_t0: number;
  stability_slope_per_month?: number | null;
  test_date: string;
  testing_date?: string;
  stability_time_point: string;
  analyst?: string;
  source_document: string;
  source_page_ref?: string;
  status?: string;
  is_ool: boolean;
  is_oos: boolean;
  is_oot: boolean;
  classification_reason?: string;
  disposition_disclaimer?: string;
}

export const OOSOOTAnalyticalReviewView: React.FC<{ onNavigateToRCA?: (prefill: any) => void }> = ({
  onNavigateToRCA,
}) => {
  const [records, setRecords] = useState<AnalyticalRecord[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    total_records: 0,
    oos_count: 0,
    oot_count: 0,
    oos_and_oot_count: 0,
    within_spec_oot_count: 0,
    ool_count: 0,
    pass_count: 0,
  });
  const [visualizations, setVisualizations] = useState<any>({
    assay_trend: [],
    dissolution_trend: [],
    stability_profiles: [],
  });
  const [filterOptions, setFilterOptions] = useState<{
    products: string[];
    batches: string[];
    tests: string[];
    timepoints: string[];
  }>({ products: [], batches: [], tests: [], timepoints: [] });

  // Interactive Filters & Configurable OOT Criteria
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [filterProduct, setFilterProduct] = useState<string>('ALL');
  const [filterBatch, setFilterBatch] = useState<string>('ALL');
  const [filterTest, setFilterTest] = useState<string>('ALL');
  const [filterTimePoint, setFilterTimePoint] = useState<string>('ALL');

  const [ootStabilityPct, setOotStabilityPct] = useState<number>(5.0);
  const [ootAssayPct, setOotAssayPct] = useState<number>(2.5);
  const [ootZThreshold, setOotZThreshold] = useState<number>(2.0);
  const [activeChartTab, setActiveChartTab] = useState<'assay' | 'dissolution' | 'stability'>('assay');

  const [loading, setLoading] = useState<boolean>(false);
  const [selectedRecord, setSelectedRecord] = useState<AnalyticalRecord | null>(null);
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [initiatingId, setInitiatingId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAnalyticalReviewAnalytics({
        product_name: filterProduct,
        batch_no: filterBatch,
        test_name: filterTest,
        stability_time_point: filterTimePoint,
        classification: filterClass,
        oot_stability_pct_threshold: ootStabilityPct,
        oot_assay_pct_threshold: ootAssayPct,
        oot_z_threshold: ootZThreshold,
      });
      setRecords(res.records || []);
      setAlerts(res.alerts || []);
      if (res.summary) setSummary(res.summary);
      if (res.visualizations) setVisualizations(res.visualizations);
      if (res.filters) setFilterOptions(res.filters);
    } catch (err) {
      console.error('Failed to load OOS/OOT analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [
    filterProduct,
    filterBatch,
    filterTest,
    filterTimePoint,
    filterClass,
    ootStabilityPct,
    ootAssayPct,
    ootZThreshold,
  ]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const filteredRecords = records.filter((rec) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (rec.case_id || '').toLowerCase().includes(q) ||
      (rec.batch_no || '').toLowerCase().includes(q) ||
      (rec.product_id || '').toLowerCase().includes(q) ||
      (rec.product_name || '').toLowerCase().includes(q) ||
      (rec.test_name || '').toLowerCase().includes(q) ||
      (rec.test_method || '').toLowerCase().includes(q) ||
      (rec.source_document || '').toLowerCase().includes(q)
    );
  });

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    setUploadResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.uploadAnalyticalReport(formData);
      setUploadResult(res);
      await loadAnalytics();
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to upload analytical report.');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadSampleCsv = async () => {
    const csvContent = [
      'product_id,product_name,batch_id,test_name,method,observed_value,unit,lower_limit,upper_limit,testing_date,stability_time_point',
      'PRD-PCM-500,Paracetamol 500mg Tablets,BTH-2026-905,Assay,HPLC (STP-PCM-001),94.1,%,95.0,105.0,2026-03-30,T6M',
      'PRD-PCM-500,Paracetamol 500mg Tablets,BTH-2026-905,Dissolution,USP Apparatus II (Paddle <711>),82.4,%,80.0,100.0,2026-03-30,T6M',
      'PRD-PCM-500,Paracetamol 500mg Tablets,BTH-2026-905,In-Process Blend Uniformity,HPLC In-Process Lab (STP-IPC-004),94.4,%,95.0,105.0,2026-03-29,In-Process Lab',
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const sampleFile = new File([blob], 'Lab_Analytical_Stability_Export_905.csv', { type: 'text/csv' });
    await handleFileUpload(sampleFile);
  };

  const handleInitiateInvestigation = async (recOrAlert: any) => {
    const idKey = recOrAlert.case_id || recOrAlert.alert_id || 'OOS';
    setInitiatingId(idKey);
    try {
      const payload = recOrAlert.investigation_prefill || {
        case_id: recOrAlert.case_id,
        type: recOrAlert.type,
        product_id: recOrAlert.product_id,
        product_name: recOrAlert.product_name,
        batch_no: recOrAlert.batch_no,
        test_name: recOrAlert.test_name || recOrAlert.parameter_name,
        test_method: recOrAlert.test_method || recOrAlert.method,
        observed_value: recOrAlert.observed_value,
        unit: recOrAlert.unit,
        specification_limits: recOrAlert.specification_limits,
        deviation_amount: recOrAlert.deviation_amount,
        stability_time_point: recOrAlert.stability_time_point,
        pct_change_from_baseline: recOrAlert.pct_change_from_baseline,
        pct_change_from_t0: recOrAlert.pct_change_from_t0,
        source_document: recOrAlert.source_document,
        source_page_ref: recOrAlert.source_page_ref,
        description: recOrAlert.classification_reason || recOrAlert.rationale,
      };
      const res = await api.initiateOOSOOTInvestigation(payload);
      const prefill = res.prefill || payload;
      if (onNavigateToRCA) {
        onNavigateToRCA(prefill);
      }
    } catch (err) {
      // Fallback direct prefill navigation if user role is read-only
      if (onNavigateToRCA) {
        onNavigateToRCA(
          recOrAlert.investigation_prefill || {
            title: `${recOrAlert.type} Investigation: ${recOrAlert.test_name} on Batch ${recOrAlert.batch_no}`,
            source_type: recOrAlert.type,
            batch_number: recOrAlert.batch_no,
            parameter: recOrAlert.test_name,
            observed_value: `${recOrAlert.observed_value} ${recOrAlert.unit}`,
            description: recOrAlert.classification_reason || recOrAlert.rationale,
          }
        );
      }
    } finally {
      setInitiatingId(null);
    }
  };

  const renderClassificationBadges = (rec: AnalyticalRecord) => {
    const badges: React.ReactNode[] = [];
    if (rec.is_oos && rec.is_oot) {
      badges.push(
        <span
          key="oos-oot"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-300"
        >
          OOS + OOT
        </span>
      );
    } else {
      if (rec.is_oos) {
        badges.push(
          <span
            key="oos"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
          >
            OOS
          </span>
        );
      }
      if (rec.is_oot) {
        badges.push(
          <span
            key="oot"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200"
          >
            OOT {!rec.is_oos ? '(Within Spec)' : ''}
          </span>
        );
      }
    }
    if (rec.is_ool) {
      badges.push(
        <span
          key="ool"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200"
        >
          OOL (Process)
        </span>
      );
    }
    if (!rec.is_oos && !rec.is_oot && !rec.is_ool) {
      badges.push(
        <span
          key="pass"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
        >
          Within Spec
        </span>
      );
    }
    return <div className="flex flex-wrap gap-1">{badges}</div>;
  };

  const currentBatchTrendData =
    activeChartTab === 'assay' ? visualizations.assay_trend || [] : visualizations.dissolution_trend || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <FlaskConical className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              OOS / OOT Analytical Laboratory Review & Stability Surveillance
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-3xl leading-relaxed">
            Automated laboratory report extraction, approved specification compliance (OOS), historical &amp; stability
            time-point trend detection (OOT), and 1-click AI Root Cause Investigation integration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Lab Report (PDF / CSV / XLSX)
          </button>
          <button
            onClick={loadAnalytics}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer transition"
            title="Refresh Analytical Evaluation"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 text-rose-900 space-y-1 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-rose-700 flex items-center gap-1.5 text-xs">
              <ShieldAlert className="w-4 h-4" />
              OOS Excursions
            </span>
            <span className="text-lg font-extrabold font-mono text-rose-800">{summary.oos_count}</span>
          </div>
          <p className="text-[11px] text-rose-800 leading-snug">
            Outside approved specification acceptance criteria (including in-process lab tests).
          </p>
        </div>

        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 space-y-1 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-800 flex items-center gap-1.5 text-xs">
              <TrendingUp className="w-4 h-4" />
              Within-Spec OOT
            </span>
            <span className="text-lg font-extrabold font-mono text-amber-900">{summary.within_spec_oot_count}</span>
          </div>
          <p className="text-[11px] text-amber-800 leading-snug">
            Complies with specification limits but exhibits abnormal historical or stability drift.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 text-purple-900 space-y-1 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-purple-800 flex items-center gap-1.5 text-xs">
              <AlertTriangle className="w-4 h-4" />
              Dual OOS + OOT
            </span>
            <span className="text-lg font-extrabold font-mono text-purple-900">{summary.oos_and_oot_count}</span>
          </div>
          <p className="text-[11px] text-purple-800 leading-snug">
            Results simultaneously breaching approved specification limits and trend criteria.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 space-y-1 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-blue-700 flex items-center gap-1.5 text-xs">
              <Activity className="w-4 h-4" />
              Process OOL
            </span>
            <span className="text-lg font-extrabold font-mono text-blue-800">{summary.ool_count}</span>
          </div>
          <p className="text-[11px] text-blue-800 leading-snug">
            Manufacturing operating boundary excursions (tracked separately from lab OOS).
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-900 space-y-1 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-700 flex items-center gap-1.5 text-xs">
              <CheckCircle2 className="w-4 h-4" />
              Within Spec &amp; Trend
            </span>
            <span className="text-lg font-extrabold font-mono text-emerald-800">{summary.pass_count}</span>
          </div>
          <p className="text-[11px] text-emerald-800 leading-snug">
            Analytical results conforming to both specification limits and historical trend bounds.
          </p>
        </div>
      </div>

      {/* Automated OOS / OOT Alerts Banner */}
      {alerts.length > 0 && (
        <div className="bg-white border border-rose-200/90 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900">
                Active Analytical OOS &amp; OOT Surveillance Alerts ({alerts.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              Alerts trigger Phase I/II laboratory &amp; QA investigation; they do not automatically declare a batch defective.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
            {alerts.slice(0, 6).map((alt) => (
              <div
                key={alt.alert_id}
                className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2 ${
                  alt.is_oos && alt.is_oot
                    ? 'bg-purple-50/50 border-purple-200'
                    : alt.is_oos
                    ? 'bg-rose-50/50 border-rose-200'
                    : 'bg-amber-50/50 border-amber-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {alt.case_id} • {alt.batch_no} ({alt.stability_time_point})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        alt.is_oos && alt.is_oot
                          ? 'bg-purple-100 text-purple-800 border-purple-300'
                          : alt.is_oos
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {alt.type}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-800">
                    {alt.product_name} ({alt.product_id}) — {alt.test_name} [{alt.method}]
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    Observed: <strong>{alt.observed_value} {alt.unit}</strong> | Spec: <strong>{alt.specification_limits}</strong> | Dev: <strong>{alt.deviation_amount >= 0 ? `+${alt.deviation_amount}` : alt.deviation_amount} {alt.unit}</strong> | Shift vs Baseline: <strong>{alt.pct_change_from_baseline >= 0 ? `+${alt.pct_change_from_baseline}` : alt.pct_change_from_baseline}%</strong>
                    {alt.pct_change_from_t0 ? ` | vs T0: ${alt.pct_change_from_t0 >= 0 ? '+' : ''}${alt.pct_change_from_t0}%` : ''}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">{alt.rationale}</p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                  <span className="text-[10px] text-slate-500 font-mono">
                    Source: {alt.source_document} ({alt.source_page_ref})
                  </span>
                  <button
                    onClick={() => handleInitiateInvestigation(alt)}
                    disabled={initiatingId === alt.case_id}
                    className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <Sparkles className="w-3 h-3" />
                    {initiatingId === alt.case_id ? 'Initializing...' : 'Initiate AI Investigation'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Visualization Panel */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Analytical Trends, Historical Benchmarking &amp; Stability Time-Point Progression
            </h2>
            <p className="text-xs text-slate-500">
              Visualizes batch-wise Assay &amp; Dissolution vs. approved specification limits (LSL/USL), historical
              benchmark mean, OOT warning bands, and stability degradation curves (T0 → T24M).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveChartTab('assay')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                activeChartTab === 'assay'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Assay Batch Trend &amp; Benchmark
            </button>
            <button
              onClick={() => setActiveChartTab('dissolution')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                activeChartTab === 'dissolution'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Dissolution Batch Trend
            </button>
            <button
              onClick={() => setActiveChartTab('stability')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                activeChartTab === 'stability'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Stability Curve (T0 → T24M)
            </button>
          </div>
        </div>

        {/* Configurable OOT Criteria Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50/80 border border-slate-200/80 rounded-lg p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 font-medium flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-blue-600" />
              Assay OOT Drift Threshold (%):
            </span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="15"
              value={ootAssayPct}
              onChange={(e) => setOotAssayPct(parseFloat(e.target.value) || 2.5)}
              className="w-20 px-2 py-1 bg-white border border-slate-300 rounded font-mono text-right font-bold text-slate-900"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 font-medium flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-amber-600" />
              Dissolution / Stability OOT (%):
            </span>
            <input
              type="number"
              step="0.5"
              min="1.0"
              max="25"
              value={ootStabilityPct}
              onChange={(e) => setOotStabilityPct(parseFloat(e.target.value) || 5.0)}
              className="w-20 px-2 py-1 bg-white border border-slate-300 rounded font-mono text-right font-bold text-slate-900"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 font-medium flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-purple-600" />
              Historical Benchmark Z-Score (σ):
            </span>
            <input
              type="number"
              step="0.25"
              min="1.0"
              max="4.0"
              value={ootZThreshold}
              onChange={(e) => setOotZThreshold(parseFloat(e.target.value) || 2.0)}
              className="w-20 px-2 py-1 bg-white border border-slate-300 rounded font-mono text-right font-bold text-slate-900"
            />
          </div>
        </div>

        {/* Chart Area */}
        <div className="h-72 w-full">
          {activeChartTab !== 'stability' ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={currentBatchTrendData} margin={{ top: 10, right: 25, left: 5, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="batch_no" tick={{ fontSize: 11 }} />
                <YAxis
                  domain={activeChartTab === 'assay' ? [91, 106] : [72, 102]}
                  tick={{ fontSize: 11 }}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#cbd5e1' }}
                  formatter={(value: any, name: string) => [`${value}%`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {currentBatchTrendData[0]?.lower_limit != null && (
                  <ReferenceLine
                    y={currentBatchTrendData[0].lower_limit}
                    stroke="#e11d48"
                    strokeDasharray="5 5"
                    label={{ value: `LSL (${currentBatchTrendData[0].lower_limit}%)`, fill: '#e11d48', fontSize: 10 }}
                  />
                )}
                {currentBatchTrendData[0]?.upper_limit != null && (
                  <ReferenceLine
                    y={currentBatchTrendData[0].upper_limit}
                    stroke="#e11d48"
                    strokeDasharray="5 5"
                    label={{ value: `USL (${currentBatchTrendData[0].upper_limit}%)`, fill: '#e11d48', fontSize: 10 }}
                  />
                )}
                {currentBatchTrendData[0]?.oot_lower_band != null && (
                  <ReferenceLine
                    y={currentBatchTrendData[0].oot_lower_band}
                    stroke="#d97706"
                    strokeDasharray="3 3"
                    label={{
                      value: `OOT Lower Alert (${currentBatchTrendData[0].oot_lower_band}%)`,
                      fill: '#d97706',
                      fontSize: 10,
                    }}
                  />
                )}
                <Bar dataKey="observed_value" name="Batch Observed Result (%)" barSize={28} radius={[4, 4, 0, 0]}>
                  {currentBatchTrendData.map((entry: any, index: number) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        entry.is_oos && entry.is_oot
                          ? '#7e22ce'
                          : entry.is_oos
                          ? '#e11d48'
                          : entry.is_oot
                          ? '#f59e0b'
                          : '#2563eb'
                      }
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="historical_mean"
                  name="Historical Baseline Mean (%)"
                  stroke="#0f766e"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={visualizations.stability_profiles || []}
                margin={{ top: 10, right: 25, left: 5, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time_point" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[72, 105]} tick={{ fontSize: 11 }} unit="%" />
                <YAxis yAxisId="right" orientation="right" domain={[-25, 5]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#cbd5e1' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine
                  yAxisId="left"
                  y={95}
                  stroke="#e11d48"
                  strokeDasharray="5 5"
                  label={{ value: 'Assay LSL (95%)', fill: '#e11d48', fontSize: 10 }}
                />
                <ReferenceLine
                  yAxisId="left"
                  y={80}
                  stroke="#be123c"
                  strokeDasharray="4 4"
                  label={{ value: 'Dissolution Q Limit (80%)', fill: '#be123c', fontSize: 10 }}
                />
                <ReferenceLine
                  yAxisId="right"
                  y={-ootStabilityPct}
                  stroke="#d97706"
                  strokeDasharray="3 3"
                  label={{ value: `OOT Shift (-${ootStabilityPct}%)`, fill: '#d97706', fontSize: 10 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="assay_value"
                  name="Stability Assay (%)"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="dissolution_value"
                  name="Stability Dissolution (%)"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Bar
                  yAxisId="right"
                  dataKey="dissolution_pct_change_t0"
                  name="Dissolution % Change from T0"
                  fill="#f59e0b"
                  barSize={18}
                  opacity={0.75}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Product ID, Batch, Test, Method, Document..."
            className="w-full pl-10 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={filterProduct}
          onChange={(e) => setFilterProduct(e.target.value)}
          className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium cursor-pointer"
        >
          <option value="ALL">All Products</option>
          {filterOptions.products.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={filterTest}
          onChange={(e) => setFilterTest(e.target.value)}
          className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium cursor-pointer"
        >
          <option value="ALL">All Analytical Tests</option>
          {filterOptions.tests.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={filterTimePoint}
          onChange={(e) => setFilterTimePoint(e.target.value)}
          className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium cursor-pointer"
        >
          <option value="ALL">All Stability Time Points</option>
          {filterOptions.timepoints.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>

        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 font-medium cursor-pointer"
        >
          <option value="ALL">All Classifications ({records.length})</option>
          <option value="OOS">OOS (Includes OOS+OOT)</option>
          <option value="OOT">OOT (Includes Within-Spec &amp; OOS+OOT)</option>
          <option value="OOS+OOT">Concurrent OOS + OOT Only</option>
          <option value="OOL">OOL (Process Boundary Only)</option>
          <option value="PASS">Within Spec &amp; Trend</option>
        </select>
      </div>

      {/* Analytical Laboratory Review Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Case / Batch / Product ID</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">Test Name &amp; Method</th>
                <th className="py-3 px-4">Time Point &amp; Date</th>
                <th className="py-3 px-4">Observed Result</th>
                <th className="py-3 px-4">Approved Spec Limits</th>
                <th className="py-3 px-4">Deviation / % Shift</th>
                <th className="py-3 px-4">Source Evidence</th>
                <th className="py-3 px-4 text-right">Investigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((rec) => (
                <tr key={rec.case_id} className="hover:bg-slate-50/80 transition">
                  <td className="py-3 px-4">
                    <span className="font-mono font-bold text-blue-700 block">{rec.case_id}</span>
                    <span className="text-[11px] text-slate-700 font-mono block">Batch: {rec.batch_no}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {rec.product_id} • {rec.product_name}
                    </span>
                  </td>
                  <td className="py-3 px-4">{renderClassificationBadges(rec)}</td>
                  <td className="py-3 px-4">
                    <span className="font-bold text-slate-900 block">{rec.test_name}</span>
                    <span className="text-[11px] text-slate-500 font-mono">{rec.test_method}</span>
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold">
                      <Clock className="w-3 h-3 text-slate-500" />
                      {rec.stability_time_point}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">{rec.test_date}</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {rec.observed_value} {rec.unit}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700">{rec.specification_limits}</td>
                  <td className="py-3 px-4 font-mono">
                    <span
                      className={`block font-bold ${
                        rec.is_oos ? 'text-rose-700' : rec.is_oot ? 'text-amber-700' : 'text-slate-700'
                      }`}
                    >
                      Dev: {rec.deviation_amount >= 0 ? `+${rec.deviation_amount}` : rec.deviation_amount} {rec.unit}
                    </span>
                    {rec.parameter_type !== 'CPP' && (
                      <span className="text-[10px] text-slate-500 block">
                        vs Base: {rec.pct_change_from_baseline >= 0 ? `+${rec.pct_change_from_baseline}` : rec.pct_change_from_baseline}%
                        {rec.pct_change_from_t0
                          ? ` | vs T0: ${rec.pct_change_from_t0 >= 0 ? '+' : ''}${rec.pct_change_from_t0}%`
                          : ''}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] text-slate-800 flex items-center gap-1">
                      <FileText className="w-3 h-3 text-blue-600 shrink-0" />
                      {rec.source_document}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono block">{rec.source_page_ref || 'Page 1'}</span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setSelectedRecord(rec)}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold border border-slate-200 transition cursor-pointer"
                      >
                        Evidence
                      </button>
                      {(rec.is_oos || rec.is_oot || rec.is_ool) && (
                        <button
                          onClick={() => handleInitiateInvestigation(rec)}
                          disabled={initiatingId === rec.case_id}
                          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          AI RCA
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Analytical Report Modal */}
      {showUploadModal && (
        <ModalOverlay label="Upload Analytical Report" onClose={() => setShowUploadModal(false)}>
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Upload Laboratory Analytical Report (PDF / CSV / XLSX / JSON)
                </h3>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Automatically extracts <strong>Product ID</strong>, <strong>Batch ID</strong>, <strong>Test Name</strong>,{' '}
                <strong>Method</strong>, <strong>Observed Result</strong>, <strong>Units</strong>,{' '}
                <strong>Approved Specification Limits</strong>, <strong>Testing Date</strong>, and{' '}
                <strong>Stability Time Point</strong> while preserving the original file hash and page reference.
              </p>

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center space-y-3 bg-slate-50/50">
                <input
                  type="file"
                  id="analytical-report-upload"
                  accept=".pdf,.csv,.xlsx,.xls,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <label
                    htmlFor="analytical-report-upload"
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Extracting & Evaluating...' : 'Select PDF / CSV / XLSX Report'}
                  </label>
                  <button
                    type="button"
                    onClick={handleUploadSampleCsv}
                    disabled={uploading}
                    className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold cursor-pointer"
                  >
                    Load Sample Stability &amp; IPC Lab Report
                  </button>
                </div>
              </div>

              {uploadError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {uploadError}
                </div>
              )}

              {uploadResult && (
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900">
                      Extracted {uploadResult.extracted_count} Analytical Results from {uploadResult.filename}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-800">
                      SHA-256: {String(uploadResult.file_hash_sha256 || '').slice(0, 12)}...
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    OOS Detected: <strong>{uploadResult.oos_count}</strong> | OOT Detected:{' '}
                    <strong>{uploadResult.oot_count}</strong> | Dual OOS+OOT:{' '}
                    <strong>{uploadResult.oos_and_oot_count}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Record Evidence & Detail Modal */}
      {selectedRecord && (
        <ModalOverlay label="Analytical Result Review" onClose={() => setSelectedRecord(null)}>
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
                  <FlaskConical className="w-4 h-4" />
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Analytical Evidence &amp; Trend Evaluation: {selectedRecord.case_id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRecord(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <span className="text-slate-500 block mb-0.5">Classification</span>
                  {renderClassificationBadges(selectedRecord)}
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Product ID &amp; Name</span>
                  <span className="text-slate-900 font-semibold block">{selectedRecord.product_id}</span>
                  <span className="text-slate-600 text-[11px]">{selectedRecord.product_name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Batch &amp; Stability Station</span>
                  <span className="text-slate-900 font-mono font-bold">
                    {selectedRecord.batch_no} ({selectedRecord.stability_time_point})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Analytical Test &amp; Method</span>
                  <span className="text-slate-900 font-semibold block">{selectedRecord.test_name}</span>
                  <span className="text-slate-600 font-mono text-[11px]">{selectedRecord.test_method}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Testing Date &amp; Analyst</span>
                  <span className="text-slate-800 font-mono block">{selectedRecord.test_date}</span>
                  <span className="text-slate-600 text-[11px]">{selectedRecord.analyst || 'QC Analytical Lab'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Source Document &amp; Page</span>
                  <span className="text-blue-700 font-mono font-semibold block">{selectedRecord.source_document}</span>
                  <span className="text-slate-500 font-mono text-[11px]">{selectedRecord.source_page_ref || 'Page 1'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-500 block text-[10px] uppercase mb-1">Observed Result</span>
                  <span className="text-base font-bold text-slate-900 font-mono">
                    {selectedRecord.observed_value} {selectedRecord.unit}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-500 block text-[10px] uppercase mb-1">Approved Spec</span>
                  <span className="text-base font-bold text-slate-700 font-mono">
                    {selectedRecord.specification_limits}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-500 block text-[10px] uppercase mb-1">Deviation</span>
                  <span className="text-base font-bold text-rose-700 font-mono">
                    {selectedRecord.deviation_amount >= 0
                      ? `+${selectedRecord.deviation_amount}`
                      : selectedRecord.deviation_amount}{' '}
                    {selectedRecord.unit}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-500 block text-[10px] uppercase mb-1">% Shift vs Baseline</span>
                  <span className="text-base font-bold text-amber-700 font-mono">
                    {selectedRecord.pct_change_from_baseline >= 0
                      ? `+${selectedRecord.pct_change_from_baseline}`
                      : selectedRecord.pct_change_from_baseline}
                    %
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block mb-1 font-semibold">OOS / OOT Statistical &amp; Regulatory Rationale</span>
                <p className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-slate-800 leading-relaxed">
                  {selectedRecord.classification_reason}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900">
                <strong>Disposition Governance Notice:</strong> {selectedRecord.disposition_disclaimer}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
              <button
                onClick={() => setSelectedRecord(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const rec = selectedRecord;
                  setSelectedRecord(null);
                  handleInitiateInvestigation(rec);
                }}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Initiate AI Root Cause Investigation
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
