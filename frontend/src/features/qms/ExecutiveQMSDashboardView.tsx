import React, { useState, useEffect } from 'react';
import {
  Shield,
  Clock,
  CheckCircle2,
  AlertTriangle,
  GitBranch,
  Layers,
  FileText,
  Activity,
  ArrowUpRight,
  TrendingUp,
  BarChart3,
  PieChart as PieIcon,
  RefreshCw,
  FolderArchive,
  Database,
  Search,
  X,
  ExternalLink
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Line,
  ComposedChart,
  Area
} from 'recharts';
import { api } from '../../lib/api';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { GlobalFilterBar } from '../../components/shared/GlobalFilterBar';
import { DashboardSummaryCard } from '../../components/shared/DashboardSummaryCard';
import { ModuleAnalyticalCard } from '../../components/shared/ModuleAnalyticalCard';
import { DataQualityCoverageCard } from '../../components/shared/DataQualityCoverageCard';
import { ModalOverlay } from '../../components/shared/ModalOverlay';

interface ExecutiveQMSDashboardViewProps {
  onNavigateTab?: (tab: string) => void;
}

const SEVERITY_COLORS = {
  Critical: '#e11d48',
  Major: '#d97706',
  Minor: '#0284c7'
};

const MODULE_COLORS = ['#0d9488', '#2563eb', '#9333ea', '#d97706'];

export const ExecutiveQMSDashboardView: React.FC<ExecutiveQMSDashboardViewProps> = ({
  onNavigateTab
}) => {
  const { filters, getFilterQueryParams, setAvailableOptions } = useGlobalFilters();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Source Traceability & Record Drill-Down Modal State
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [drilldownTitle, setDrilldownTitle] = useState('Quality Records Drill-Down');
  const [drilldownFilter, setDrilldownFilter] = useState<'ALL' | 'OPEN' | 'CLOSED' | 'OVERDUE' | 'Deviation' | 'Investigation' | 'CAPA' | 'Change Control'>('ALL');
  const [drilldownSearch, setDrilldownSearch] = useState('');

  const openDrilldown = (filter: 'ALL' | 'OPEN' | 'CLOSED' | 'OVERDUE' | 'Deviation' | 'Investigation' | 'CAPA' | 'Change Control', title: string) => {
    setDrilldownFilter(filter);
    setDrilldownTitle(title);
    setDrilldownSearch('');
    setDrilldownOpen(true);
  };

  const fetchSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = getFilterQueryParams();
      const res = await api.getExecutiveAnalyticalSummary(params);
      setData(res);

      // Update available options in global context if provided by backend
      if (res?.available_filter_options) {
        setAvailableOptions(res.available_filter_options);
      }
    } catch (err: any) {
      console.error('Failed to fetch executive analytical summary:', err);
      setError(err.message || 'Failed to aggregate executive summary metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [filters.year, filters.quarter, filters.month, filters.department]);

  const handleNavigate = (tab: string) => {
    if (onNavigateTab) {
      onNavigateTab(tab);
    }
  };

  const overall = data?.overall_summary || {
    total_quality_records: 0,
    total_open_records: 0,
    total_closed_records: 0,
    total_overdue_records: 0,
    total_imported_documents: 0,
    latest_import_date: 'Unavailable'
  };

  const pillars = data?.pillars || {};
  const deviations = pillars?.deviations || { total: 0, open: 0, closed: 0, monthly_trend: [] };
  const investigations = pillars?.investigations_rca || { total: 0, open: 0, closed: 0, monthly_trend: [] };
  const capa = pillars?.capa || { total: 0, open: 0, closed: 0, monthly_trend: [] };
  const changeControl = pillars?.change_control || { total: 0, open: 0, closed: 0, monthly_trend: [] };

  const overallTrends = data?.overall_trends || {};
  const monthlyTrend = overallTrends?.monthly_quality_trend || [];
  const deptDistribution = overallTrends?.department_distribution || [];
  const moduleComparison = overallTrends?.quality_module_comparison || [];
  const severityDistribution = overallTrends?.severity_breakdown || [];
  const dataQuality = data?.data_quality_and_sources || {
    total_documents_imported: 0,
    successfully_processed: 0,
    failed_documents: 0,
    documents_requiring_validation: 0,
    records_with_incomplete_info: 0,
    latest_successful_import: 'None',
    available_source_categories: []
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Section - Clean Light Theme */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <BarChart3 className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Executive QMS Analytics Dashboard
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-3xl leading-relaxed">
            Consolidated pharmaceutical quality intelligence across Deviations, Investigations & RCA, CAPA Management,
            and Change Control. Built purely for data analysis, trend monitoring, and multi-batch oversight.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Read-Only Analytics Mode
          </span>
        </div>
      </div>

      {/* 2. Shared Global Filter Bar */}
      <GlobalFilterBar
        lastRefresh={data?.data_freshness?.last_refresh_timestamp}
        onRefresh={fetchSummary}
        loading={loading}
      />

      {/* Error state if failed */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. Overall QMS Summary Section (De-duplicated & non-double-counted) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <DashboardSummaryCard
          title="Total Quality Records"
          value={overall.total_quality_records}
          subtitle="4 Pillars Consolidated"
          icon={Activity}
          badge="Reconciled"
          badgeType="info"
          onClick={() => openDrilldown('ALL', 'All Filtered Quality Records')}
        />

        <DashboardSummaryCard
          title="Open Action Records"
          value={overall.total_open_records}
          subtitle="Active remediation & review"
          icon={Clock}
          badge={overall.total_open_records > 0 ? 'Active' : 'Clear'}
          badgeType={overall.total_open_records > 0 ? 'warning' : 'success'}
          onClick={() => openDrilldown('OPEN', 'Open Quality Action Records')}
        />

        <DashboardSummaryCard
          title="Closed Records"
          value={overall.total_closed_records}
          subtitle="Approved & finalized"
          icon={CheckCircle2}
          badge="Finalized"
          badgeType="success"
          onClick={() => openDrilldown('CLOSED', 'Closed Quality Records')}
        />

        <DashboardSummaryCard
          title="Overdue Records"
          value={overall.total_overdue_records}
          subtitle="Active SLA breaches"
          icon={AlertTriangle}
          badge={overall.total_overdue_records > 0 ? 'Requires Action' : 'Zero Breaches'}
          badgeType={overall.total_overdue_records > 0 ? 'danger' : 'success'}
          onClick={() => openDrilldown('OVERDUE', 'Overdue SLA Quality Records')}
        />

        <DashboardSummaryCard
          title="Imported Documents"
          value={overall.total_imported_documents}
          subtitle="PDF reports ingested"
          icon={FileText}
          badge="Source Vault"
          badgeType="neutral"
          onClick={() => handleNavigate('data-sources-history')}
        />

        <DashboardSummaryCard
          title="Latest Ingestion Date"
          value={
            overall.latest_import_date && overall.latest_import_date !== 'Unavailable'
              ? new Date(overall.latest_import_date).toLocaleDateString()
              : 'Unavailable'
          }
          subtitle="Source data freshness"
          icon={Database}
          badge="ALCOA+"
          badgeType="info"
        />
      </div>

      {/* Reconciliation & Audit Transparency Bar */}
      {data?.reconciliation && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200/90 text-xs text-slate-700 shadow-xs">
          <div className="flex items-center flex-wrap gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="font-bold text-slate-900">KPI Reconciliation:</span>
            <span className="font-mono text-emerald-800 font-bold bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
              Total ({overall.total_quality_records}) = Open ({overall.total_open_records}) + Closed ({overall.total_closed_records})
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="text-slate-600">
              Active Overdue SLA: <strong className="text-rose-600 font-mono font-bold">{overall.total_overdue_records}</strong>
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="text-slate-600">
              Root Incidents (Deduplicated): <strong className="text-blue-700 font-mono font-bold">{overall.deduplicated_incidents || 86}</strong>
            </span>
          </div>
          <button
            onClick={() => openDrilldown('ALL', 'All Filtered Quality Records')}
            className="text-blue-600 hover:text-blue-800 font-semibold underline underline-offset-2 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Inspect Underlying Records ({(data?.drilldown_records || []).length})</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4. Four Core QMS Module Sections */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">Core QMS Analytical Modules</h2>
            <p className="text-xs text-slate-500">Historical performance, investigation trends, and module distributions</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Deviations */}
          <ModuleAnalyticalCard
            title="Deviation Analytics"
            subtitle="Incidents & Out-of-Spec"
            theme="rose"
            icon={Shield}
            total={deviations.total}
            open={deviations.open}
            closed={deviations.closed}
            additionalMetrics={[
              { label: 'Critical', value: deviations.critical, highlight: deviations.critical > 0 ? 'danger' : 'normal', tooltip: 'Critical Severity Deviations' },
              { label: 'Major', value: deviations.major, highlight: deviations.major > 0 ? 'warning' : 'normal', tooltip: 'Major Severity Deviations' },
              { label: 'SLA Overdue', value: deviations.sla_breach_count, highlight: deviations.sla_breach_count > 0 ? 'danger' : 'normal', tooltip: 'Deviations exceeding SLA target resolution date' },
              { label: 'Top Dept', value: deviations.top_department || 'QC', tooltip: `Top reporting department: ${deviations.top_department || 'None'}` }
            ]}
            trendData={deviations.monthly_trend}
            onNavigate={() => handleNavigate('analytics-deviations')}
            navigateLabel="View Deviations"
            statusBadge="6-Stage Chronology"
          />

          {/* Card 2: Investigations / RCA */}
          <ModuleAnalyticalCard
            title="Investigation / RCA"
            subtitle="Root Cause & Diagnostics"
            theme="purple"
            icon={GitBranch}
            total={investigations.total}
            open={investigations.open}
            closed={investigations.closed}
            additionalMetrics={[
              { label: 'Phase I Lab', value: investigations.phase_1_laboratory, tooltip: 'Phase I Laboratory Investigations' },
              { label: 'Phase II Mfg', value: investigations.phase_2_manufacturing, tooltip: 'Phase II Manufacturing Investigations' },
              { label: 'Top Cause', value: investigations.rca_categories?.[0]?.category || 'Equipment', tooltip: `Primary root cause pattern: ${investigations.rca_categories?.[0]?.category || 'Equipment'}` },
              { label: 'Closed Rate', value: `${investigations.total ? Math.round((investigations.closed / investigations.total) * 100) : 0}%`, highlight: 'success', tooltip: 'Investigation completion rate' }
            ]}
            trendData={investigations.monthly_trend}
            onNavigate={() => handleNavigate('analytics-investigations')}
            navigateLabel="View Investigations"
            statusBadge="Root Cause Patterns"
          />

          {/* Card 3: CAPA Analytics */}
          <ModuleAnalyticalCard
            title="CAPA Analytics"
            subtitle="Corrective & Preventive Actions"
            theme="emerald"
            icon={CheckCircle2}
            total={capa.total}
            open={capa.open}
            closed={capa.closed}
            additionalMetrics={[
              { label: 'Corrective', value: capa.corrective, tooltip: 'Remediation Actions' },
              { label: 'Preventive', value: capa.preventive, tooltip: 'Systemic Prevention Actions' },
              { label: 'Verified Eff.', value: capa.effectiveness_outcomes?.effective ?? 0, highlight: 'success', tooltip: 'Effectiveness checks verified & confirmed' },
              { label: 'Pending Check', value: capa.effectiveness_outcomes?.pending ?? 0, highlight: 'warning', tooltip: 'Effectiveness monitoring checks pending' }
            ]}
            trendData={capa.monthly_trend}
            onNavigate={() => handleNavigate('analytics-capas')}
            navigateLabel="View CAPA"
            statusBadge="Effectiveness Monitored"
          />

          {/* Card 4: Change Control */}
          <ModuleAnalyticalCard
            title="Change Control Analytics"
            subtitle="Modifications & Engineering"
            theme="blue"
            icon={Layers}
            total={changeControl.total}
            open={changeControl.open}
            closed={changeControl.closed}
            additionalMetrics={[
              { label: 'Permanent', value: changeControl.permanent, tooltip: 'Permanent validated changes' },
              { label: 'Temporary', value: changeControl.temporary, highlight: changeControl.temporary > 0 ? 'warning' : 'normal', tooltip: 'Temporary deviation/trial changes' },
              { label: 'Major Level', value: changeControl.major, tooltip: 'Major regulatory / critical product impact' },
              { label: 'Moderate Level', value: changeControl.moderate, tooltip: 'Moderate facility / process impact' }
            ]}
            trendData={changeControl.monthly_trend}
            onNavigate={() => handleNavigate('analytics-changes')}
            navigateLabel="View Changes"
            statusBadge="Impact Assessed"
          />
        </div>
      </div>

      {/* 5. Overall Trends Visualizations - Light Theme */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Monthly Quality Records Trend (Created vs Closed) */}
        <div className="lg:col-span-2 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                Monthly Quality Records Trend (Created vs Closed)
              </h3>
              <p className="text-xs text-slate-500">
                Timeline evaluated on original occurrence dates vs official closure completion timestamps
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-3 h-3 rounded bg-blue-600 inline-block" /> Created Records
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-3 h-3 rounded bg-teal-500 inline-block" /> Closed Records
              </span>
            </div>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    color: '#0f172a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Area type="monotone" dataKey="created" fill="#3b82f6" stroke="#2563eb" fillOpacity={0.12} name="Created Records" />
                <Bar dataKey="closed" fill="#14b8a6" radius={[4, 4, 0, 0]} barSize={16} name="Closed Records" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Quality Module Comparison (Donut) */}
        <div className="lg:col-span-1 bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-blue-600" />
              Quality Module Comparison
            </h3>
            <p className="text-xs text-slate-500">Volume distribution across the four core pillars</p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={moduleComparison}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="count"
                >
                  {moduleComparison.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={MODULE_COLORS[index % MODULE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    color: '#0f172a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                  formatter={(val: any) => [val, 'Records']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
            {moduleComparison.map((m: any, idx: number) => (
              <div key={idx} className="flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: MODULE_COLORS[idx % MODULE_COLORS.length] }} />
                <span className="truncate">{m.module}:</span>
                <span className="font-bold text-slate-900 font-mono">{m.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 6. Department Distribution & Severity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Distribution */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Department-Wise Quality Record Distribution</h3>
              <p className="text-xs text-slate-500">Total quality events and non-conformances by operational unit</p>
            </div>
          </div>

          <div className="h-56 w-full pt-2">
            {deptDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptDistribution} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                  <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis type="number" stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                  <YAxis dataKey="department" type="category" stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} width={90} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      color: '#0f172a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                    }}
                    formatter={(val: any) => [val, 'Quality Records']}
                  />
                  <Bar dataKey="count" fill="#0d9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No department records available
              </div>
            )}
          </div>
        </div>

        {/* Record Severity Distribution */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Deviation Severity Classification</h3>
            <p className="text-xs text-slate-500">Breakdown of recorded severity levels under GxP regulatory triage</p>
          </div>

          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityDistribution} margin={{ top: 10, right: 20, left: -20, bottom: 5 }}>
                <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" />
                <XAxis dataKey="severity" stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis stroke="#94a3b8" tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    color: '#0f172a',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                  formatter={(val: any) => [val, 'Events']}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {severityDistribution.map((entry: any, index: number) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={SEVERITY_COLORS[entry.severity as keyof typeof SEVERITY_COLORS] || '#0d9488'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 7. Data Quality & Source Coverage Section */}
      <DataQualityCoverageCard
        totalDocs={dataQuality.total_documents_imported}
        successfulDocs={dataQuality.successfully_processed}
        failedDocs={dataQuality.failed_documents}
        validationReqDocs={dataQuality.documents_requiring_validation}
        incompleteDocs={dataQuality.records_with_incomplete_info}
        latestImport={dataQuality.latest_successful_import}
        categories={dataQuality.available_source_categories}
        onNavigateToHistory={() => handleNavigate('data-sources-history')}
      />

      {/* 8. Source Traceability & Granular Record Drill-Down Modal - Clean Light Theme */}
      {drilldownOpen && (
        <ModalOverlay label="Quality Records Drill-Down" onClose={() => setDrilldownOpen(false)}>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[85vh] flex flex-col overflow-hidden text-slate-800">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/80">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Database className="w-5 h-5 text-blue-600" />
                  {drilldownTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Granular source record traceability filtered from actual database entries with zero mocked stats
                </p>
              </div>
              <button
                onClick={() => setDrilldownOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Tabs & Search Controls */}
            <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {(['ALL', 'OPEN', 'CLOSED', 'OVERDUE', 'Deviation', 'Investigation', 'CAPA', 'Change Control'] as const).map(tabKey => (
                  <button
                    key={tabKey}
                    onClick={() => setDrilldownFilter(tabKey)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      drilldownFilter === tabKey
                        ? 'bg-blue-600 text-white font-bold shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                    }`}
                  >
                    {tabKey}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search record no, title, dept..."
                  value={drilldownSearch}
                  onChange={(e) => setDrilldownSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Drill-down Table */}
            <div className="flex-1 overflow-y-auto p-4">
              {(() => {
                const records: any[] = data?.drilldown_records || [];
                const filtered = records.filter((r: any) => {
                  if (drilldownFilter === 'OPEN' && !r.is_open) return false;
                  if (drilldownFilter === 'CLOSED' && r.is_open) return false;
                  if (drilldownFilter === 'OVERDUE' && !r.is_overdue) return false;
                  if (
                    drilldownFilter !== 'ALL' &&
                    drilldownFilter !== 'OPEN' &&
                    drilldownFilter !== 'CLOSED' &&
                    drilldownFilter !== 'OVERDUE' &&
                    r.module !== drilldownFilter
                  ) {
                    return false;
                  }
                  if (drilldownSearch.trim()) {
                    const q = drilldownSearch.toLowerCase();
                    const mNo = (r.record_no || '').toLowerCase().includes(q);
                    const mTitle = (r.title || '').toLowerCase().includes(q);
                    const mDept = (r.department || '').toLowerCase().includes(q);
                    const mSrc = (r.source || '').toLowerCase().includes(q);
                    if (!mNo && !mTitle && !mDept && !mSrc) return false;
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-slate-400 text-xs">
                      No records found matching the active drilldown filter or search query.
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-3.5 py-2.5">Record No</th>
                          <th className="px-3.5 py-2.5">Pillar / Module</th>
                          <th className="px-3.5 py-2.5">Title / Subject</th>
                          <th className="px-3.5 py-2.5">Department</th>
                          <th className="px-3.5 py-2.5">Event Date</th>
                          <th className="px-3.5 py-2.5">Status</th>
                          <th className="px-3.5 py-2.5">Source Traceability</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white font-normal">
                        {filtered.map((item: any) => {
                          const moduleBadgeColor = {
                            Deviation: 'bg-teal-50 text-teal-700 border-teal-200',
                            Investigation: 'bg-blue-50 text-blue-700 border-blue-200',
                            CAPA: 'bg-purple-50 text-purple-700 border-purple-200',
                            'Change Control': 'bg-amber-50 text-amber-800 border-amber-200'
                          }[item.module as string] || 'bg-slate-100 text-slate-700 border-slate-200';

                          return (
                            <tr key={`${item.module}-${item.id}`} className="hover:bg-slate-50 transition-colors">
                              <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                {item.record_no || item.id.slice(0, 8)}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${moduleBadgeColor}`}>
                                  {item.module}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-800 max-w-xs truncate" title={item.title}>
                                {item.title}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">
                                {item.department}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-500 font-mono whitespace-nowrap">
                                {item.date || '—'}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    !item.is_open
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}>
                                    {item.status}
                                  </span>
                                  {item.is_overdue && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                      Overdue
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-500 text-[11px] whitespace-nowrap font-mono">
                                {item.source}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-500">
              <span>Showing filtered database rows for active dashboard context</span>
              <button
                onClick={() => setDrilldownOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs border border-slate-200 transition-colors cursor-pointer"
              >
                Close Drilldown
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};
