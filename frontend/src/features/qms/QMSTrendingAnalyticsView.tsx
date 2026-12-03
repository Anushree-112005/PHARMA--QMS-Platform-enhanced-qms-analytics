import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  BarChart3,
  Calendar,
  Filter,
  RefreshCw,
  Activity,
  Layers,
  ArrowRight,
  ExternalLink,
  Shield,
  Clock,
  CheckCircle,
  FileText,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  GitBranch,
  FileSpreadsheet,
  GraduationCap,
  FlaskConical,
  Award,
  Truck,
  MessageSquareWarning,
  AlertCircle,
  Wrench,
  Gauge,
  Box,
  TestTube,
  BookOpen,
  Users,
  Wind,
  FileCheck,
  ShieldAlert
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
import { RecordDetailModal } from './RecordDetailModal';

export const QMSTrendingAnalyticsView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedQuarter, setSelectedQuarter] = useState<string>('ALL');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('ALL');
  const [selectedSite, setSelectedSite] = useState<string>('ALL');

  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  // Tabs: Multi-Year Trends, Section 9 Cross-Module KPIs, and Section 7.4 Reports
  const [activeTab, setActiveTab] = useState<'trends' | 'cross_kpis' | 'section74_modules'>('trends');
  const [crossKPIs, setCrossKPIs] = useState<any[]>([]);
  const [modulesReports, setModulesReports] = useState<any | null>(null);
  const [kpiLoading, setKpiLoading] = useState<boolean>(false);

  const fetchCrossKPIs = async () => {
    setKpiLoading(true);
    try {
      const res = await api.getCrossModuleKPIs();
      setCrossKPIs(res.kpis || []);
    } catch (err) {
      console.error('Error loading cross-kpis:', err);
    } finally {
      setKpiLoading(false);
    }
  };

  const fetchModulesReports = async () => {
    try {
      const res = await api.getModulesSummaryReports();
      setModulesReports(res.modules || {});
    } catch (err) {
      console.error('Error loading modules summary reports:', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'cross_kpis') {
      fetchCrossKPIs();
    } else if (activeTab === 'section74_modules') {
      fetchModulesReports();
    }
  }, [activeTab]);

  const loadData = () => {
    setLoading(true);
    const filterParams: Record<string, any> = {};
    if (selectedYear !== 'ALL') filterParams.year = parseInt(selectedYear);
    if (selectedQuarter !== 'ALL') filterParams.quarter = selectedQuarter;
    if (selectedDepartment !== 'ALL') filterParams.department = selectedDepartment;
    if (selectedSite !== 'ALL') filterParams.site = selectedSite;

    Promise.all([
      api.getExecutiveMetrics(filterParams),
      api.getQualityEvents({ ...filterParams, page_size: 20 })
    ])
      .then(([metricsRes, evRes]) => {
        setMetrics(metricsRes);
        setEvents(evRes.items || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading trending analytics:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, [selectedYear, selectedQuarter, selectedDepartment, selectedSite]);

  const trends = metrics?.quarterly_trends || [];

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">QMS Trending & Analytics</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              Multi-Year Intelligence (2023–2026)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Statistical trending, seasonal excursion patterns, on-time closure rates, and Pareto root cause distributions
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 text-xs">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white font-medium focus:ring-1 focus:ring-blue-600"
          >
            <option value="ALL">All Years (2023–2026)</option>
            <option value="2026">2026 YTD</option>
            <option value="2025">2025</option>
            <option value="2024">2024</option>
            <option value="2023">2023</option>
          </select>

          <select
            value={selectedQuarter}
            onChange={(e) => setSelectedQuarter(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white font-medium focus:ring-1 focus:ring-blue-600"
          >
            <option value="ALL">All Quarters</option>
            <option value="Q1">Q1</option>
            <option value="Q2">Q2</option>
            <option value="Q3">Q3</option>
            <option value="Q4">Q4</option>
          </select>

          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white font-medium focus:ring-1 focus:ring-blue-600"
          >
            <option value="ALL">All Departments</option>
            <option value="Production">Production</option>
            <option value="Quality Control">Quality Control</option>
            <option value="Packaging">Packaging</option>
            <option value="Engineering">Engineering</option>
          </select>
        </div>
      </div>

      {/* 2. Primary Multi-Year Trending Chart */}
      <div className="bg-white p-4 rounded-md border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Quarterly Excursion & Resolution Velocity</h3>
            <p className="text-[11px] text-slate-500">Volume of events initiated vs successfully closed on-time across 16 consecutive quarters</p>
          </div>
          <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono">
            2023 Q1 – 2026 Q4
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                </linearGradient>
                <linearGradient id="colorClosed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="period" tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '0.375rem',
                  fontSize: '11px'
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Area type="monotone" dataKey="created" name="Events Initiated" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill="url(#colorCreated)" />
              <Area type="monotone" dataKey="closed" name="Events Closed On-Time" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorClosed)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Secondary Trending Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Overdue Aging Spike Chart */}
        <div className="bg-white p-4 rounded-md border border-slate-200 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">SLA Overdue Rate Trend</h3>
            <span className="text-[10px] text-red-600 font-semibold bg-red-50 px-2 py-0.5 rounded border border-red-200 font-mono">
              Escalation Risk
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <Tooltip />
                <Line type="monotone" dataKey="overdue" name="Overdue Excursions" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* RCA 6M Pareto */}
        <div className="bg-white p-4 rounded-md border border-slate-200 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Ishikawa 6M Pareto Ranking</h3>
            <span className="text-[10px] text-slate-400">Primary failure modes</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics?.rca_breakdown ? Object.entries(metrics.rca_breakdown).map(([name, count]) => ({ name, count })) : []}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="count" name="Frequency" fill="#2563eb" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* 4. Underlying Records Inspection Table (Clickable) */}
      <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Historical Records in Active Filter Window</h3>
          <span className="text-[11px] text-slate-500 font-mono">Grounded Database Records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3.5">Event #</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Reported Date</th>
                <th className="py-2.5 px-3">Target Due</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {events.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => setSelectedEventId(e.id)}
                  className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{e.event_no}</td>
                  <td className="py-2.5 px-3">{e.event_type}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{e.title}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      e.severity === 'Critical' ? 'bg-red-50 text-red-700 border-red-200' :
                      e.severity === 'Major' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {e.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">{e.department}</td>
                  <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{e.reported_date}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{e.target_due_date}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      e.status === 'Closed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {e.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedEventId && (
        <RecordDetailModal
          eventId={selectedEventId}
          onClose={() => setSelectedEventId(null)}
          onTransitionStatus={loadData}
        />
      )}

    </div>
  );
};
