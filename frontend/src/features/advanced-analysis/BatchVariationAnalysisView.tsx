import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Layers,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  BarChart3,
  Sliders,
  Info,
  Activity,
  Upload,
  Play,
  RefreshCw,
  ShieldAlert,
  GitCompare,
  ArrowRight,
  History,
  CheckSquare,
  Square,
  Search,
  Calendar,
  Hash,
  BookOpen,
  X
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
  ScatterChart,
  Scatter,
  ZAxis,
  Cell
} from 'recharts';
import { api } from '../../lib/api';

interface CatalogBatch {
  batch_id: string;
  manufacturing_date: string | null;
  product_name: string | null;
  dataset_ids: string[];
  parameter_count: number;
  observation_count: number;
  source_documents: string[];
  suggested_role: 'baseline' | 'current';
}

interface CatalogParameter {
  parameter_name: string;
  parameter_type: 'CPP' | 'CQA';
  unit: string;
  process_step: string | null;
  lower_limit: number | null;
  upper_limit: number | null;
  target_value: number | null;
  batch_count: number;
  total_observations: number;
  avg_replicates_per_batch: number;
}

export const BatchVariationAnalysisView: React.FC<{ onNavigateToRCA?: (prefill: any) => void }> = ({
  onNavigateToRCA
}) => {
  // Catalog & Filters
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [products, setProducts] = useState<{ product_name: string; product_code: string | null }[]>([]);
  const [datasets, setDatasets] = useState<any[]>([]);
  const [catalogBatches, setCatalogBatches] = useState<CatalogBatch[]>([]);
  const [catalogParams, setCatalogParams] = useState<CatalogParameter[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<string>('Metformin 500mg ER Tablets');
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [batchSearch, setBatchSearch] = useState<string>('');

  // Cohort & Parameter Selection
  const [baselineBatchIds, setBaselineBatchIds] = useState<string[]>([]);
  const [currentBatchIds, setCurrentBatchIds] = useState<string[]>([]);
  const [selectedParams, setSelectedParams] = useState<string[]>([]);
  const [activeParamName, setActiveParamName] = useState<string>('Tablet Thickness');

  // Configurable Statistical Thresholds
  const [configOpen, setConfigOpen] = useState(false);
  const [configMeta, setConfigMeta] = useState<{ config_code: string; version: number; updated_by: string }>({
    config_code: 'DEFAULT',
    version: 1,
    updated_by: 'system'
  });
  const [configForm, setConfigForm] = useState<any>({
    alpha: 0.05,
    confidence_level: 95.0,
    t_test_variant: 'welch',
    variance_test: 'brown_forsythe',
    equivalence_margin_mode: 'percent_of_baseline',
    equivalence_margin_value: 2.0,
    tukey_iqr_multiplier: 1.5,
    modified_z_threshold: 3.5,
    prediction_interval_level: 99.0,
    control_chart_sigma_multiplier: 3.0,
    rsd_ratio_alert: 2.0,
    mean_shift_pct_alert: 3.0,
    correlation_min_abs_r: 0.5,
    correlation_multiplicity_correction: 'benjamini_hochberg'
  });
  const [configChangeReason, setConfigChangeReason] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Engine Analysis Results & Run History
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [runHistory, setRunHistory] = useState<any[]>([]);
  const [showRunHistory, setShowRunHistory] = useState(false);

  // Upload Dataset Modal (product code, product name, and details are auto-extracted from BMR / existing records)
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  // Uncertain BMR Extraction Verification State
  const [editingObsId, setEditingObsId] = useState<string | null>(null);
  const [editObsValue, setEditObsValue] = useState<string>('');
  const [editObsUnit, setEditObsUnit] = useState<string>('');
  const [editObsStage, setEditObsStage] = useState<string>('');
  const [editObsEquipment, setEditObsEquipment] = useState<string>('');
  const [verifyingObsId, setVerifyingObsId] = useState<string | null>(null);
  const [extractionFilter, setExtractionFilter] = useState<'ALL' | 'UNCERTAIN' | 'OOL'>('ALL');

  // Navigation & Highlighting from Alerts
  const [highlightedBatchId, setHighlightedBatchId] = useState<string | null>(null);
  const [activeSectionTab, setActiveSectionTab] = useState<'charts' | 'table' | 'extraction' | 'hypothesis' | 'matrix' | 'qbd' | 'methodology'>('charts');
  const [selectedCorrPairIdx, setSelectedCorrPairIdx] = useState<number>(0);

  const analysisSectionRef = useRef<HTMLDivElement | null>(null);
  const batchRowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  // Load Catalog & Config
  const loadCatalogAndConfig = async (
    prodName: string = selectedProduct,
    dsId: string = selectedDatasetId,
    dFrom: string = dateFrom,
    dTo: string = dateTo,
    bSearch: string = batchSearch,
    preserveSelection: boolean = false
  ) => {
    try {
      setCatalogLoading(true);
      setErrorMsg(null);
      const [cat, cfg, runs] = await Promise.all([
        api.getBatchVariationCatalog({
          product_name: prodName,
          dataset_id: dsId,
          date_from: dFrom || undefined,
          date_to: dTo || undefined,
          batch_search: bSearch || undefined
        }),
        api.getBatchVariabilityConfig(prodName),
        api.listBatchVariabilityRuns(prodName, 15)
      ]);

      setProducts(cat.products || []);
      setDatasets(cat.datasets || []);
      const bList: CatalogBatch[] = cat.batches || [];
      const pList: CatalogParameter[] = cat.parameters || [];
      setCatalogBatches(bList);
      setCatalogParams(pList);
      setRunHistory(runs || []);

      if (cfg?.effective_config) {
        setConfigForm((prev: any) => ({
          ...prev,
          ...cfg.effective_config,
          equivalence_margin_value:
            cfg.effective_config.equivalence_margin_value !== null &&
            cfg.effective_config.equivalence_margin_value !== undefined
              ? cfg.effective_config.equivalence_margin_value
              : 2.0
        }));
        setConfigMeta({
          config_code: cfg.config_code || 'DEFAULT',
          version: cfg.version || 1,
          updated_by: cfg.updated_by || 'system'
        });
      }

      if (!preserveSelection) {
        const baseIds = bList.filter((b) => b.suggested_role === 'baseline').map((b) => b.batch_id);
        const currIds = bList.filter((b) => b.suggested_role === 'current').map((b) => b.batch_id);
        setBaselineBatchIds(baseIds);
        setCurrentBatchIds(currIds.length > 0 ? currIds : bList.map((b) => b.batch_id));
        const allPNames = pList.map((p) => p.parameter_name);
        setSelectedParams(allPNames);
        if (allPNames.length > 0 && !allPNames.includes(activeParamName)) {
          setActiveParamName(allPNames[0]);
        }
        if (bList.length > 0 && allPNames.length > 0) {
          await executeAnalysisRun(
            prodName,
            dsId !== 'ALL' ? [dsId] : [],
            currIds.length > 0 ? currIds : bList.map((b) => b.batch_id),
            currIds.length > 0 ? baseIds : [],
            allPNames,
            {
              ...(cfg?.effective_config || configForm),
              equivalence_margin_value:
                cfg?.effective_config?.equivalence_margin_value ?? configForm.equivalence_margin_value
            }
          );
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load batch variability catalog.');
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    loadCatalogAndConfig(selectedProduct, selectedDatasetId, dateFrom, dateTo, batchSearch, false);
  }, [selectedProduct, selectedDatasetId]);

  const executeAnalysisRun = async (
    prodName: string = selectedProduct,
    dsIds: string[] = selectedDatasetId !== 'ALL' ? [selectedDatasetId] : [],
    currIds: string[] = currentBatchIds,
    baseIds: string[] = baselineBatchIds,
    paramNames: string[] = selectedParams,
    cfgOverrides: any = configForm
  ) => {
    if (currIds.length === 0 && baseIds.length === 0) {
      setErrorMsg('Select at least 3 batches across current or baseline cohorts to execute statistical analysis.');
      return;
    }
    if (paramNames.length === 0) {
      setErrorMsg('Select at least one Critical Process Parameter (CPP) or CQA.');
      return;
    }
    try {
      setAnalyzing(true);
      setErrorMsg(null);
      const cleanCfg = {
        ...cfgOverrides,
        alpha: Number(cfgOverrides.alpha),
        confidence_level: Number(cfgOverrides.confidence_level),
        tukey_iqr_multiplier: Number(cfgOverrides.tukey_iqr_multiplier),
        modified_z_threshold: Number(cfgOverrides.modified_z_threshold),
        prediction_interval_level: Number(cfgOverrides.prediction_interval_level),
        control_chart_sigma_multiplier: Number(cfgOverrides.control_chart_sigma_multiplier),
        rsd_ratio_alert: Number(cfgOverrides.rsd_ratio_alert),
        correlation_min_abs_r: Number(cfgOverrides.correlation_min_abs_r),
        equivalence_margin_value:
          cfgOverrides.equivalence_margin_value === '' || cfgOverrides.equivalence_margin_value === null
            ? null
            : Number(cfgOverrides.equivalence_margin_value),
        mean_shift_pct_alert:
          cfgOverrides.mean_shift_pct_alert === '' || cfgOverrides.mean_shift_pct_alert === null
            ? null
            : Number(cfgOverrides.mean_shift_pct_alert)
      };

      const res = await api.runBatchVariationStatistics({
        product_name: prodName,
        dataset_ids: dsIds,
        current_batch_ids: currIds,
        baseline_batch_ids: baseIds,
        parameter_names: paramNames,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        config_overrides: cleanCfg,
        persist_run: true
      });
      setAnalysisResult(res);
      if (res.parameters?.length > 0) {
        const names = res.parameters.map((p: any) => p.parameter_name);
        if (!names.includes(activeParamName)) {
          setActiveParamName(names[0]);
        }
      }
      const runs = await api.listBatchVariabilityRuns(prodName, 15);
      setRunHistory(runs || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Statistical variability analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveConfigToDB = async () => {
    try {
      setSavingConfig(true);
      setErrorMsg(null);
      const cleanCfg = {
        ...configForm,
        alpha: Number(configForm.alpha),
        confidence_level: Number(configForm.confidence_level),
        tukey_iqr_multiplier: Number(configForm.tukey_iqr_multiplier),
        modified_z_threshold: Number(configForm.modified_z_threshold),
        prediction_interval_level: Number(configForm.prediction_interval_level),
        control_chart_sigma_multiplier: Number(configForm.control_chart_sigma_multiplier),
        rsd_ratio_alert: Number(configForm.rsd_ratio_alert),
        correlation_min_abs_r: Number(configForm.correlation_min_abs_r),
        equivalence_margin_value:
          configForm.equivalence_margin_value === '' || configForm.equivalence_margin_value === null
            ? null
            : Number(configForm.equivalence_margin_value),
        mean_shift_pct_alert:
          configForm.mean_shift_pct_alert === '' || configForm.mean_shift_pct_alert === null
            ? null
            : Number(configForm.mean_shift_pct_alert)
      };
      const saved = await api.updateBatchVariabilityConfig({
        product_name: selectedProduct,
        config: cleanCfg,
        change_reason: configChangeReason || 'Updated statistical thresholds for batch variability analysis'
      });
      setConfigMeta({
        config_code: saved.config_code,
        version: saved.version,
        updated_by: saved.updated_by
      });
      setConfigOpen(false);
      await executeAnalysisRun(
        selectedProduct,
        selectedDatasetId !== 'ALL' ? [selectedDatasetId] : [],
        currentBatchIds,
        baselineBatchIds,
        selectedParams,
        cleanCfg
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUploadDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) return;
    try {
      setUploading(true);
      setErrorMsg(null);
      const fd = new FormData();
      uploadFiles.forEach((f) => fd.append('files', f));
      const created = await api.createBatchVariationDataset(fd);
      setUploadOpen(false);
      setUploadFiles([]);
      const detectedProduct = created.product_name || selectedProduct;
      setSelectedProduct(detectedProduct);
      setSelectedDatasetId(created.dataset_id || 'ALL');
      await loadCatalogAndConfig(detectedProduct, created.dataset_id || 'ALL', '', '', '', false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload batch variation dataset.');
    } finally {
      setUploading(false);
    }
  };

  const handleVerifyObservation = async (obs: any, saveEdits: boolean = false) => {
    if (!obs?.observation_id) return;
    try {
      setVerifyingObsId(obs.observation_id);
      setErrorMsg(null);
      const payload: any = {
        notes: 'QA verified extracted BMR value against original page reference'
      };
      if (saveEdits) {
        if (editObsValue !== '' && !Number.isNaN(Number(editObsValue))) {
          payload.observed_value = Number(editObsValue);
        }
        if (editObsUnit.trim()) payload.unit = editObsUnit.trim();
        if (editObsStage.trim()) payload.process_step = editObsStage.trim();
        if (editObsEquipment.trim()) payload.equipment_id = editObsEquipment.trim();
      }
      await api.verifyBMRObservation(obs.observation_id, payload);
      setEditingObsId(null);
      await executeAnalysisRun(
        selectedProduct,
        selectedDatasetId !== 'ALL' ? [selectedDatasetId] : [],
        currentBatchIds,
        baselineBatchIds,
        selectedParams,
        configForm
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to verify BMR observation.');
    } finally {
      setVerifyingObsId(null);
    }
  };

  const handleLoadHistoricalRun = async (runId: string) => {
    try {
      setAnalyzing(true);
      const detail = await api.getBatchVariabilityRunDetail(runId);
      if (detail?.results) {
        setAnalysisResult({
          ...detail.results,
          run_code: detail.run_code,
          run_id: detail.id,
          executed_by: detail.executed_by,
          executed_at: detail.created_at
        });
        setCurrentBatchIds(detail.current_batch_ids || []);
        setBaselineBatchIds(detail.baseline_batch_ids || []);
        setShowRunHistory(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load persisted run.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Batch role toggle helper: cycles Baseline -> Current -> Excluded -> Baseline
  const setBatchRole = (batchId: string, role: 'baseline' | 'current' | 'excluded') => {
    if (role === 'baseline') {
      setCurrentBatchIds((prev) => prev.filter((id) => id !== batchId));
      setBaselineBatchIds((prev) => (prev.includes(batchId) ? prev : [...prev, batchId]));
    } else if (role === 'current') {
      setBaselineBatchIds((prev) => prev.filter((id) => id !== batchId));
      setCurrentBatchIds((prev) => (prev.includes(batchId) ? prev : [...prev, batchId]));
    } else {
      setBaselineBatchIds((prev) => prev.filter((id) => id !== batchId));
      setCurrentBatchIds((prev) => prev.filter((id) => id !== batchId));
    }
  };

  const toggleParameter = (paramName: string) => {
    setSelectedParams((prev) =>
      prev.includes(paramName) ? prev.filter((p) => p !== paramName) : [...prev, paramName]
    );
  };

  // Active Parameter Analysis Object
  const activeParamData = useMemo(() => {
    if (!analysisResult?.parameters?.length) return null;
    return (
      analysisResult.parameters.find((p: any) => p.parameter_name === activeParamName) ||
      analysisResult.parameters[0]
    );
  }, [analysisResult, activeParamName]);

  // Combined chart data for active parameter (merging batch stats + I-MR control chart points)
  const chartData = useMemo(() => {
    if (!activeParamData) return [];
    const ptMap: Record<string, any> = {};
    (activeParamData.control_chart?.points || []).forEach((pt: any) => {
      ptMap[pt.label] = pt;
    });
    return (activeParamData.batches || []).map((b: any) => {
      const pt = ptMap[b.batch_id] || {};
      return {
        batch_id: b.batch_id,
        role: b.role,
        manufacturing_date: b.manufacturing_date,
        mean: b.mean,
        baseline_mean: b.role === 'baseline' ? b.mean : null,
        current_mean: b.role === 'current' ? b.mean : null,
        cohort_mean: b.role === 'cohort' ? b.mean : null,
        std_dev: b.std_dev,
        rsd_pct: b.rsd_pct,
        min: b.min,
        max: b.max,
        n: b.n,
        moving_range: pt.moving_range,
        has_outlier: (b.outlier_flags || []).length > 0,
        has_signal: (b.signals || []).length > 0 || (pt.rule_violations || []).length > 0,
        outlier_flags: b.outlier_flags || [],
        rule_violations: pt.rule_violations || []
      };
    });
  }, [activeParamData]);

  // Navigate from an automated alert directly to its underlying parameter, section, and batch
  const handleNavigateFromAlert = (alertItem: any) => {
    const nav = alertItem.navigation || {};
    if (nav.parameter_name) {
      setActiveParamName(nav.parameter_name);
    }
    if (nav.batch_id) {
      setHighlightedBatchId(nav.batch_id);
    }
    const sec = nav.section;
    if (sec === 'comparison') {
      setActiveSectionTab('hypothesis');
    } else if (sec === 'control_chart' || sec === 'outliers' || sec === 'variability') {
      setActiveSectionTab('charts');
    } else {
      setActiveSectionTab('table');
    }
    setTimeout(() => {
      if (nav.batch_id && batchRowRefs.current[nav.batch_id]) {
        batchRowRefs.current[nav.batch_id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (analysisSectionRef.current) {
        analysisSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const handleLaunchRCAFromAlert = (alertItem: any) => {
    const prefill = {
      title: `Process Variability Signal: ${alertItem.parameter_name} ${alertItem.batch_id ? `in Batch ${alertItem.batch_id}` : '(Cohort Level)'}`,
      source_type: 'BATCH_OUTLIER',
      parameter: alertItem.parameter_name,
      batch_number: alertItem.batch_id || 'MULTI-BATCH',
      observed_value: `${alertItem.observed_value ?? 'N/A'} ${alertItem.unit || ''} (Ref: ${alertItem.baseline_value ?? 'N/A'})`,
      description: `${alertItem.message} Evidence: ${(alertItem.evidence || [])
        .map((e: any) => `${e.method} (${e.statistic ?? ''} ${e.p_value !== null && e.p_value !== undefined ? `p=${e.p_value}` : ''})`)
        .join('; ')}. ${alertItem.disposition_note}`
    };
    if (onNavigateToRCA) {
      onNavigateToRCA(prefill);
    }
  };

  // Cross-parameter comparison matrix rows
  const crossParameterMatrix = useMemo(() => {
    if (!analysisResult?.parameters?.length) return { batches: [], parameters: [] };
    const params = analysisResult.parameters;
    const batchMap: Record<string, any> = {};
    params.forEach((p: any) => {
      (p.batches || []).forEach((b: any) => {
        if (!batchMap[b.batch_id]) {
          batchMap[b.batch_id] = {
            batch_id: b.batch_id,
            role: b.role,
            manufacturing_date: b.manufacturing_date,
            cells: {}
          };
        }
        batchMap[b.batch_id].cells[p.parameter_name] = b;
      });
    });
    return {
      batches: Object.values(batchMap),
      parameters: params
    };
  }, [analysisResult]);

  const validCorrelationPairs = useMemo(() => {
    return analysisResult?.correlation?.pairs || [];
  }, [analysisResult]);

  const activeCorrPair = validCorrelationPairs[selectedCorrPairIdx] || validCorrelationPairs[0] || null;

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Batch-to-Batch Process Variability Analysis Engine
            </h1>
            {analysisResult?.run_code && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                Run: {analysisResult.run_code}
              </span>
            )}
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-3xl leading-relaxed">
            Multi-batch statistical comparison across Historical Baseline and Current Campaign cohorts. Evaluates
            CPPs and CQAs using Welch/Student t-tests, TOST equivalence, Brown-Forsythe/Levene variance tests,
            multi-method outlier screening, Phase I/II I-MR control charts, and QbD correlation.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => setUploadOpen(true)}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            Import Batches (CSV / XLSX / BMR)
          </button>

          <button
            onClick={() => setConfigOpen((v) => !v)}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-indigo-600" />
            Thresholds & Criteria (v{configMeta.version})
          </button>

          <button
            onClick={() => setShowRunHistory((v) => !v)}
            className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-slate-600" />
            Audit Runs ({runHistory.length})
          </button>

          <button
            onClick={() =>
              executeAnalysisRun(
                selectedProduct,
                selectedDatasetId !== 'ALL' ? [selectedDatasetId] : [],
                currentBatchIds,
                baselineBatchIds,
                selectedParams,
                configForm
              )
            }
            disabled={analyzing || catalogLoading}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            {analyzing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Variability Engine
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-rose-600 hover:text-rose-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Configurable Thresholds & Statistical Criteria Panel */}
      {configOpen && (
        <div className="bg-white border border-indigo-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                Configurable Statistical Thresholds & Comparison Criteria
              </h3>
              <p className="text-xs text-slate-500">
                Active profile: <span className="font-mono font-semibold">{configMeta.config_code}</span> (v
                {configMeta.version}, updated by {configMeta.updated_by}). No statistical threshold is hardcoded.
              </p>
            </div>
            <button onClick={() => setConfigOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Significance α</label>
              <input
                type="number"
                step="0.01"
                min="0.001"
                max="0.25"
                value={configForm.alpha}
                onChange={(e) => setConfigForm({ ...configForm, alpha: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Confidence Level (%)</label>
              <input
                type="number"
                step="0.5"
                min="80"
                max="99.9"
                value={configForm.confidence_level}
                onChange={(e) => setConfigForm({ ...configForm, confidence_level: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Two-Sample t-Test</label>
              <select
                value={configForm.t_test_variant}
                onChange={(e) => setConfigForm({ ...configForm, t_test_variant: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="welch">Welch (Unequal Var)</option>
                <option value="student">Student (Pooled Var)</option>
                <option value="auto">Auto (Variance-Gated)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Variance Test</label>
              <select
                value={configForm.variance_test}
                onChange={(e) => setConfigForm({ ...configForm, variance_test: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="brown_forsythe">Brown-Forsythe (Median)</option>
                <option value="levene">Levene (Mean)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">TOST Margin Mode</label>
              <select
                value={configForm.equivalence_margin_mode}
                onChange={(e) => setConfigForm({ ...configForm, equivalence_margin_mode: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
              >
                <option value="percent_of_baseline">% of Baseline Mean</option>
                <option value="absolute">Absolute (± Units)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">TOST Margin (±)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="None"
                value={configForm.equivalence_margin_value ?? ''}
                onChange={(e) => setConfigForm({ ...configForm, equivalence_margin_value: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Tukey IQR Multiplier</label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="5"
                value={configForm.tukey_iqr_multiplier}
                onChange={(e) => setConfigForm({ ...configForm, tukey_iqr_multiplier: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Modified Z Threshold</label>
              <input
                type="number"
                step="0.1"
                min="1.5"
                max="10"
                value={configForm.modified_z_threshold}
                onChange={(e) => setConfigForm({ ...configForm, modified_z_threshold: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Prediction Interval (%)</label>
              <input
                type="number"
                step="0.5"
                min="80"
                max="99.9"
                value={configForm.prediction_interval_level}
                onChange={(e) => setConfigForm({ ...configForm, prediction_interval_level: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">I-MR Sigma Multiplier</label>
              <input
                type="number"
                step="0.25"
                min="1"
                max="6"
                value={configForm.control_chart_sigma_multiplier}
                onChange={(e) => setConfigForm({ ...configForm, control_chart_sigma_multiplier: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Within-Batch SD Ratio Alert</label>
              <input
                type="number"
                step="0.1"
                min="1.1"
                max="10"
                value={configForm.rsd_ratio_alert}
                onChange={(e) => setConfigForm({ ...configForm, rsd_ratio_alert: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Min Correlation |r|</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={configForm.correlation_min_abs_r}
                onChange={(e) => setConfigForm({ ...configForm, correlation_min_abs_r: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <input
              type="text"
              placeholder="Change reason for audit trail (e.g. Justified ±2.0% equivalence margin per Product Validation Protocol)"
              value={configChangeReason}
              onChange={(e) => setConfigChangeReason(e.target.value)}
              className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  executeAnalysisRun(
                    selectedProduct,
                    selectedDatasetId !== 'ALL' ? [selectedDatasetId] : [],
                    currentBatchIds,
                    baselineBatchIds,
                    selectedParams,
                    configForm
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Apply to Current Run Only
              </button>
              <button
                onClick={handleSaveConfigToDB}
                disabled={savingConfig}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                {savingConfig ? 'Saving...' : 'Save Versioned Config & Re-Run'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persisted Run History Drawer */}
      {showRunHistory && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
              <History className="w-4 h-4 text-blue-600" />
              Traceable Statistical Analysis Run Log
            </h3>
            <button onClick={() => setShowRunHistory(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-x-auto max-h-52">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold">
                <tr>
                  <th className="py-2 px-3">Run Code</th>
                  <th className="py-2 px-3">Product</th>
                  <th className="py-2 px-3">Batches</th>
                  <th className="py-2 px-3">Observations</th>
                  <th className="py-2 px-3">Signals</th>
                  <th className="py-2 px-3">Input SHA-256</th>
                  <th className="py-2 px-3">Executed By</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runHistory.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono font-bold text-blue-700">{r.run_code}</td>
                    <td className="py-2 px-3">{r.product_name || 'Multi-Product'}</td>
                    <td className="py-2 px-3 font-mono">{r.batch_count}</td>
                    <td className="py-2 px-3 font-mono">{r.sample_size}</td>
                    <td className="py-2 px-3 font-mono">{r.alert_count}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {r.input_data_hash ? `${r.input_data_hash.slice(0, 12)}…` : '—'}
                    </td>
                    <td className="py-2 px-3">{r.executed_by}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => handleLoadHistoricalRun(r.id)}
                        className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
                      >
                        Load Snapshot
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters, Batch Selection & Historical Baseline Assignment Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Product, Date-Range & Batch Cohort Assignment */}
        <div className="xl:col-span-8 bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-end gap-3 pb-3 border-b border-slate-100">
            <div className="min-w-[200px] flex-1">
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Drug Product</label>
              <select
                value={selectedProduct}
                onChange={(e) => {
                  setSelectedProduct(e.target.value);
                  setSelectedDatasetId('ALL');
                }}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
              >
                {products.map((p) => (
                  <option key={p.product_name} value={p.product_name}>
                    {p.product_name} {p.product_code ? `(${p.product_code})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[180px] flex-1">
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Dataset Cohort</label>
              <select
                value={selectedDatasetId}
                onChange={(e) => setSelectedDatasetId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
              >
                <option value="ALL">All Datasets for Product ({datasets.length})</option>
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.dataset_code} — {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Mfg Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Mfg Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Batch Filter</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Batch ID..."
                  value={batchSearch}
                  onChange={(e) => setBatchSearch(e.target.value)}
                  className="pl-7 pr-2.5 py-1.5 border border-slate-200 rounded-lg text-xs w-32 font-mono"
                />
              </div>
            </div>

            <button
              onClick={() => loadCatalogAndConfig(selectedProduct, selectedDatasetId, dateFrom, dateTo, batchSearch, false)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Apply Filters
            </button>
          </div>

          {/* Batch Selection Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-bold text-slate-800">
                Multi-Batch Cohort Selection ({baselineBatchIds.length + currentBatchIds.length} / {catalogBatches.length} active)
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] border border-slate-200">
                Historical Baseline: <strong>{baselineBatchIds.length}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-[11px] border border-blue-200">
                Current Batches: <strong>{currentBatchIds.length}</strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                onClick={() => {
                  setBaselineBatchIds(catalogBatches.filter((b) => b.suggested_role === 'baseline').map((b) => b.batch_id));
                  setCurrentBatchIds(catalogBatches.filter((b) => b.suggested_role === 'current').map((b) => b.batch_id));
                }}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Suggested Split
              </button>
              <button
                onClick={() => {
                  const half = Math.max(3, Math.floor(catalogBatches.length / 2));
                  setBaselineBatchIds(catalogBatches.slice(0, half).map((b) => b.batch_id));
                  setCurrentBatchIds(catalogBatches.slice(half).map((b) => b.batch_id));
                }}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                50/50 Split
              </button>
              <button
                onClick={() => {
                  setBaselineBatchIds([]);
                  setCurrentBatchIds(catalogBatches.map((b) => b.batch_id));
                }}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Cohort Only (No Baseline)
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Click a batch chip to cycle its role: <strong className="text-slate-700">BASE</strong> (Historical Baseline) ➔{' '}
            <strong className="text-blue-700">CURR</strong> (Current Evaluation) ➔ <strong className="text-slate-400">OFF</strong> (Excluded).
          </p>

          {/* Batch Chips Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1.5 max-h-40 overflow-y-auto pt-1">
            {catalogBatches.map((b) => {
              const isBase = baselineBatchIds.includes(b.batch_id);
              const isCurr = currentBatchIds.includes(b.batch_id);
              const nextRole = isBase ? 'current' : isCurr ? 'excluded' : 'baseline';
              return (
                <button
                  key={b.batch_id}
                  type="button"
                  onClick={() => setBatchRole(b.batch_id, nextRole)}
                  className={`p-1.5 rounded-lg border text-left transition cursor-pointer ${
                    isBase
                      ? 'bg-slate-100 border-slate-300 text-slate-900'
                      : isCurr
                      ? 'bg-blue-50/90 border-blue-300 text-blue-900'
                      : 'bg-white border-slate-200/70 text-slate-400 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-[11px] truncate">{b.batch_id}</span>
                    <span
                      className={`text-[9px] font-extrabold px-1 rounded ${
                        isBase
                          ? 'bg-slate-700 text-white'
                          : isCurr
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isBase ? 'BASE' : isCurr ? 'CURR' : 'OFF'}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">
                    {b.manufacturing_date || `${b.observation_count} obs`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: CPP & CQA Parameter Selection */}
        <div className="xl:col-span-4 bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-xs font-bold uppercase text-slate-800">CPP & CQA Parameter Selection</h3>
                <p className="text-[11px] text-slate-500">
                  Select manufacturing CPPs and analytical CQAs for variability & QbD correlation
                </p>
              </div>
              <button
                onClick={() =>
                  setSelectedParams(
                    selectedParams.length === catalogParams.length
                      ? [catalogParams[0]?.parameter_name].filter(Boolean)
                      : catalogParams.map((p) => p.parameter_name)
                  )
                }
                className="text-[11px] text-blue-600 hover:underline font-semibold cursor-pointer"
              >
                {selectedParams.length === catalogParams.length ? 'Select First' : 'Select All'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
              {catalogParams.map((p) => {
                const checked = selectedParams.includes(p.parameter_name);
                return (
                  <button
                    key={p.parameter_name}
                    type="button"
                    onClick={() => toggleParameter(p.parameter_name)}
                    className={`p-2 rounded-lg border text-left flex items-start gap-2 transition cursor-pointer ${
                      checked
                        ? 'bg-slate-50 border-slate-300 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span
                          className={`text-[9px] font-bold px-1 rounded ${
                            p.parameter_type === 'CPP'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {p.parameter_type}
                        </span>
                        <span className="text-xs font-bold truncate">{p.parameter_name}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        Unit: {p.unit} · {p.avg_replicates_per_batch} rep/batch
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {analysisResult?.input_data_hash && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span className="flex items-center gap-1">
                <Hash className="w-3 h-3 text-slate-400" />
                SHA-256: {analysisResult.input_data_hash.slice(0, 16)}…
              </span>
              <span>Engine v{analysisResult.engine_version}</span>
            </div>
          )}
        </div>
      </div>

      {/* Automated Variability & Outlier Alerts Panel */}
      {analysisResult && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-bold uppercase text-slate-900">
                Automated Variability & Outlier Signals ({analysisResult.alerts?.length || 0})
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                ALERT: {analysisResult.overview?.alerts_by_severity?.ALERT ?? 0}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                WATCH: {analysisResult.overview?.alerts_by_severity?.WATCH ?? 0}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                INFO: {analysisResult.overview?.alerts_by_severity?.INFO ?? 0}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 italic">{analysisResult.disposition_note}</span>
          </div>

          {analysisResult.alerts?.length === 0 ? (
            <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              No statistical outlier, variance heterogeneity, or control-chart signals triggered under the active configuration.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
              {analysisResult.alerts.map((al: any) => (
                <div
                  key={al.id}
                  className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2 ${
                    al.severity === 'ALERT'
                      ? 'bg-rose-50/50 border-rose-200'
                      : al.severity === 'WATCH'
                      ? 'bg-amber-50/50 border-amber-200'
                      : 'bg-blue-50/40 border-blue-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            al.severity === 'ALERT'
                              ? 'bg-rose-600 text-white'
                              : al.severity === 'WATCH'
                              ? 'bg-amber-600 text-white'
                              : 'bg-blue-600 text-white'
                          }`}
                        >
                          {al.severity}
                        </span>
                        <span className="font-bold text-slate-900">{al.parameter_name}</span>
                        {al.batch_id && (
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold text-slate-800">
                            Batch: {al.batch_id}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{al.type}</span>
                    </div>

                    <p className="text-slate-700 leading-snug">{al.message}</p>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-slate-600 pt-0.5">
                      {al.observed_value !== null && al.observed_value !== undefined && (
                        <span>
                          Observed ({al.value_kind}): <strong>{al.observed_value}</strong> {al.unit}
                        </span>
                      )}
                      {al.baseline_value !== null && al.baseline_value !== undefined && (
                        <span>
                          Baseline/Ref: <strong>{al.baseline_value}</strong> {al.unit}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 pt-1">
                      {(al.evidence || []).map((ev: any, idx: number) => (
                        <div key={idx} className="text-[11px] font-mono text-slate-600 bg-white/80 px-2 py-0.5 rounded border border-slate-200/70">
                          <strong>{ev.method}</strong>: stat={ev.statistic ?? '—'}
                          {ev.p_value !== null && ev.p_value !== undefined ? `, p=${ev.p_value}` : ''} (criterion: {ev.threshold})
                          {ev.detail ? ` · ${ev.detail}` : ''}
                        </div>
                      ))}
                      {al.evidence_links && (
                        <div className="text-[11px] font-mono text-blue-900 bg-blue-50/70 px-2 py-0.5 rounded border border-blue-200/70 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>
                            <strong>BMR Evidence:</strong> {(al.evidence_links.source_documents || [])[0] || 'eBMR'}
                          </span>
                          <span>
                            <strong>Ref:</strong> {(al.evidence_links.source_page_refs || [])[0] || 'Page 1'}
                          </span>
                          {al.evidence_links.process_step && (
                            <span>
                              <strong>Stage:</strong> {al.evidence_links.process_step}
                            </span>
                          )}
                          {(al.evidence_links.equipment_ids || []).length > 0 && (
                            <span>
                              <strong>Equipment:</strong> {al.evidence_links.equipment_ids.join(', ')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                    <span className="text-[10px] text-slate-500">
                      {al.parameter_type === 'CPP'
                        ? 'Process parameter excursion/signal = OOL (Never classified as analytical OOS)'
                        : 'Signal requires QA review (not automatic defect)'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleNavigateFromAlert(al)}
                        className="px-2 py-1 rounded bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        Inspect Analysis <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleLaunchRCAFromAlert(al)}
                        className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> AI RCA
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Parameter Focus Bar & Section Switcher */}
      {activeParamData && (
        <div ref={analysisSectionRef} className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-xl p-3.5 shadow-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold uppercase text-slate-500 mr-1">Active Parameter:</span>
              {(analysisResult?.parameters || []).map((p: any) => (
                <button
                  key={p.parameter_name}
                  onClick={() => setActiveParamName(p.parameter_name)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                    p.parameter_name === activeParamData.parameter_name
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <span>[{p.parameter_type}]</span>
                  <span>{p.parameter_name}</span>
                  {p.alerts?.length > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        p.parameter_name === activeParamData.parameter_name
                          ? 'bg-white text-blue-700'
                          : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {p.alerts.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold flex-wrap">
              {[
                { id: 'charts', label: 'Trend & Control Charts' },
                { id: 'table', label: 'Batch Comparison Table' },
                { id: 'extraction', label: 'BMR Extraction & Verification' },
                { id: 'hypothesis', label: 't-Test, TOST & Outliers' },
                { id: 'matrix', label: 'Cross-CPP Matrix' },
                { id: 'qbd', label: 'QbD Correlation' },
                { id: 'methodology', label: 'Methods & Limitations' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveSectionTab(tab.id as any)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    activeSectionTab === tab.id ? 'bg-white text-blue-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Statistical Summary Cards for Active Parameter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 bg-white border border-slate-200/90 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500 block mb-1">
                Baseline vs Current Cohort ({activeParamData.unit})
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-900 font-mono">
                  {activeParamData.summary?.current_between_batch?.mean ?? '—'}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  vs Base {activeParamData.summary?.baseline_between_batch?.mean ?? 'N/A'}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono mt-1 block">
                Batches: {activeParamData.batch_count?.baseline} Baseline · {activeParamData.batch_count?.current} Current
              </span>
            </div>

            <div className="p-4 bg-white border border-slate-200/90 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500 block mb-1">
                Between-Batch Dispersion & 95% CI
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-slate-900 font-mono">
                  {activeParamData.summary?.between_batch_rsd_pct ?? '—'}% RSD
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  (SD: {activeParamData.summary?.cohort_between_batch?.std_dev ?? '—'})
                </span>
              </div>
              <span className="text-[11px] text-blue-700 font-mono mt-1 block">
                CI: [{activeParamData.summary?.cohort_between_batch?.ci_lower ?? '—'},{' '}
                {activeParamData.summary?.cohort_between_batch?.ci_upper ?? '—'}] {activeParamData.unit}
              </span>
            </div>

            <div className="p-4 bg-white border border-slate-200/90 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500 block mb-1">
                Mean Shift & Equivalence (Current vs Base)
              </span>
              {activeParamData.comparison?.performed ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-xl font-extrabold font-mono ${
                        activeParamData.comparison.t_test?.is_significant ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      p = {activeParamData.comparison.t_test?.p_value ?? '—'}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      (Δ = {activeParamData.comparison.t_test?.diff_mean})
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-mono mt-1 block">
                    TOST:{' '}
                    {activeParamData.comparison.tost?.status === 'VALID'
                      ? activeParamData.comparison.tost.is_equivalent
                        ? `Equivalent (p=${activeParamData.comparison.tost.p_tost})`
                        : `Not Demonstrated (p=${activeParamData.comparison.tost.p_tost})`
                      : 'Margin not set'}
                  </span>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-slate-700">Group Test Not Applicable</div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {activeParamData.comparison?.reason || 'Requires >= 3 baseline and >= 3 current batches.'}
                  </span>
                </>
              )}
            </div>

            <div className="p-4 bg-white border border-slate-200/90 rounded-xl shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-500 block mb-1">
                Within-Batch Variance Homogeneity
              </span>
              {activeParamData.within_batch_variance_test?.status === 'VALID' ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-xl font-extrabold font-mono ${
                        activeParamData.within_batch_variance_test.variances_differ ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      p = {activeParamData.within_batch_variance_test.p_value}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      (F = {activeParamData.within_batch_variance_test.statistic})
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {activeParamData.within_batch_variance_test.method} · Pooled SD:{' '}
                    {activeParamData.summary?.pooled_within_batch_sd_all?.pooled_sd ?? '—'}
                  </span>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-slate-700">Single Reading / Batch</div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {activeParamData.within_batch_variance_test?.message}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Parameter Warnings */}
          {activeParamData.warnings?.length > 0 && (
            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
              {activeParamData.warnings.map((w: string, idx: number) => (
                <div key={idx} className="flex items-center gap-2">
                  <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* TAB 1: Interactive Trend, I-MR Control Chart & Within-Batch RSD Chart */}
          {activeSectionTab === 'charts' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-blue-600" />
                      Individuals (I) Control Chart & Historical vs Current Batch Trend ({activeParamData.parameter_name})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Mode: <span className="font-mono font-semibold">{activeParamData.control_chart?.phase}</span> · CL ={' '}
                      {activeParamData.control_chart?.center_line ?? '—'}, UCL ={' '}
                      {activeParamData.control_chart?.ucl ?? '—'}, LCL = {activeParamData.control_chart?.lcl ?? '—'}{' '}
                      {activeParamData.unit}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-xs bg-slate-500 inline-block" /> Historical Baseline
                    </span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" /> Current Batch
                    </span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="w-3 h-3 rounded-xs bg-rose-600 inline-block" /> Outlier / Signal Flagged
                    </span>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 10, right: 24, bottom: 20, left: 10 }}>
                      <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                      <XAxis dataKey="batch_id" stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 11 }} />
                      <YAxis stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 11 }} domain={['auto', 'auto']} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '8px',
                          fontSize: '12px'
                        }}
                      />
                      <Legend />
                      {activeParamData.recorded_limits?.upper_limit !== null &&
                        activeParamData.recorded_limits?.upper_limit !== undefined && (
                          <ReferenceLine
                            y={activeParamData.recorded_limits.upper_limit}
                            stroke="#e11d48"
                            strokeDasharray="5 5"
                            label={{ value: 'USL', fill: '#e11d48', fontSize: 10 }}
                          />
                        )}
                      {activeParamData.recorded_limits?.lower_limit !== null &&
                        activeParamData.recorded_limits?.lower_limit !== undefined && (
                          <ReferenceLine
                            y={activeParamData.recorded_limits.lower_limit}
                            stroke="#e11d48"
                            strokeDasharray="5 5"
                            label={{ value: 'LSL', fill: '#e11d48', fontSize: 10 }}
                          />
                        )}
                      {activeParamData.control_chart?.ucl !== null &&
                        activeParamData.control_chart?.ucl !== undefined && (
                          <ReferenceLine
                            y={activeParamData.control_chart.ucl}
                            stroke="#d97706"
                            strokeDasharray="3 3"
                            label={{ value: 'UCL', fill: '#d97706', fontSize: 10 }}
                          />
                        )}
                      {activeParamData.control_chart?.lcl !== null &&
                        activeParamData.control_chart?.lcl !== undefined && (
                          <ReferenceLine
                            y={activeParamData.control_chart.lcl}
                            stroke="#d97706"
                            strokeDasharray="3 3"
                            label={{ value: 'LCL', fill: '#d97706', fontSize: 10 }}
                          />
                        )}
                      {activeParamData.control_chart?.center_line !== null &&
                        activeParamData.control_chart?.center_line !== undefined && (
                          <ReferenceLine
                            y={activeParamData.control_chart.center_line}
                            stroke="#0f172a"
                            strokeDasharray="2 2"
                            label={{ value: 'CL', fill: '#0f172a', fontSize: 10 }}
                          />
                        )}
                      <Bar dataKey="mean" name="Batch Mean" barSize={18}>
                        {chartData.map((entry: any, index: number) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={
                              entry.has_outlier || entry.has_signal
                                ? '#e11d48'
                                : entry.role === 'baseline'
                                ? '#64748b'
                                : '#2563eb'
                            }
                            opacity={0.85}
                          />
                        ))}
                      </Bar>
                      <Line
                        type="monotone"
                        dataKey="max"
                        stroke="#94a3b8"
                        strokeDasharray="2 2"
                        dot={{ r: 2 }}
                        name="Batch Max"
                      />
                      <Line
                        type="monotone"
                        dataKey="min"
                        stroke="#94a3b8"
                        strokeDasharray="2 2"
                        dot={{ r: 2 }}
                        name="Batch Min"
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Moving Range & Within-Batch RSD Charts Side by Side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-indigo-600" />
                      Moving Range (MR) Chart (Batch-to-Batch Jump)
                    </h3>
                    <p className="text-xs text-slate-500">
                      MR-bar = {activeParamData.control_chart?.mr_bar ?? '—'} · MR UCL ={' '}
                      {activeParamData.control_chart?.mr_ucl ?? '—'} {activeParamData.unit}
                    </p>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
                        <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                        <XAxis dataKey="batch_id" stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 10 }} />
                        <YAxis stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 11 }} />
                        <Tooltip />
                        {activeParamData.control_chart?.mr_ucl !== null &&
                          activeParamData.control_chart?.mr_ucl !== undefined && (
                            <ReferenceLine
                              y={activeParamData.control_chart.mr_ucl}
                              stroke="#e11d48"
                              strokeDasharray="4 4"
                              label={{ value: 'MR UCL', fill: '#e11d48', fontSize: 10 }}
                            />
                          )}
                        {activeParamData.control_chart?.mr_bar !== null &&
                          activeParamData.control_chart?.mr_bar !== undefined && (
                            <ReferenceLine
                              y={activeParamData.control_chart.mr_bar}
                              stroke="#475569"
                              strokeDasharray="2 2"
                              label={{ value: 'MR-bar', fill: '#475569', fontSize: 10 }}
                            />
                          )}
                        <Line
                          type="monotone"
                          dataKey="moving_range"
                          stroke="#4f46e5"
                          strokeWidth={2}
                          dot={{ r: 3.5, fill: '#4f46e5' }}
                          name="Moving Range |x_i - x_{i-1}|"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-600" />
                      Within-Batch Relative Standard Deviation (RSD %)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Compares internal replicate dispersion across baseline (slate) and current (blue/rose) batches
                    </p>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
                        <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                        <XAxis dataKey="batch_id" stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 10 }} />
                        <YAxis stroke="#94a3b8" tick={{ fill: '#475569', fontSize: 11 }} unit="%" />
                        <Tooltip />
                        <Bar dataKey="rsd_pct" name="Within-Batch RSD (%)" barSize={16}>
                          {chartData.map((entry: any, index: number) => (
                            <Cell
                              key={`rsd-cell-${index}`}
                              fill={
                                (entry.rsd_pct || 0) > 1.5 && entry.has_signal
                                  ? '#e11d48'
                                  : entry.role === 'baseline'
                                  ? '#64748b'
                                  : '#059669'
                              }
                            />
                          ))}
                        </Bar>
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Hypothesis Tests (t-Test, TOST, Levene/Brown-Forsythe, Normality, Outlier Diagnostics) */}
          {activeSectionTab === 'hypothesis' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Column 1: Two-Sample t-Test & TOST Equivalence */}
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
                <div className="pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">
                    1. Group Mean Comparison & TOST Equivalence
                  </h3>
                  <p className="text-xs text-slate-500">Experimental unit: Batch Mean</p>
                </div>

                {activeParamData.comparison?.performed ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 font-mono space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-800">
                        {activeParamData.comparison.t_test?.method}
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Selection:</span>
                        <span>{activeParamData.comparison.t_test?.variant_selection}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Current vs Baseline:</span>
                        <span>
                          {activeParamData.comparison.t_test?.mean_a} vs {activeParamData.comparison.t_test?.mean_b}{' '}
                          {activeParamData.unit}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">t-statistic (df):</span>
                        <span className="font-bold">
                          {activeParamData.comparison.t_test?.t_statistic} (df=
                          {activeParamData.comparison.t_test?.degrees_of_freedom})
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Two-sided p-value:</span>
                        <span className="font-bold text-blue-700">
                          {activeParamData.comparison.t_test?.p_value}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">CI of Difference:</span>
                        <span>
                          [{activeParamData.comparison.t_test?.ci_diff_lower},{' '}
                          {activeParamData.comparison.t_test?.ci_diff_upper}]
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Hedges&apos; g effect size:</span>
                        <span>{activeParamData.comparison.t_test?.effect_size_hedges_g ?? '—'}</span>
                      </div>
                    </div>

                    <p className="text-slate-600 leading-relaxed">
                      {activeParamData.comparison.t_test?.interpretation}
                    </p>

                    <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-200 font-mono space-y-1.5">
                      <div className="text-[11px] font-bold text-indigo-950">
                        TOST Equivalence Test ({activeParamData.comparison.tost?.margin_definition || 'No margin'})
                      </div>
                      {activeParamData.comparison.tost?.status === 'VALID' ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Equivalence Bounds:</span>
                            <span>
                              [{activeParamData.comparison.tost.lower_margin},{' '}
                              {activeParamData.comparison.tost.upper_margin}]
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">
                              {activeParamData.comparison.tost.ci_level}% CI of Diff:
                            </span>
                            <span className="font-bold">
                              [{activeParamData.comparison.tost.ci_lower},{' '}
                              {activeParamData.comparison.tost.ci_upper}]
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">p_lower / p_upper / p_TOST:</span>
                            <span>
                              {activeParamData.comparison.tost.p_lower} / {activeParamData.comparison.tost.p_upper} /{' '}
                              <strong>{activeParamData.comparison.tost.p_tost}</strong>
                            </span>
                          </div>
                          <p className="text-[11px] font-sans text-indigo-950 pt-1">
                            {activeParamData.comparison.tost.interpretation}
                          </p>
                        </>
                      ) : (
                        <p className="text-[11px] font-sans text-slate-600">
                          {activeParamData.comparison.tost?.message}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">{activeParamData.comparison?.reason}</p>
                )}
              </div>

              {/* Column 2: Variance Homogeneity & Normality Assumption Checks */}
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
                <div className="pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">
                    2. Variance Homogeneity & Normality Checks
                  </h3>
                  <p className="text-xs text-slate-500">Levene / Brown-Forsythe & Shapiro-Wilk</p>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 font-mono">
                    <div className="font-bold text-slate-800">
                      Within-Batch Variance ({activeParamData.within_batch_variance_test?.method})
                    </div>
                    {activeParamData.within_batch_variance_test?.status === 'VALID' ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Statistic F (df1, df2):</span>
                          <span>
                            {activeParamData.within_batch_variance_test.statistic} (
                            {activeParamData.within_batch_variance_test.df_between},{' '}
                            {activeParamData.within_batch_variance_test.df_within})
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">p-value:</span>
                          <span className="font-bold">{activeParamData.within_batch_variance_test.p_value}</span>
                        </div>
                        <p className="font-sans text-slate-600 pt-1">
                          {activeParamData.within_batch_variance_test.interpretation}
                        </p>
                      </>
                    ) : (
                      <p className="font-sans text-slate-600">{activeParamData.within_batch_variance_test?.message}</p>
                    )}
                  </div>

                  {activeParamData.comparison?.variance_test_between_groups && (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1 font-mono">
                      <div className="font-bold text-slate-800">Between-Cohort Variance (Current vs Baseline)</div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Statistic / p-value:</span>
                        <span>
                          {activeParamData.comparison.variance_test_between_groups.statistic ?? '—'} (p ={' '}
                          {activeParamData.comparison.variance_test_between_groups.p_value ?? '—'})
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 font-mono">
                    <div className="font-bold text-slate-800">Shapiro-Wilk Normality (Batch Means)</div>
                    {Object.entries(activeParamData.normality || {}).map(([scope, norm]: [string, any]) => (
                      <div key={scope} className="flex justify-between">
                        <span className="text-slate-500 capitalize">{scope} (n={norm.n}):</span>
                        <span>
                          {norm.status === 'VALID'
                            ? `W=${norm.statistic}, p=${norm.p_value} (${norm.normality_rejected ? 'Rejected' : 'OK'})`
                            : norm.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Column 3: Multi-Method Outlier & Prediction Interval Diagnostics */}
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
                <div className="pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">
                    3. Outlier & Baseline Prediction Interval
                  </h3>
                  <p className="text-xs text-slate-500">Parametric & Non-Parametric Screens</p>
                </div>

                <div className="space-y-3 text-xs font-mono">
                  {activeParamData.outliers?.tukey_iqr && (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                      <div className="font-bold text-slate-800">
                        Tukey IQR Fences (k = {activeParamData.outliers.tukey_iqr.multiplier})
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Q1 / Q3 / IQR:</span>
                        <span>
                          {activeParamData.outliers.tukey_iqr.q1} / {activeParamData.outliers.tukey_iqr.q3} /{' '}
                          {activeParamData.outliers.tukey_iqr.iqr}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Lower / Upper Fence:</span>
                        <span className="font-bold">
                          [{activeParamData.outliers.tukey_iqr.lower_fence},{' '}
                          {activeParamData.outliers.tukey_iqr.upper_fence}]
                        </span>
                      </div>
                    </div>
                  )}

                  {activeParamData.outliers?.modified_z && (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                      <div className="font-bold text-slate-800">
                        Iglewicz-Hoaglin Modified Z (|M| &gt; {activeParamData.outliers.modified_z.threshold})
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Median / MAD:</span>
                        <span>
                          {activeParamData.outliers.modified_z.median} / {activeParamData.outliers.modified_z.mad} (
                          {activeParamData.outliers.modified_z.scale_estimator})
                        </span>
                      </div>
                    </div>
                  )}

                  {activeParamData.outliers?.grubbs && (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                      <div className="font-bold text-slate-800">Grubbs Single-Outlier Test</div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">G / G_crit:</span>
                        <span>
                          {activeParamData.outliers.grubbs.g_statistic ?? '—'} /{' '}
                          {activeParamData.outliers.grubbs.g_critical ?? '—'} (
                          {activeParamData.outliers.grubbs.is_outlier ? 'Outlier' : 'Within'})
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-slate-500">
                        {activeParamData.outliers.grubbs.assumption_note}
                      </p>
                    </div>
                  )}

                  {activeParamData.outliers?.baseline_prediction_interval && (
                    <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-200 space-y-1">
                      <div className="font-bold text-blue-950">
                        {activeParamData.outliers.baseline_prediction_interval.confidence_level}% Baseline Prediction Interval
                      </div>
                      {activeParamData.outliers.baseline_prediction_interval.status === 'VALID' ? (
                        <div className="flex justify-between">
                          <span className="text-slate-600">Future Batch Bounds:</span>
                          <span className="font-bold text-blue-800">
                            [{activeParamData.outliers.baseline_prediction_interval.lower},{' '}
                            {activeParamData.outliers.baseline_prediction_interval.upper}] {activeParamData.unit}
                          </span>
                        </div>
                      ) : (
                        <p className="font-sans text-slate-600">
                          {activeParamData.outliers.baseline_prediction_interval.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Detailed Batch Comparison Table */}
          {activeSectionTab === 'table' && (
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase">
                    Batch-by-Batch Statistical Comparison Table ({activeParamData.batches?.length || 0} Batches)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Parameter: {activeParamData.parameter_name} ({activeParamData.unit}) · Stage:{' '}
                    <strong>{activeParamData.process_step || 'Compression'}</strong> · Reference:{' '}
                    {activeParamData.summary?.reference} ({activeParamData.summary?.reference_mean}{' '}
                    {activeParamData.unit})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeParamData.recorded_limits?.lower_limit !== null && (
                    <span className="text-xs text-slate-600 font-mono">
                      Approved Operating Limits: [{activeParamData.recorded_limits.lower_limit} –{' '}
                      {activeParamData.recorded_limits.upper_limit}] {activeParamData.unit}
                    </span>
                  )}
                  <button
                    onClick={() => setActiveSectionTab('extraction')}
                    className="px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer"
                  >
                    Inspect BMR Extracted Readings & Confidence
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Batch ID</th>
                      <th className="py-2.5 px-3">Cohort Role</th>
                      <th className="py-2.5 px-3">Stage & Equipment</th>
                      <th className="py-2.5 px-3">Mfg Date / Time</th>
                      <th className="py-2.5 px-3">n</th>
                      <th className="py-2.5 px-3">Mean ({activeParamData.unit})</th>
                      <th className="py-2.5 px-3">SD / RSD%</th>
                      <th className="py-2.5 px-3">% Variation vs Baseline</th>
                      <th className="py-2.5 px-3">Operating Limits & OOL</th>
                      <th className="py-2.5 px-3">Confidence</th>
                      <th className="py-2.5 px-3">Statistical Signals</th>
                      <th className="py-2.5 px-3">Original BMR & Page Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeParamData.batches || []).map((b: any) => {
                      const isHighlighted = highlightedBatchId === b.batch_id;
                      const hasFlags = (b.outlier_flags?.length || 0) > 0 || (b.signals?.length || 0) > 0 || (b.recorded_ool_flags || 0) > 0;
                      return (
                        <tr
                          key={b.batch_id}
                          ref={(el) => {
                            batchRowRefs.current[b.batch_id] = el;
                          }}
                          className={`transition ${
                            isHighlighted
                              ? 'bg-amber-100/70 ring-1 ring-amber-400'
                              : hasFlags
                              ? 'bg-rose-50/40 hover:bg-rose-50/70'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{b.batch_id}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                b.role === 'baseline'
                                  ? 'bg-slate-200 text-slate-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {b.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px]">
                            <div className="font-semibold text-slate-800">{b.process_step || activeParamData.process_step || 'Compression'}</div>
                            <div className="font-mono text-slate-500">{(b.equipment_ids || [])[0] || 'EQ-COMP-01'}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                            <div>{b.manufacturing_date || '—'}</div>
                            {b.recorded_timestamp && (
                              <div className="text-[10px] text-slate-400">{String(b.recorded_timestamp).slice(11, 19) || b.recorded_timestamp}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">{b.n}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                            <div>{b.mean ?? '—'}</div>
                            <div className="text-[10px] font-normal text-slate-400">
                              {b.ci_lower !== null ? `CI [${b.ci_lower}, ${b.ci_upper}]` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            <div>± {b.std_dev ?? '—'}</div>
                            <div className="font-semibold text-[11px] text-slate-600">{b.rsd_pct !== null ? `${b.rsd_pct}% RSD` : '—'}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold">
                            {b.pct_diff_from_reference !== null && b.pct_diff_from_reference !== undefined ? (
                              <span className={Math.abs(b.pct_diff_from_reference) >= 2.5 ? 'text-amber-700 font-bold' : 'text-slate-800'}>
                                {b.pct_diff_from_reference > 0 ? '+' : ''}
                                {b.pct_diff_from_reference}%
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            <div className="text-slate-600">
                              [{b.lower_limit ?? activeParamData.recorded_limits?.lower_limit ?? '—'} –{' '}
                              {b.upper_limit ?? activeParamData.recorded_limits?.upper_limit ?? '—'}]
                            </div>
                            {b.recorded_ool_flags > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                                {b.recorded_ool_flags} OOL Excursion (Process)
                              </span>
                            ) : b.recorded_oos_flags > 0 && activeParamData.parameter_type === 'CQA' ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                                {b.recorded_oos_flags} Analytical OOS
                              </span>
                            ) : (
                              <span className="text-emerald-700 text-[10px] font-semibold">Within Operating Limits</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {b.verification_status === 'UNCERTAIN' ? (
                              <button
                                onClick={() => setActiveSectionTab('extraction')}
                                className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                              >
                                {Math.round((b.min_confidence || 0.74) * 100)}% Uncertain ({b.uncertain_count}) · Verify
                              </button>
                            ) : b.verification_status === 'USER_VERIFIED' ? (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                                100% QA Verified
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                {Math.round((b.min_confidence || 0.96) * 100)}% Auto-Verified
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {hasFlags ? (
                              <div className="flex flex-wrap gap-1">
                                {(b.outlier_flags || []).map((f: string, idx: number) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-semibold"
                                  >
                                    {f.split(' (')[0]}
                                  </span>
                                ))}
                                {(b.signals || []).map((s: string, idx: number) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-emerald-700 text-[11px] font-medium">Consistent</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                            <div className="font-semibold text-blue-700">{(b.source_documents || [])[0] || '—'}</div>
                            <div className="text-[10px] text-slate-500">{(b.source_page_refs || [])[0] || 'Page 1'}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3B: Automated BMR Extraction Status, Confidence Indicators & QA Verification */}
          {activeSectionTab === 'extraction' && (() => {
            const allObs: any[] = (activeParamData.batches || []).flatMap((b: any) =>
              (b.observations_detail || []).map((od: any) => ({ ...od, role: b.role }))
            );
            const uncertainCount = allObs.filter((o) => o.verification_status === 'UNCERTAIN').length;
            const userVerifiedCount = allObs.filter((o) => o.verification_status === 'USER_VERIFIED').length;
            const oolCount = allObs.filter((o) => o.is_ool).length;
            const filteredObs = allObs.filter((o) => {
              if (extractionFilter === 'UNCERTAIN') return o.verification_status === 'UNCERTAIN';
              if (extractionFilter === 'OOL') return o.is_ool || o.is_oos;
              return true;
            });

            return (
              <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs space-y-4 p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-600" />
                      Automated BMR Extraction, Operating Limits, Confidence Indicators & QA Verification
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Every extracted BMR observation is linked to its original document, page/section reference, equipment ID, stage, and timestamp.
                      Manufacturing excursions are strictly classified as <strong>OOL (Out of Operating Limit)</strong>, never analytical OOS.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    {[
                      { id: 'ALL', label: `All Extracted (${allObs.length})` },
                      { id: 'UNCERTAIN', label: `Uncertain / Verify (${uncertainCount})` },
                      { id: 'OOL', label: `OOL Excursions (${oolCount})` }
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setExtractionFilter(f.id as any)}
                        className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                          extractionFilter === f.id
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Extraction Status Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Extracted BMR Readings</span>
                    <span className="text-lg font-extrabold font-mono text-slate-900">{allObs.length}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
                    <span className="text-[10px] font-bold uppercase text-amber-800 block">Uncertain (&lt;85% Confidence)</span>
                    <span className="text-lg font-extrabold font-mono text-amber-900">{uncertainCount}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200">
                    <span className="text-[10px] font-bold uppercase text-indigo-800 block">QA User-Verified</span>
                    <span className="text-lg font-extrabold font-mono text-indigo-900">{userVerifiedCount}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50/70 border border-rose-200">
                    <span className="text-[10px] font-bold uppercase text-rose-800 block">Process OOL Excursions</span>
                    <span className="text-lg font-extrabold font-mono text-rose-900">{oolCount}</span>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="py-2 px-2.5">Batch ID & Product ID</th>
                        <th className="py-2 px-2.5">Stage & Equipment ID</th>
                        <th className="py-2 px-2.5">Rep # & Timestamp</th>
                        <th className="py-2 px-2.5">Extracted Value & Unit</th>
                        <th className="py-2 px-2.5">Approved Limits & OOL</th>
                        <th className="py-2 px-2.5">% Var vs Baseline</th>
                        <th className="py-2 px-2.5">Original BMR & Page Ref</th>
                        <th className="py-2 px-2.5">Confidence</th>
                        <th className="py-2 px-2.5 text-right">QA Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredObs.map((od: any, idx: number) => {
                        const isEditing = editingObsId === od.observation_id;
                        return (
                          <tr
                            key={od.observation_id || idx}
                            className={
                              od.verification_status === 'UNCERTAIN'
                                ? 'bg-amber-50/50 hover:bg-amber-50'
                                : od.is_ool
                                ? 'bg-rose-50/40 hover:bg-rose-50/70'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="py-2 px-2.5 font-mono">
                              <div className="font-bold text-slate-900">{od.batch_id}</div>
                              <div className="text-[10px] text-slate-500">{od.product_id || 'TAB-MET-500'}</div>
                            </td>
                            <td className="py-2 px-2.5">
                              {isEditing ? (
                                <div className="space-y-1">
                                  <input
                                    type="text"
                                    value={editObsStage}
                                    onChange={(e) => setEditObsStage(e.target.value)}
                                    className="w-28 px-1.5 py-0.5 border border-slate-300 rounded text-[11px]"
                                    placeholder="Stage"
                                  />
                                  <input
                                    type="text"
                                    value={editObsEquipment}
                                    onChange={(e) => setEditObsEquipment(e.target.value)}
                                    className="w-28 px-1.5 py-0.5 border border-slate-300 rounded text-[11px] font-mono"
                                    placeholder="Equipment ID"
                                  />
                                </div>
                              ) : (
                                <>
                                  <div className="font-semibold text-slate-800">{od.process_step || 'Compression'}</div>
                                  <div className="font-mono text-[11px] text-slate-500">{od.equipment_id || 'EQ-COMP-01'}</div>
                                </>
                              )}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-[11px]">
                              <div>Rep #{od.replicate_no}</div>
                              <div className="text-[10px] text-slate-500">{od.recorded_timestamp || od.manufacturing_date || '—'}</div>
                            </td>
                            <td className="py-2 px-2.5 font-mono font-bold text-slate-900">
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step="0.001"
                                    value={editObsValue}
                                    onChange={(e) => setEditObsValue(e.target.value)}
                                    className="w-20 px-1.5 py-0.5 border border-blue-400 rounded text-xs font-mono"
                                  />
                                  <input
                                    type="text"
                                    value={editObsUnit}
                                    onChange={(e) => setEditObsUnit(e.target.value)}
                                    className="w-12 px-1 py-0.5 border border-slate-300 rounded text-xs font-mono"
                                  />
                                </div>
                              ) : (
                                <span>
                                  {od.observed_value} {od.unit}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-[11px]">
                              <div>
                                [{od.lower_limit ?? '—'} – {od.upper_limit ?? '—'}] {od.unit}
                              </div>
                              {od.is_ool ? (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                                  OOL Excursion (Process)
                                </span>
                              ) : od.is_oos && od.parameter_type === 'CQA' ? (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                                  Analytical OOS
                                </span>
                              ) : (
                                <span className="text-emerald-700 text-[10px]">In-Limit</span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 font-mono font-semibold">
                              {od.pct_variation_vs_baseline !== null && od.pct_variation_vs_baseline !== undefined
                                ? `${od.pct_variation_vs_baseline > 0 ? '+' : ''}${od.pct_variation_vs_baseline}%`
                                : '—'}
                            </td>
                            <td className="py-2 px-2.5 font-mono text-[11px]">
                              <div className="font-semibold text-blue-700">{od.source_doc_filename || 'eBMR.pdf'}</div>
                              <div className="text-[10px] text-slate-500">{od.source_page_ref || 'Page 1'}</div>
                            </td>
                            <td className="py-2 px-2.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  od.verification_status === 'UNCERTAIN'
                                    ? 'bg-amber-100 text-amber-900'
                                    : od.verification_status === 'USER_VERIFIED'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {Math.round((od.extraction_confidence ?? 0.95) * 100)}% · {od.verification_status}
                              </span>
                              {od.verified_by && (
                                <div className="text-[10px] text-slate-500 mt-0.5">by {od.verified_by}</div>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-right">
                              {isEditing ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => handleVerifyObservation(od, true)}
                                    disabled={verifyingObsId === od.observation_id}
                                    className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    {verifyingObsId === od.observation_id ? 'Saving...' : 'Save & Verify'}
                                  </button>
                                  <button
                                    onClick={() => setEditingObsId(null)}
                                    className="px-1.5 py-1 rounded bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {od.verification_status !== 'USER_VERIFIED' && (
                                    <button
                                      onClick={() => handleVerifyObservation(od, false)}
                                      disabled={verifyingObsId === od.observation_id}
                                      className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      {verifyingObsId === od.observation_id ? '...' : 'Confirm Value'}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setEditingObsId(od.observation_id);
                                      setEditObsValue(String(od.observed_value ?? ''));
                                      setEditObsUnit(String(od.unit ?? ''));
                                      setEditObsStage(String(od.process_step ?? 'Compression'));
                                      setEditObsEquipment(String(od.equipment_id ?? 'EQ-COMP-01'));
                                    }}
                                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                                  >
                                    Edit / Verify
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TAB 4: Side-by-Side Cross-CPP / CQA Matrix */}
          {activeSectionTab === 'matrix' && (
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                <h3 className="text-xs font-bold text-slate-900 uppercase">
                  Multi-Batch Side-by-Side CPP & CQA Summary Matrix (Mean ± SD & RSD%)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Batch ID</th>
                      <th className="py-2.5 px-3">Role</th>
                      {crossParameterMatrix.parameters.map((p: any) => (
                        <th key={p.parameter_name} className="py-2.5 px-3">
                          [{p.parameter_type}] {p.parameter_name} ({p.unit})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {crossParameterMatrix.batches.map((row: any) => (
                      <tr key={row.batch_id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{row.batch_id}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              row.role === 'baseline' ? 'bg-slate-200 text-slate-800' : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {row.role}
                          </span>
                        </td>
                        {crossParameterMatrix.parameters.map((p: any) => {
                          const cell = row.cells[p.parameter_name];
                          if (!cell) return <td key={p.parameter_name} className="py-2 px-3 text-slate-400">—</td>;
                          const flagged = (cell.outlier_flags?.length || 0) > 0 || (cell.signals?.length || 0) > 0;
                          return (
                            <td
                              key={p.parameter_name}
                              className={`py-2 px-3 font-mono ${flagged ? 'bg-rose-50/70 text-rose-900 font-bold' : ''}`}
                            >
                              <div>
                                {cell.mean} {cell.std_dev !== null ? `± ${cell.std_dev}` : ''}
                              </div>
                              {cell.rsd_pct !== null && (
                                <div className="text-[10px] text-slate-500">RSD: {cell.rsd_pct}%</div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: QbD Process-to-Quality Correlation Analysis */}
          {activeSectionTab === 'qbd' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Methodological Guardrail (Correlation ≠ Causation):</strong>{' '}
                  {analysisResult?.correlation?.disclaimer} Multiplicity correction:{' '}
                  <span className="font-mono font-semibold">
                    {analysisResult?.correlation?.multiplicity_correction || 'Benjamini-Hochberg FDR'}
                  </span>
                  .
                </div>
              </div>

              {validCorrelationPairs.length === 0 ? (
                <div className="p-6 bg-white border border-slate-200 rounded-xl text-xs text-slate-600">
                  {analysisResult?.correlation?.message ||
                    'Select at least one CPP and one CQA parameter to evaluate QbD correlations.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Correlation Table */}
                  <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
                    <div className="p-3.5 border-b border-slate-100 bg-slate-50/50">
                      <h3 className="text-xs font-bold uppercase text-slate-900">
                        CPP × CQA Batch-Mean Correlation Matrix ({validCorrelationPairs.length} Pairs)
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">CPP → CQA Pair</th>
                            <th className="py-2.5 px-3">n</th>
                            <th className="py-2.5 px-3">Pearson r (95% CI)</th>
                            <th className="py-2.5 px-3">R²</th>
                            <th className="py-2.5 px-3">Raw p / FDR p</th>
                            <th className="py-2.5 px-3">Spearman ρ</th>
                            <th className="py-2.5 px-3">Assessment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {validCorrelationPairs.map((pair: any, idx: number) => (
                            <tr
                              key={`${pair.cpp}-${pair.cqa}`}
                              onClick={() => setSelectedCorrPairIdx(idx)}
                              className={`cursor-pointer transition ${
                                idx === selectedCorrPairIdx ? 'bg-blue-50/70 font-semibold' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2.5 px-3 text-slate-900">
                                {pair.cpp} → <strong>{pair.cqa}</strong>
                              </td>
                              <td className="py-2.5 px-3 font-mono">{pair.n_pairs}</td>
                              <td className="py-2.5 px-3 font-mono">
                                {pair.status === 'VALID'
                                  ? `${pair.pearson_r} [${pair.pearson_ci_lower ?? '—'}, ${pair.pearson_ci_upper ?? '—'}]`
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-3 font-mono">{pair.r_squared ?? '—'}</td>
                              <td className="py-2.5 px-3 font-mono">
                                {pair.pearson_p ?? '—'} / <strong>{pair.pearson_p_adjusted ?? '—'}</strong>
                              </td>
                              <td className="py-2.5 px-3 font-mono">{pair.spearman_rho ?? '—'}</td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    pair.association === 'POTENTIAL_ASSOCIATION'
                                      ? 'bg-indigo-100 text-indigo-800'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {pair.association}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Interactive CPP vs CQA Scatter Plot */}
                  <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
                    {activeCorrPair && (
                      <>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {activeCorrPair.cpp} ({activeCorrPair.cpp_unit}) vs {activeCorrPair.cqa} (
                            {activeCorrPair.cqa_unit})
                          </h3>
                          <p className="text-xs text-slate-500 font-mono">
                            r = {activeCorrPair.pearson_r ?? '—'}, R² = {activeCorrPair.r_squared ?? '—'}, FDR p ={' '}
                            {activeCorrPair.pearson_p_adjusted ?? '—'}, slope = {activeCorrPair.regression_slope ?? '—'}
                          </p>
                        </div>

                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 10 }}>
                              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                              <XAxis
                                type="number"
                                dataKey="x"
                                name={activeCorrPair.cpp}
                                unit={` ${activeCorrPair.cpp_unit}`}
                                domain={['auto', 'auto']}
                                tick={{ fontSize: 11 }}
                              />
                              <YAxis
                                type="number"
                                dataKey="y"
                                name={activeCorrPair.cqa}
                                unit={` ${activeCorrPair.cqa_unit}`}
                                domain={['auto', 'auto']}
                                tick={{ fontSize: 11 }}
                              />
                              <ZAxis range={[60, 60]} />
                              <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                              <Scatter
                                name="Historical Baseline Batches"
                                data={(activeCorrPair.points || []).filter((pt: any) => pt.role === 'baseline')}
                                fill="#64748b"
                              />
                              <Scatter
                                name="Current Campaign Batches"
                                data={(activeCorrPair.points || []).filter((pt: any) => pt.role !== 'baseline')}
                                fill="#2563eb"
                              />
                            </ScatterChart>
                          </ResponsiveContainer>
                        </div>
                        {activeCorrPair.note && (
                          <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
                            {activeCorrPair.note}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: Statistical Methodology & Limitations */}
          {activeSectionTab === 'methodology' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  Statistical Methodology Implemented
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {(analysisResult?.methodology || []).map((m: string, idx: number) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Assumptions, Sample-Size Guards & Limitations
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {(analysisResult?.limitations || []).map((lim: string, idx: number) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload Multi-Batch Dataset Modal (Redundant manual Product Code / Name / Detail fields removed) */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                Upload BMR PDFs or Electronic Batch Records (.pdf, .csv, .xlsx)
              </h3>
              <button onClick={() => setUploadOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadDataset} className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-blue-950 space-y-1">
                <div className="font-bold">Automated BMR Extraction Active</div>
                <p className="text-[11px] text-blue-900 leading-relaxed">
                  Batch ID, Product ID, Product Name, Manufacturing Stage, Equipment ID, Process Parameters, Observed Values,
                  Units, Timestamps, Approved Operating Limits, and Page References are automatically extracted from the
                  uploaded BMR files or existing records—no manual product entry required.
                </p>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Select BMR PDF Documents or Electronic Batch Files (.pdf, .csv, .xlsx)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.csv,.xlsx"
                  onChange={(e) => setUploadFiles(Array.from(e.target.files || []))}
                  className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
                />
                {uploadFiles.length > 0 && (
                  <p className="text-[11px] text-slate-500 mt-1 font-mono">
                    {uploadFiles.length} file(s) selected ({uploadFiles.map((f) => f.name).join(', ')})
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || uploadFiles.length === 0}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {uploading ? 'Extracting & Analyzing...' : 'Extract BMRs & Run Comparison'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
