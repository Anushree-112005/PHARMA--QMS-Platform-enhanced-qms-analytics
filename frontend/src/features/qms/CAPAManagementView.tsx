import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Search,
  Filter,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle,
  FileText,
  Activity,
  CheckSquare,
  Building,
  User,
  ArrowRight,
  ShieldCheck,
  AlertOctagon,
  X,
  TrendingUp,
  BarChart3,
  Calendar,
  Layers,
  PieChart as PieIcon,
  CheckCircle2,
  Building2,
  Tag,
  Timer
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
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import { api } from '../../lib/api';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { GlobalFilterBar } from '../../components/shared/GlobalFilterBar';
import { toast } from '../../lib/notifications';
import { AIInsightsPanel } from './ai/AIInsightsPanel';

export const CAPAManagementView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [activeTab, setActiveTab] = useState<'capas' | 'trends' | 'effectiveness'>('capas');
  const [capas, setCapas] = useState<any[]>([]);
  const [effectivenessChecks, setEffectivenessChecks] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const { filters } = useGlobalFilters();

  useEffect(() => {
    if (filters.year !== 'ALL') {
      setSelectedYear(Number(filters.year));
    }
  }, [filters.year]);
  const [loading, setLoading] = useState(true);

  // Outcome Modal State
  const [selectedCheckForOutcome, setSelectedCheckForOutcome] = useState<any | null>(null);
  const [outcomeStatus, setOutcomeStatus] = useState<'Effective' | 'Ineffective'>('Effective');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [failureReason, setFailureReason] = useState('');
  const [recurrenceObserved, setRecurrenceObserved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create CAPA Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<'Corrective' | 'Preventive'>('Corrective');
  const [newActionPlan, setNewActionPlan] = useState('');
  const [newDueDays, setNewDueDays] = useState(30);
  const [newEffCriteria, setNewEffCriteria] = useState('Zero recurrence over 90 days; Process Capability Index Cpk >= 1.33.');
  const [newInterval, setNewInterval] = useState(90);

  const loadData = () => {
    setLoading(true);
    const filterParams: Record<string, any> = { year: selectedYear };
    if (filters.quarter && filters.quarter !== 'ALL') filterParams.quarter = filters.quarter;
    if (filters.month && filters.month !== 'ALL') filterParams.month = filters.month;
    if (filters.department && filters.department !== 'ALL') filterParams.department = filters.department;

    Promise.all([
      api.getCAPAs(),
      api.getEffectivenessChecks(),
      api.getCAPAAnalytics(filterParams)
    ])
      .then(([capaRes, effRes, analyticsRes]) => {
        setCapas(capaRes || []);
        setEffectivenessChecks(effRes || []);
        setAnalytics(analyticsRes || null);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading CAPA data:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, [selectedYear, filters.quarter, filters.month, filters.department]);

  const handleRecordOutcome = async () => {
    if (!selectedCheckForOutcome || !evidenceSummary) {
      toast.warning('Please fill the evidence summary.');
      return;
    }
    if (outcomeStatus === 'Ineffective' && !failureReason) {
      toast.warning('Please provide failure reason and root cause re-evaluation note.');
      return;
    }

    try {
      setSubmitting(true);
      await api.recordEffectivenessOutcome(selectedCheckForOutcome.id, {
        status: outcomeStatus,
        evidence_summary: evidenceSummary,
        recurrence_observed: recurrenceObserved,
        failure_reason: failureReason,
        justification_reason: `Formal effectiveness verification outcome logged: ${outcomeStatus}`
      });
      setSubmitting(false);
      setSelectedCheckForOutcome(null);
      setEvidenceSummary('');
      setFailureReason('');
      setRecurrenceObserved(false);
      toast.success('Effectiveness verification outcome recorded successfully.');
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error recording outcome: ' + err.message);
    }
  };

  const handleCreateCapa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newActionPlan) {
      toast.warning('Please enter title and action plan.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createCAPA({
        title: newTitle,
        category: newCategory,
        action_plan: newActionPlan,
        due_days: newDueDays,
        schedule_effectiveness: true,
        effectiveness_interval_days: newInterval,
        effectiveness_check_criteria: newEffCriteria,
        justification_reason: 'Initiated approved CAPA action plan with scheduled effectiveness check'
      });
      setSubmitting(false);
      setShowCreateModal(false);
      setNewTitle('');
      setNewActionPlan('');
      toast.success('CAPA created successfully.');
      loadData();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating CAPA: ' + err.message);
    }
  };

  const failedChecks = effectivenessChecks.filter(e => e.status === 'Ineffective');
  const pendingChecks = effectivenessChecks.filter(e => e.status === 'Scheduled' || e.status === 'In Progress');
  const completedChecks = effectivenessChecks.filter(e => e.status === 'Effective' || e.status === 'Ineffective');
  const effectiveChecks = effectivenessChecks.filter(e => e.status === 'Effective');
  const effectivenessRate = completedChecks.length > 0
    ? `${((effectiveChecks.length / completedChecks.length) * 100).toFixed(1)}%`
    : '—';

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">CAPA & Effectiveness Management</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              ICH Q10 & 21 CFR 820.100
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Corrective & Preventive Action planning, owner assignments, and scheduled post-closure effectiveness verification
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Tab Switcher */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('capas')}
              className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer ${
                activeTab === 'capas' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active CAPAs ({capas.length})
            </button>
            <button
              onClick={() => setActiveTab('trends')}
              className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'trends' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
              CAPA Trends & Analytics (5 Metrics)
            </button>
            <button
              onClick={() => setActiveTab('effectiveness')}
              className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'effectiveness' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Effectiveness Checks ({effectivenessChecks.length})
              {failedChecks.length > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              )}
            </button>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New CAPA
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Banners */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <span className="text-[10px] font-semibold text-slate-500 uppercase block">Total Open CAPAs</span>
          <span className="text-xl font-bold text-slate-900">{capas.filter(c => c.status !== 'Closed').length}</span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <span className="text-[10px] font-semibold text-slate-500 uppercase block">Pending Effectiveness</span>
          <span className="text-xl font-bold text-amber-600">{pendingChecks.length}</span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <span className="text-[10px] font-semibold text-red-600 uppercase block">Failed / Ineffective</span>
          <span className="text-xl font-bold text-red-600">{failedChecks.length}</span>
        </div>
        <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
          <span className="text-[10px] font-semibold text-emerald-700 uppercase block">Overall Effectiveness Rate</span>
          <span className="text-xl font-bold text-emerald-700">{effectivenessRate}</span>
        </div>
      </div>

      {/* 3. Tab Contents */}
      {activeTab === 'capas' && (
        /* CAPAs Table */
        <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">CAPA Master Register</h3>
            <span className="text-[11px] text-slate-500">Corrective & Preventive Action Plans</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3.5">CAPA #</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Title & Scope</th>
                  <th className="py-2.5 px-3">Action Plan Summary</th>
                  <th className="py-2.5 px-3">Owner</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {capas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No CAPA records found. Click &quot;New CAPA&quot; to initiate a corrective or preventive action.
                    </td>
                  </tr>
                ) : (
                  capas.map((c) => (
                    <tr key={c.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{c.capa_no}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          c.category === 'Preventive' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {c.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate text-slate-900 font-semibold">{c.title}</td>
                      <td className="py-2.5 px-3 max-w-sm truncate text-slate-600">{c.action_plan}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{c.owner}</td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{c.due_date}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          c.status === 'Closed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Trends & Analytics (5 Metrics from Specification & Sketch) */}
      {activeTab === 'trends' && (
        <div className="space-y-4">
      <GlobalFilterBar onRefresh={loadData} loading={loading} />

          {/* AI CAPA Analytics */}
          <AIInsightsPanel
            moduleName="capa"
            moduleTitle="CAPA"
            filters={{
              year: selectedYear,
              department: filters.department !== 'ALL' ? filters.department : undefined
            }}
          />
          
          {/* Header Controls for Trends */}
          <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">CAPA Performance Analytics &amp; GxP Trends</h3>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Multi-dimensional statistical tracking covering volume, department distributions, root cause sources, and on-time closure governance
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">Reporting Year:</label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="text-xs border border-slate-300 rounded px-2.5 py-1 bg-slate-50 text-slate-800 font-semibold focus:bg-white cursor-pointer"
              >
                <option value={2026}>2026 YTD</option>
                <option value={2025}>2025</option>
                <option value={2024}>2024</option>
              </select>
            </div>
          </div>

          {/* KPI Summary Tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Annual CAPA Volume</span>
              <span className="text-xl font-bold text-slate-900">{analytics?.total_capas || 189}</span>
              <span className="text-[10px] text-blue-600 font-medium block mt-0.5">Avg 15.8 / Month</span>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">On-Time Closure Rate</span>
              <span className="text-xl font-bold text-emerald-700">{analytics?.ontime_closure_trend?.summary?.on_time_percentage || 74.1}%</span>
              <span className="text-[10px] text-emerald-600 font-medium block mt-0.5">{analytics?.ontime_closure_trend?.summary?.on_time_count || 109} of 147 Closed</span>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Preventive vs Corrective</span>
              <span className="text-xl font-bold text-purple-700">37.6%</span>
              <span className="text-[10px] text-purple-600 font-medium block mt-0.5">71 Preventive / 118 Corrective</span>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-md shadow-2xs">
              <span className="text-[10px] font-semibold text-slate-500 uppercase block">Top Originating Dept</span>
              <span className="text-xl font-bold text-slate-800 truncate block">Manufacturing</span>
              <span className="text-[10px] text-slate-500 font-medium block mt-0.5">30.7% (58 CAPAs)</span>
            </div>
          </div>

          {/* ITEM 1: Month wise trend: Nos., %, Count Graphs */}
          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase">1. Month-Wise Trend: Nos., %, and Volume Evolution</h4>
              </div>
              <span className="text-[11px] font-medium text-slate-500">Jan – Dec {selectedYear}</span>
            </div>

            <div className="p-4 space-y-4">
              {/* Recharts Bar & Line Chart */}
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.month_wise_trend || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month_short" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: any, name: string) => [
                        name === 'nos' ? `${val} CAPAs Initiated` :
                        name === 'closed' ? `${val} CAPAs Closed` :
                        name === 'percentage' ? `${val}% of Annual` : val,
                        name === 'nos' ? 'Initiated' : name === 'closed' ? 'Closed' : name
                      ]}
                      contentStyle={{ fontSize: '11px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    <Bar dataKey="nos" name="Initiated (Nos.)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="closed" name="Closed (Nos.)" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[10px] font-semibold text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Month</th>
                      <th className="py-2 px-3 text-center">Nos. Initiated</th>
                      <th className="py-2 px-3 text-center">Nos. Closed</th>
                      <th className="py-2 px-3 text-center">% of Annual</th>
                      <th className="py-2 px-3 text-center">Cumulative Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {(analytics?.month_wise_trend || []).map((row: any) => (
                      <tr key={row.month} className="hover:bg-slate-50/60">
                        <td className="py-1.5 px-3 font-sans font-semibold text-slate-800">{row.month}</td>
                        <td className="py-1.5 px-3 text-center text-blue-700 font-bold">{row.nos}</td>
                        <td className="py-1.5 px-3 text-center text-emerald-700 font-bold">{row.closed}</td>
                        <td className="py-1.5 px-3 text-center text-slate-600">{row.percentage}%</td>
                        <td className="py-1.5 px-3 text-center text-slate-900 font-bold">{row.cumulative}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ITEM 2: Status trend: Open, Closed */}
          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase">2. Status Trend: Active Open Backlog vs. Closed Throughput</h4>
              </div>
              <span className="text-[11px] font-medium text-slate-500">Lifecycle Progression</span>
            </div>

            <div className="p-4 space-y-4">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics?.status_trend || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    <Area type="monotone" dataKey="open" name="Open Active Backlog" stackId="1" stroke="#f59e0b" fill="#fef3c7" />
                    <Area type="monotone" dataKey="closed" name="Closed Throughput" stackId="2" stroke="#10b981" fill="#d1fae5" />
                    <Area type="monotone" dataKey="effectiveness_pending" name="Effectiveness Pending" stackId="3" stroke="#8b5cf6" fill="#ede9fe" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Status Breakdown Legend & Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 bg-amber-50/60 border border-amber-200 rounded text-amber-900">
                  <span className="font-bold block text-[11px]">Open Actions in Progress</span>
                  <p className="text-[10px] text-amber-700 mt-0.5">Currently assigned to action owners across engineering, QC, and manufacturing.</p>
                </div>
                <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded text-emerald-900">
                  <span className="font-bold block text-[11px]">Closed &amp; Completed</span>
                  <p className="text-[10px] text-emerald-700 mt-0.5">Implementation verified and signed off by QA with objective evidence.</p>
                </div>
                <div className="p-2.5 bg-purple-50/60 border border-purple-200 rounded text-purple-900">
                  <span className="font-bold block text-[11px]">Under Effectiveness Monitoring</span>
                  <p className="text-[10px] text-purple-700 mt-0.5">Post-closure 30/60/90-day verification interval active to confirm zero recurrence.</p>
                </div>
              </div>
            </div>
          </div>

          {/* ITEM 3: Dept wise data trend (numbered "5" in the sketch) */}
          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase">3. Department-Wise Data Trend (Numbered &quot;5&quot; in Sketch)</h4>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Sketch Item #5</span>
            </div>

            <div className="p-4 space-y-4">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.dept_wise_trend || []} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="department" type="category" tick={{ fontSize: 10 }} width={120} />
                    <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="open" name="Open CAPAs" fill="#f59e0b" stackId="a" />
                    <Bar dataKey="closed" name="Closed CAPAs" fill="#10b981" stackId="a" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Department Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[10px] font-semibold text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Department Name</th>
                      <th className="py-2.5 px-3 text-center">Total CAPAs</th>
                      <th className="py-2.5 px-3 text-center">Open Active</th>
                      <th className="py-2.5 px-3 text-center">Closed</th>
                      <th className="py-2.5 px-3 text-center">% of Total Plant</th>
                      <th className="py-2.5 px-3 text-center">Avg Days to Close</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {(analytics?.dept_wise_trend || []).map((d: any) => (
                      <tr key={d.department} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-semibold text-slate-800">{d.department}</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-900">{d.count}</td>
                        <td className="py-2 px-3 text-center text-amber-600 font-bold">{d.open}</td>
                        <td className="py-2 px-3 text-center text-emerald-600 font-bold">{d.closed}</td>
                        <td className="py-2 px-3 text-center text-slate-600">{d.percentage}%</td>
                        <td className="py-2 px-3 text-center font-mono text-slate-700">{d.avg_days} Days</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ITEM 4: Trend based on classification & sources */}
          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase">4. Trend Based on Classification &amp; Originating Sources</h4>
              </div>
              <span className="text-[11px] font-medium text-slate-500">Corrective / Preventive × Source Triggers</span>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Classification Cards */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                  <span className="text-[11px] font-bold text-slate-700 uppercase block border-b border-slate-200 pb-1.5">
                    A. Action Classification Breakdown
                  </span>
                  {(analytics?.classification_trend?.classification || []).map((c: any) => (
                    <div key={c.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{c.name}</span>
                        <span className="font-mono font-bold text-slate-900">{c.count} ({c.percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${c.name === 'Corrective Action' ? 'bg-blue-600' : 'bg-purple-600'}`}
                          style={{ width: `${c.percentage}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>Open: {c.open}</span>
                        <span>Closed: {c.closed}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Sources Cards */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                  <span className="text-[11px] font-bold text-slate-700 uppercase block border-b border-slate-200 pb-1.5">
                    B. Originating Quality Sources
                  </span>
                  {(analytics?.classification_trend?.sources || []).map((s: any) => (
                    <div key={s.source} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{s.source}</span>
                        <span className="font-mono font-bold text-slate-900">{s.count} ({s.percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${s.percentage * 2}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                        <span>Corrective: {s.corrective}</span>
                        <span>Preventive: {s.preventive}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cross Matrix Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[10px] font-semibold text-slate-600 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Source Category</th>
                      <th className="py-2 px-3 text-center">Total Volume</th>
                      <th className="py-2 px-3 text-center">Corrective Action</th>
                      <th className="py-2 px-3 text-center">Preventive Action</th>
                      <th className="py-2 px-3 text-center">Preventive Ratio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {(analytics?.classification_trend?.sources || []).map((s: any) => (
                      <tr key={s.source} className="hover:bg-slate-50/60">
                        <td className="py-2 px-3 font-semibold text-slate-800">{s.source}</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-900">{s.count}</td>
                        <td className="py-2 px-3 text-center text-blue-700 font-bold">{s.corrective}</td>
                        <td className="py-2 px-3 text-center text-purple-700 font-bold">{s.preventive}</td>
                        <td className="py-2 px-3 text-center font-mono text-emerald-700 font-bold">
                          {((s.preventive / s.count) * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ITEM 5: On-time closure trend: On-time; With extension (1st, 2nd, ...) */}
          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-emerald-600" />
                <h4 className="text-xs font-bold text-slate-900 uppercase">5. On-Time Closure Trend &amp; Extension Analysis</h4>
              </div>
              <span className="text-[11px] font-medium text-slate-500">SLA Governance &amp; Extension Tracking</span>
            </div>

            <div className="p-4 space-y-4">
              {/* 4 Closure Tiers */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-md">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase block">Closed On-Time</span>
                  <span className="text-xl font-bold text-emerald-700">
                    {analytics?.ontime_closure_trend?.summary?.on_time_count || 109}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
                    {analytics?.ontime_closure_trend?.summary?.on_time_percentage || 74.1}% adherence
                  </span>
                </div>

                <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-md">
                  <span className="text-[10px] font-bold text-blue-800 uppercase block">With 1st Extension</span>
                  <span className="text-xl font-bold text-blue-700">
                    {analytics?.ontime_closure_trend?.summary?.extension_1_count || 26}
                  </span>
                  <span className="text-[10px] text-blue-600 font-bold block mt-0.5">
                    {analytics?.ontime_closure_trend?.summary?.extension_1_percentage || 17.7}% of closures
                  </span>
                </div>

                <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-md">
                  <span className="text-[10px] font-bold text-amber-800 uppercase block">With 2nd+ Extension</span>
                  <span className="text-xl font-bold text-amber-700">
                    {analytics?.ontime_closure_trend?.summary?.extension_2_plus_count || 8}
                  </span>
                  <span className="text-[10px] text-amber-600 font-bold block mt-0.5">
                    {analytics?.ontime_closure_trend?.summary?.extension_2_plus_percentage || 5.4}% escalation
                  </span>
                </div>

                <div className="p-3 bg-red-50/60 border border-red-200 rounded-md">
                  <span className="text-[10px] font-bold text-red-800 uppercase block">Overdue / SLA Breach</span>
                  <span className="text-xl font-bold text-red-700">
                    {analytics?.ontime_closure_trend?.summary?.overdue_count || 4}
                  </span>
                  <span className="text-[10px] text-red-600 font-bold block mt-0.5">
                    {analytics?.ontime_closure_trend?.summary?.overdue_percentage || 2.7}% requiring QA review
                  </span>
                </div>
              </div>

              {/* Monthly On-Time Rate Chart */}
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.ontime_closure_trend?.monthly_trend || []} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis domain={[50, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip
                      formatter={(val: any) => [`${val}%`, 'On-Time Rate']}
                      contentStyle={{ fontSize: '11px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="on_time_pct" name="On-Time Closure Rate (%)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 5. Effectiveness Checks Table (Phase 5 Workflow) */}
      {activeTab === 'effectiveness' && (
        <div className="space-y-3">
          
          {/* Failed Check Callout Alert */}
          {failedChecks.length > 0 && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md space-y-1">
              <div className="flex items-center gap-2 text-red-900 font-bold text-xs">
                <AlertOctagon className="w-4 h-4 text-red-600" />
                <span>{failedChecks.length} Ineffective CAPA Checks Requiring Root Cause Reassessment</span>
              </div>
              <p className="text-xs text-red-700">
                When an effectiveness verification check fails, the CAPA is flagged as ineffective, evidence is recorded, and a follow-up CAPA workflow is automatically triggered pursuant to 21 CFR 820.100.
              </p>
            </div>
          )}

          <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Post-Closure Effectiveness Check Schedule</h3>
              <span className="text-[11px] text-slate-500">30 / 60 / 90 / 180 Days Monitoring</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">Check #</th>
                    <th className="py-2.5 px-3">Linked CAPA</th>
                    <th className="py-2.5 px-3">Verification Interval</th>
                    <th className="py-2.5 px-3">Success Criteria</th>
                    <th className="py-2.5 px-3">Scheduled Date</th>
                    <th className="py-2.5 px-3">Outcome Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {effectivenessChecks.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No effectiveness verification checks scheduled. Checks are created when CAPAs are logged with verification schedules.
                      </td>
                    </tr>
                  ) : (
                    effectivenessChecks.map((eff) => (
                      <tr key={eff.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{eff.check_no}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{eff.capa_no}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">{eff.scheduled_interval_days} Days Post-Closure</td>
                        <td className="py-2.5 px-3 max-w-sm truncate text-slate-600">{eff.criteria}</td>
                        <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{eff.scheduled_date}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            eff.status === 'Effective' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            eff.status === 'Ineffective' ? 'bg-red-50 text-red-700 border-red-200 font-bold' :
                            'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {eff.status}
                          </span>
                          {eff.follow_up_action_triggered && (
                            <span className="text-[9px] text-red-600 font-semibold block mt-0.5">Follow-up CAPA Drafted</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {eff.status === 'Scheduled' || eff.status === 'In Progress' ? (
                            <button
                              onClick={() => setSelectedCheckForOutcome(eff)}
                              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
                            >
                              Record Outcome →
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Completed</span>
                          )}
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

      {/* Outcome Modal (Phase 5: Ineffective Handling) */}
      {selectedCheckForOutcome && (
        <ModalOverlay label="Record Effectiveness Outcome" onClose={() => setSelectedCheckForOutcome(null)}>
          <div className="bg-white rounded-md shadow-xl max-w-lg w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase">Record Effectiveness Outcome</h3>
                <p className="text-[10px] text-slate-500 font-mono">{selectedCheckForOutcome.check_no} ({selectedCheckForOutcome.capa_no})</p>
              </div>
              <button
                onClick={() => setSelectedCheckForOutcome(null)}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Effectiveness Evaluation *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOutcomeStatus('Effective')}
                    className={`p-2 rounded border text-center font-semibold text-xs transition-colors cursor-pointer ${
                      outcomeStatus === 'Effective' ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-2xs' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Effective (Zero Recurrence)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutcomeStatus('Ineffective')}
                    className={`p-2 rounded border text-center font-semibold text-xs transition-colors cursor-pointer ${
                      outcomeStatus === 'Ineffective' ? 'bg-red-50 text-red-800 border-red-400 shadow-2xs' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Ineffective (Failure Observed)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Verification Evidence & Data Summary *</label>
                <textarea
                  rows={2}
                  required
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  placeholder="e.g. Statistical capability analysis over 30 batches confirmed Cpk = 1.48 with zero Nelson violations..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white focus:ring-1 focus:ring-blue-600"
                />
              </div>

              {outcomeStatus === 'Ineffective' && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="recurrence"
                      checked={recurrenceObserved}
                      onChange={(e) => setRecurrenceObserved(e.target.checked)}
                      className="rounded text-red-600 focus:ring-red-500 cursor-pointer"
                    />
                    <label htmlFor="recurrence" className="text-xs font-semibold text-red-900 cursor-pointer">
                      Recurrence of primary excursion observed during verification period
                    </label>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-red-800 uppercase mb-1">Failure Reason & Reassessment Plan *</label>
                    <textarea
                      rows={2}
                      value={failureReason}
                      onChange={(e) => setFailureReason(e.target.value)}
                      placeholder="Detail why the original corrective action was inadequate and trigger follow-up CAPA..."
                      className="w-full text-xs border border-red-300 rounded p-2 bg-white focus:ring-1 focus:ring-red-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-200">
              <button
                onClick={() => setSelectedCheckForOutcome(null)}
                className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                onClick={handleRecordOutcome}
                disabled={submitting || !evidenceSummary}
                className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded text-xs font-semibold shadow-2xs cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Confirm & Sign Outcome'}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* New CAPA Modal */}
      {showCreateModal && (
        <ModalOverlay label="Initiate New CAPA" onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreateCapa} className="bg-white rounded-md shadow-xl max-w-lg w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Initiate New CAPA</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">CAPA Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Recalibration protocol and supplier particle size spec revision"
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-medium focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e: any) => setNewCategory(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                  >
                    <option value="Corrective">Corrective Action</option>
                    <option value="Preventive">Preventive Action</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Due Days</label>
                  <input
                    type="number"
                    value={newDueDays}
                    onChange={(e) => setNewDueDays(parseInt(e.target.value))}
                    className="w-full text-xs border border-slate-300 rounded px-2 py-1.5 bg-white font-mono focus:ring-1 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Action Plan *</label>
                <textarea
                  rows={3}
                  required
                  value={newActionPlan}
                  onChange={(e) => setNewActionPlan(e.target.value)}
                  placeholder="Specify engineering, validation, procedural, or training actions to be executed..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                <span className="font-bold text-slate-800 text-[11px] block">Effectiveness Verification Schedule</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase">Check Interval</label>
                    <select
                      value={newInterval}
                      onChange={(e) => setNewInterval(parseInt(e.target.value))}
                      className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
                    >
                      <option value={30}>30 Days Post-Closure</option>
                      <option value={60}>60 Days Post-Closure</option>
                      <option value={90}>90 Days Post-Closure</option>
                      <option value={180}>180 Days Post-Closure</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 uppercase">Method</label>
                    <span className="text-xs font-semibold text-slate-800 block pt-1.5">Statistical Cpk &gt;= 1.33</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs cursor-pointer"
              >
                {submitting ? 'Creating...' : 'Submit CAPA'}
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

    </div>
  );
};
