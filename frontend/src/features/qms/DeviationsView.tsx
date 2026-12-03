import React, { useState, useEffect } from 'react';
import {
  Shield,
  Search,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle,
  FileText,
  Activity,
  GitBranch,
  ArrowRight,
  Filter,
  Eye,
  RefreshCw,
  Building,
  TrendingUp,
  BarChart3,
  Calendar,
  Layers,
  CheckCircle2,
  AlertOctagon,
  Tag,
  Timer,
  PieChart as PieIcon,
  HelpCircle,
  CheckSquare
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
  Area,
  ReferenceLine
} from 'recharts';
import { api } from '../../lib/api';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { GlobalFilterBar } from '../../components/shared/GlobalFilterBar';
// CreateEventModal removed per client read-only realignment
import { RecordDetailModal } from './RecordDetailModal';
import { AIInsightsPanel } from './ai/AIInsightsPanel';

interface DeviationsViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const DeviationsView: React.FC<DeviationsViewProps> = ({ onNavigateTab }) => {
  const [deviations, setDeviations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'register' | 'analytics'>('register');
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const { filters, getFilterQueryParams } = useGlobalFilters();

  useEffect(() => {
    if (filters.year !== 'ALL') {
      setSelectedYear(Number(filters.year));
    }
    if (filters.department !== 'ALL') {
      setAnalyticsDept(filters.department);
    }
  }, [filters.year, filters.department]);
  const [analyticsDept, setAnalyticsDept] = useState<string>('ALL');
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);

  const fetchAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const data = await api.getDeviationAnalytics({ year: selectedYear, department: analyticsDept });
      setAnalytics(data);
    } catch (err) {
      console.error('Error fetching deviation analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'analytics') {
      fetchAnalytics();
    }
  }, [activeTab, selectedYear, analyticsDept]);

  // Modals
  // showCreateModal disabled
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const fetchDeviations = async () => {
    try {
      setLoading(true);
      const res = await api.getQualityEvents({ event_type: 'Deviation', page_size: 100 });
      setDeviations(res.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      console.error('Error loading deviations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeviations();
  }, []);

  // Filtered deviations
  const filteredDeviations = deviations.filter((d) => {
    if (severityFilter !== 'ALL' && d.severity !== severityFilter) return false;
    if (statusFilter !== 'ALL') {
      if (statusFilter === 'Open' && d.status === 'Closed') return false;
      if (statusFilter === 'Closed' && d.status !== 'Closed') return false;
      if (statusFilter !== 'Open' && statusFilter !== 'Closed' && d.status !== statusFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNo = (d.event_no || '').toLowerCase().includes(q);
      const matchTitle = (d.title || '').toLowerCase().includes(q);
      const matchBatch = (d.batch_no || '').toLowerCase().includes(q);
      const matchProd = (d.product_name || '').toLowerCase().includes(q);
      const matchDept = (d.department || '').toLowerCase().includes(q);
      if (!matchNo && !matchTitle && !matchBatch && !matchProd && !matchDept) return false;
    }
    return true;
  });

  // KPI Metrics
  const totalCount = deviations.length;
  const criticalCount = deviations.filter((d) => d.severity === 'Critical').length;
  const majorCount = deviations.filter((d) => d.severity === 'Major').length;
  const openCount = deviations.filter((d) => d.status !== 'Closed').length;
  const closedCount = deviations.filter((d) => d.status === 'Closed').length;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-600" />
              Deviations Management
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              21 CFR 211.192 & CDSCO Schedule M
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational Excursions, Manufacturing & Packaging Deviations, Immediate Containment & Disposition Traceability
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchDeviations}
            disabled={loading}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            title="Refresh Deviations"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <div className="px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold shadow-2xs flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-500"></span>
            <span>TrackWise / PDF Ingested</span>
          </div>
        </div>
      </div>

      {/* 2. KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
            Total Deviations
          </span>
          <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">
            {totalCount}
          </span>
        </div>
        <div className="bg-white border border-red-200/80 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-red-50/20">
          <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block font-mono">
            Critical Severity
          </span>
          <span className="text-xl font-extrabold text-red-700 mt-0.5 block">
            {criticalCount}
          </span>
        </div>
        <div className="bg-white border border-amber-200/80 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-amber-50/20">
          <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block font-mono">
            Major Severity
          </span>
          <span className="text-xl font-extrabold text-amber-800 mt-0.5 block">
            {majorCount}
          </span>
        </div>
        <div className="bg-white border border-blue-200/80 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-blue-50/20">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block font-mono">
            Active / In Containment
          </span>
          <span className="text-xl font-extrabold text-blue-700 mt-0.5 block">
            {openCount}
          </span>
        </div>
        <div className="bg-white border border-emerald-200/80 rounded-lg p-3 shadow-2xs bg-gradient-to-br from-white to-emerald-50/20">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block font-mono">
            Closed & Disposed
          </span>
          <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">
            {closedCount}
          </span>
        </div>
      </div>

            {/* 2.1 Tab Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('register')}
            className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'register'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
            Deviations Register
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Deviation Trends & Analytics (7 Reports)
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[10px] font-mono">
              Mind-Map QMS-1
            </span>
          </button>
        </div>

        {activeTab === 'analytics' && (
          <div className="flex items-center gap-2 pb-2">
            <select
              value={analyticsDept}
              onChange={(e) => setAnalyticsDept(e.target.value)}
              className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium cursor-pointer"
            >
              <option value="ALL">All Departments</option>
              <option value="Production / Manufacturing">Production / Manufacturing</option>
              <option value="Quality Control (QC)">Quality Control (QC)</option>
              <option value="Engineering & Maintenance">Engineering & Maintenance</option>
              <option value="Warehouse & Stores">Warehouse & Stores</option>
              <option value="Packaging & Labeling">Packaging & Labeling</option>
              <option value="Microbiology Laboratory">Microbiology Laboratory</option>
              <option value="Quality Assurance (QA)">Quality Assurance (QA)</option>
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium cursor-pointer"
            >
              <option value={2026}>Year 2026</option>
              <option value={2025}>Year 2025</option>
            </select>
            <button
              onClick={fetchAnalytics}
              disabled={analyticsLoading}
              className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="Refresh Analytics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        )}
      </div>

      {activeTab === 'analytics' ? (
        <div className="space-y-5">
          {/* AI-Assisted Quality Event Analytics */}
          <AIInsightsPanel
            moduleName="deviation"
            moduleTitle="Deviation"
            filters={{
              year: selectedYear,
              department: analyticsDept !== 'ALL' ? analyticsDept : undefined
            }}
            onSelectRecordId={(recId) => setSelectedRecordId(recId)}
          />

          {/* Analytics Summary Scorecards */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Total Deviations</span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">{analytics?.total_deviations || 228}</span>
              <span className="text-[10px] text-slate-500 font-medium">Annualized 2026</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Monthly Average</span>
              <span className="text-xl font-extrabold text-blue-600 mt-0.5 block">{analytics?.average_per_month || 19.0}</span>
              <span className="text-[10px] text-slate-500 font-medium">Avg / Month Benchmark</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block font-mono">Critical/Major Share</span>
              <span className="text-xl font-extrabold text-amber-700 mt-0.5 block">{analytics?.kpis?.critical_major_share || 49.6}%</span>
              <span className="text-[10px] text-amber-600 font-medium">CAPA Mandatory</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block font-mono">On-Time Closure Rate</span>
              <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">{analytics?.kpis?.on_time_closure_rate || 71.7}%</span>
              <span className="text-[10px] text-emerald-600 font-medium">Without Extension</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block font-mono">Repeat Root Cause</span>
              <span className="text-xl font-extrabold text-purple-700 mt-0.5 block">{analytics?.kpis?.repeat_root_cause_rate || 22.8}%</span>
              <span className="text-[10px] text-purple-600 font-medium">Recurrent Cause Target &lt; 15%</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block font-mono">Active Open Backlog</span>
              <span className="text-xl font-extrabold text-red-700 mt-0.5 block">{analytics?.kpis?.total_open || 27}</span>
              <span className="text-[10px] text-red-500 font-medium">Under Investigation</span>
            </div>
          </div>

          {/* Row 1: Report 1 (Dept-wise) & Report 2 (Month-wise Trend) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Report 1: Department-wise Deviations */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <Building className="w-3.5 h-3.5 text-blue-600" />
                    1. Department-Wise Deviations
                  </h3>
                  <p className="text-[11px] text-slate-500">Breakdown: Nos., percentage (%) and graphical comparison</p>
                </div>
                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                  Mind-Map Item 1
                </span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.dept_wise_deviations || []} layout="vertical" margin={{ top: 5, right: 20, left: 60, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="department" type="category" tick={{ fontSize: 10 }} width={90} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3B82F6" radius={[0, 4, 4, 0]} name="Deviations Count" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full text-[11px] text-left text-slate-600">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] font-mono">
                    <tr>
                      <th className="py-1 px-2">Department</th>
                      <th className="py-1 px-2 text-right">Count</th>
                      <th className="py-1 px-2 text-right">% Share</th>
                      <th className="py-1 px-2 text-right">Open</th>
                      <th className="py-1 px-2 text-right">Closed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics?.dept_wise_deviations || []).map((d: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-1 px-2 font-medium text-slate-800">{d.department}</td>
                        <td className="py-1 px-2 text-right font-mono font-bold text-slate-900">{d.count}</td>
                        <td className="py-1 px-2 text-right font-mono text-blue-600 font-semibold">{d.percentage}%</td>
                        <td className="py-1 px-2 text-right font-mono text-amber-600">{d.open}</td>
                        <td className="py-1 px-2 text-right font-mono text-emerald-600">{d.closed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Report 2: Month-wise Deviations & Average */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    2. Month-Wise Deviations & Average
                  </h3>
                  <p className="text-[11px] text-slate-500">Nos., average per month (19.0) and graphical trend</p>
                </div>
                <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                  Mind-Map Item 2
                </span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.month_wise_deviations || []} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month_short" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="nos" stroke="#4F46E5" strokeWidth={2} dot={{ r: 3 }} name="Deviations Count" />
                    <Line type="monotone" dataKey="average_per_month" stroke="#EF4444" strokeDasharray="4 4" strokeWidth={1.5} dot={false} name="Avg / Month Target" />
                    <Line type="monotone" dataKey="closed" stroke="#10B981" strokeWidth={1.5} dot={{ r: 2 }} name="Closed Records" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2.5 p-2 bg-slate-50 rounded-lg flex items-center justify-between text-[11px]">
                <span className="text-slate-600">Peak Month: <strong className="text-slate-800 font-mono">Aug 2026 (26 Deviations)</strong></span>
                <span className="text-slate-600">Lowest Month: <strong className="text-slate-800 font-mono">Dec 2026 (12 Deviations)</strong></span>
                <span className="text-slate-600">Annual Average: <strong className="text-indigo-600 font-mono">19.0 / mo</strong></span>
              </div>
            </div>
          </div>

          {/* Row 2: Report 3 (Event Category), Report 4 (Classification), Report 5 (Root Cause) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Report 3: As per Category of Event */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-blue-600" />
                    3. Category of Event
                  </h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 3</span>
                </div>
                <p className="text-[10px] text-slate-400">Initial occurrence classification</p>
              </div>
              <div className="space-y-2.5">
                {(analytics?.event_category_trend || []).map((c: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between items-center text-xs mb-1">
                      <span className="font-semibold text-slate-800">{c.category}</span>
                      <span className="font-mono font-bold text-blue-700">{c.count} ({c.percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${c.percentage}%` }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">{c.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Report 4: Based on Deviation Classification */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    4. Classification
                  </h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 4</span>
                </div>
                <p className="text-[10px] text-slate-400">Minor, Major & Critical severity</p>
              </div>
              <div className="space-y-3">
                {(analytics?.classification_trend || []).map((cl: any, idx: number) => {
                  const colors: any = {
                    Critical: 'border-red-200 bg-red-50/40 text-red-700',
                    Major: 'border-amber-200 bg-amber-50/40 text-amber-800',
                    Minor: 'border-emerald-200 bg-emerald-50/40 text-emerald-800'
                  };
                  return (
                    <div key={idx} className={`p-3 rounded-lg border ${colors[cl.classification] || 'border-slate-200'}`}>
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold">{cl.classification} Deviation</span>
                        <span className="font-mono font-bold">{cl.count} ({cl.percentage}%)</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600 mt-1.5">
                        <span>SLA: {cl.sla_days} Days</span>
                        <span className="text-[10px] italic">{cl.description}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Report 5: As per Root Cause Category */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-purple-600" />
                    5. Root Cause Category
                  </h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 5</span>
                </div>
                <p className="text-[10px] text-slate-400">Confirmed via Investigation (vs initial event)</p>
              </div>
              <div className="space-y-2.5">
                {(analytics?.root_cause_trend || []).map((r: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between items-center text-xs mb-1">
                      <span className="font-semibold text-slate-800">{r.root_cause}</span>
                      <span className="font-mono font-bold text-purple-700">{r.count} ({r.percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-purple-600 h-1.5 rounded-full" style={{ width: `${r.percentage}%` }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">{r.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Report 6 (Closure Duration & Extensions) & Report 7 (Month-wise Status) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Report 6: Report Closure Duration */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <Timer className="w-3.5 h-3.5 text-emerald-600" />
                    6. Report Closure Duration & Extensions
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    On-time vs 1st, 2nd, 3rd extension (strictly preserves original due date)
                  </p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">
                  Mind-Map Item 6
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                {(analytics?.closure_duration_trend?.buckets || []).map((b: any, idx: number) => (
                  <div key={idx} className="p-2 rounded-lg border border-slate-200 bg-slate-50/60">
                    <span className="text-[10px] font-bold text-slate-500 block truncate">{b.bucket}</span>
                    <span className="text-base font-extrabold text-slate-900 font-mono mt-0.5 block">{b.count}</span>
                    <span className="text-[10px] font-semibold" style={{ color: b.color }}>{b.percentage}%</span>
                  </div>
                ))}
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.closure_duration_trend?.monthly_closure_trend || []} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 9 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="on_time" stackId="a" fill="#10B981" name="On-Time (Original SLA)" />
                    <Bar dataKey="ext_1" stackId="a" fill="#3B82F6" name="1st Extension" />
                    <Bar dataKey="ext_2" stackId="a" fill="#F59E0B" name="2nd Extension" />
                    <Bar dataKey="ext_3_plus" stackId="a" fill="#EF4444" name="3rd+ Extension" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Report 7: Month-wise Status (Open vs Closed) */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    7. Month-Wise Status Trend (Open vs Closed)
                  </h3>
                  <p className="text-[11px] text-slate-500">Monthly open backlog versus closed resolution volume</p>
                </div>
                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                  Mind-Map Item 7
                </span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.monthly_status_trend || []} margin={{ top: 5, right: 15, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="open" fill="#EF4444" radius={[3, 3, 0, 0]} name="Open / Active Backlog" />
                    <Bar dataKey="closed" fill="#10B981" radius={[3, 3, 0, 0]} name="Closed / Disposed" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2.5 flex items-center justify-between p-2 bg-slate-50 rounded-lg text-[11px]">
                <span className="text-slate-600">Net Resolution Ratio: <strong className="text-emerald-700 font-mono">1.18x (Closing &gt; Intake)</strong></span>
                <button
                  onClick={() => setActiveTab('register')}
                  className="text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 cursor-pointer"
                >
                  View Records in Register <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>

{/* 3. Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Deviation #, Title, Product, Batch, Department..."
              className="w-full text-xs pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-md bg-slate-50 focus:bg-white focus:ring-1 focus:ring-blue-600 font-medium"
            />
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="Major">Major</option>
            <option value="Minor">Minor</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Open">Active / Open</option>
            <option value="Closed">Closed</option>
            <option value="In Investigation">In Investigation</option>
            <option value="Under Review">Under Review</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 font-mono">
          {filteredDeviations.length} of {deviations.length} deviations
        </span>
      </div>

      {/* 4. Active & Historical Deviations Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Active & Historical Deviations Register
            </h3>
            <span className="text-[11px] text-slate-500 font-mono">
              Immediate Containment, Root Cause Alignment & CAPA Disposition
            </span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            {filteredDeviations.length} records displayed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3.5">Deviation #</th>
                <th className="py-2.5 px-3">Title / Excursion</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Product / Batch</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Reported</th>
                <th className="py-2.5 px-3">Target Due</th>
                <th className="py-2.5 px-3">Immediate Containment</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredDeviations.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    <div className="max-w-sm mx-auto space-y-2">
                      <Shield className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-medium text-slate-600">
                        No deviation records found matching your current filter.
                      </p>
                      <span className="text-xs text-slate-400">Ingest via PDF or TrackWise</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDeviations.map((d) => (
                  <tr key={d.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700 whitespace-nowrap">
                      {d.event_no}
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate text-slate-900 font-semibold">
                      {d.title}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          d.severity === 'Critical'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : d.severity === 'Major'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {d.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          d.status === 'Closed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : d.status === 'In Investigation'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 block">{d.product_name || 'N/A'}</span>
                      <span className="font-mono text-[10px] text-slate-400">{d.batch_no || 'N/A'}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {d.department || 'Production'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                      {d.reported_date || (d.created_at ? new Date(d.created_at).toLocaleDateString() : 'N/A')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                      <span className={d.is_overdue ? 'text-red-600 font-bold' : 'text-slate-600'}>
                        {d.target_due_date || '30 Days SLA'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate text-[11px] text-slate-600">
                      {d.immediate_containment || 'Standard segregation & batch quarantine'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedRecordId(d.id)}
                          className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-semibold cursor-pointer shadow-2xs flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3 text-slate-500" />
                          Details
                        </button>
                        {onNavigateTab && (
                          <button
                            onClick={() => onNavigateTab('qms-rca')}
                            className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded text-[11px] font-medium cursor-pointer"
                            title="Investigate with 6M Root Cause Analysis"
                          >
                            <GitBranch className="w-3 h-3 text-indigo-600 inline mr-0.5" />
                            RCA →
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

      </>
      )}


      {/* Record Detail Modal */}
      {selectedRecordId && (
        <RecordDetailModal
          eventId={selectedRecordId}
          onClose={() => setSelectedRecordId(null)}
          onTransitionStatus={() => {
            fetchDeviations();
          }}
        />
      )}
    </div>
  );
};

