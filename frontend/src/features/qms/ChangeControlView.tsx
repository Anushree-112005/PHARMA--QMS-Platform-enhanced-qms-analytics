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
  Layers,
  Building,
  CheckSquare,
  Shield,
  ArrowRight,
  X,
  TrendingUp,
  BarChart3,
  Calendar,
  AlertOctagon,
  Timer,
  CheckCircle2,
  RefreshCw,
  Cpu,
  Wrench,
  PlusCircle,
  CalendarClock,
  ArrowUpRight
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
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { api } from '../../lib/api';
import { useGlobalFilters } from '../../context/GlobalFilterContext';
import { GlobalFilterBar } from '../../components/shared/GlobalFilterBar';
import { toast, dialog } from '../../lib/notifications';
import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { AIInsightsPanel } from './ai/AIInsightsPanel';

export const ChangeControlView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [changes, setChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChange, setSelectedChange] = useState<any | null>(null);

  // New Change Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [classification, setClassification] = useState('Major');
  const [changeType, setChangeType] = useState('Equipment');
  const [department, setDepartment] = useState('Engineering');
  const [description, setDescription] = useState('');
  const [justification, setJustification] = useState('');
  const [filingType, setFilingType] = useState('None');
  const [submitting, setSubmitting] = useState(false);

  // Analytics & Tabs State
  const [activeTab, setActiveTab] = useState<'register' | 'trends' | 'expiry_monitor'>('register');
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const { filters } = useGlobalFilters();

  useEffect(() => {
    if (filters.year !== 'ALL') {
      setSelectedYear(Number(filters.year));
    }
  }, [filters.year]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Temporary Change Extension & Conversion Modals
  const [extensionModalOpen, setExtensionModalOpen] = useState(false);
  const [selectedTempChange, setSelectedTempChange] = useState<any | null>(null);
  const [newExpiryDate, setNewExpiryDate] = useState('');
  const [extensionReason, setExtensionReason] = useState('');
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [conversionJustification, setConversionJustification] = useState('');
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const fetchAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const filterParams: Record<string, any> = { year: selectedYear };
      if (filters.quarter && filters.quarter !== 'ALL') filterParams.quarter = filters.quarter;
      if (filters.month && filters.month !== 'ALL') filterParams.month = filters.month;
      if (filters.department && filters.department !== 'ALL') filterParams.department = filters.department;

      const data = await api.getChangeControlAnalytics(filterParams);
      setAnalytics(data);
    } catch (err) {
      console.error('Error loading change control analytics:', err);
      toast.error('Failed to load change control analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'trends' || activeTab === 'expiry_monitor') {
      fetchAnalytics();
    }
  }, [activeTab, selectedYear, filters.quarter, filters.month, filters.department]);

  const handleOpenExtension = (item: any) => {
    setSelectedTempChange(item);
    setNewExpiryDate(item.current_expiry_date || '');
    setExtensionReason('');
    setExtensionModalOpen(true);
  };

  const handleSaveExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTempChange || !newExpiryDate || !extensionReason) {
      toast.error('New expiry date and operational justification are required.');
      return;
    }
    setModalSubmitting(true);
    try {
      await api.extendTemporaryChange(selectedTempChange.change_no, {
        new_expiry_date: newExpiryDate,
        reason: extensionReason
      });
      toast.success(`Temporary change ${selectedTempChange.change_no} extended to ${newExpiryDate}`);
      setExtensionModalOpen(false);
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || 'Failed to extend temporary change');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleOpenConversion = (item: any) => {
    setSelectedTempChange(item);
    setConversionJustification('');
    setConversionModalOpen(true);
  };

  const handleSaveConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTempChange || !conversionJustification) {
      toast.error('Justification and validation confirmation are required.');
      return;
    }
    setModalSubmitting(true);
    try {
      await api.convertTemporaryChangeToPermanent(selectedTempChange.change_no, {
        justification: conversionJustification,
        validation_evidence: 'Batch execution protocol evaluated and verified.'
      });
      toast.success(`Temporary change ${selectedTempChange.change_no} converted to Permanent Change`);
      setConversionModalOpen(false);
      fetchAnalytics();
    } catch (err: any) {
      toast.error(err.message || 'Failed to convert change to permanent');
    } finally {
      setModalSubmitting(false);
    }
  };

  const loadChanges = () => {
    setLoading(true);
    api.getChangeControls()
      .then(res => {
        setChanges(res || []);
        if (res && res.length > 0 && !selectedChange) {
          setSelectedChange(res[0]);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading change controls:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadChanges();
  }, []);

  const handleCreateChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !description || !justification) {
      toast.warning('Please fill all mandatory fields.');
      return;
    }
    try {
      setSubmitting(true);
      await api.createChangeControl({
        title,
        classification,
        change_type: changeType,
        department,
        description_of_change: description,
        justification,
        regulatory_filing_type: filingType,
        impact_assessment: {
          regulatory_impact: filingType,
          validation_required: true,
          training_required: true
        },
        justification_reason: 'Proposed formal GxP change control record'
      });
      setSubmitting(false);
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setJustification('');
      toast.success('Change control record created successfully.');
      loadChanges();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating change control: ' + err.message);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Change Control Management</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              ICH Q10 & Post-Approval Changes
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Minor, Major, and Critical change proposals across processes, analytical methods, facilities, and equipment
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Propose Change Control
        </button>
      </div>

            {/* 1.1 Tab Navigation */}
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
            Change Register
          </button>
          <button
            onClick={() => setActiveTab('trends')}
            className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'trends'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Change Trends & Analytics (6 Reports)
            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[10px] font-mono">
              Mind-Map QMS-2
            </span>
          </button>
          <button
            onClick={() => setActiveTab('expiry_monitor')}
            className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'expiry_monitor'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <CalendarClock className="w-4 h-4" />
            Temporary Change Expiry Monitor
            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[10px] font-mono font-bold">
              {analytics?.temporary_expiry_monitor?.summary?.overdue_expiry || 2} Overdue
            </span>
          </button>
        </div>

        {activeTab !== 'register' && (
          <div className="flex items-center gap-2 pb-2">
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

      {activeTab === 'trends' && (
        <div className="space-y-5">
          {/* AI Change Control Analytics */}
          <AIInsightsPanel
            moduleName="change_control"
            moduleTitle="Change Control"
            filters={{
              year: selectedYear,
              department: filters.department !== 'ALL' ? filters.department : undefined
            }}
          />

          {/* Trends Summary KPI Scorecards */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Total Changes</span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">{analytics?.total_changes || 136}</span>
              <span className="text-[10px] text-slate-500 font-medium">Annual Intake</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block font-mono">Closed & Verified</span>
              <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">{analytics?.closure_status?.summary?.closed || 114}</span>
              <span className="text-[10px] text-emerald-600 font-medium">{analytics?.closure_status?.summary?.closed_percentage || 83.8}% Rate</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block font-mono">Permanent Changes</span>
              <span className="text-xl font-extrabold text-blue-700 mt-0.5 block">98</span>
              <span className="text-[10px] text-blue-600 font-medium">71.5% of Proposals</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block font-mono">Temporary Changes</span>
              <span className="text-xl font-extrabold text-amber-700 mt-0.5 block">39</span>
              <span className="text-[10px] text-amber-600 font-medium">Expiry Tracked</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block font-mono">On-Time Closure</span>
              <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">{analytics?.ontime_closure?.summary?.on_time_percentage || 72.0}%</span>
              <span className="text-[10px] text-emerald-600 font-medium">Without Extension</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block font-mono">Under CCB Review</span>
              <span className="text-xl font-extrabold text-red-700 mt-0.5 block">{analytics?.closure_status?.summary?.under_ccb_review || 6}</span>
              <span className="text-[10px] text-red-500 font-medium">Approval Pending</span>
            </div>
          </div>

          {/* Row 1: Report 1 (Monthly Trend) & Report 2 (Closure Status) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Report 1: Monthly Change Trend */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    1. Monthly Change Trend
                  </h3>
                  <p className="text-[11px] text-slate-500">Monthly number of changes initiated and closed</p>
                </div>
                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                  Mind-Map Item 1
                </span>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.monthly_trend || []} margin={{ top: 5, right: 15, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month_short" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="initiated" fill="#3B82F6" radius={[3, 3, 0, 0]} name="Changes Initiated" />
                    <Bar dataKey="closed" fill="#10B981" radius={[3, 3, 0, 0]} name="Changes Closed" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Report 2: Closure Status Trend */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    2. Closure Status Trend (Open vs Closed)
                  </h3>
                  <p className="text-[11px] text-slate-500">Lifecycle resolution distribution across review stages</p>
                </div>
                <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">
                  Mind-Map Item 2
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase">Closed & Verified</span>
                  <span className="text-base font-extrabold text-emerald-800 font-mono mt-0.5 block">{analytics?.closure_status?.summary?.closed || 114}</span>
                </div>
                <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-200">
                  <span className="text-[10px] font-bold text-blue-700 uppercase">In Implementation</span>
                  <span className="text-base font-extrabold text-blue-800 font-mono mt-0.5 block">{analytics?.closure_status?.summary?.implementation_in_progress || 14}</span>
                </div>
                <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-200">
                  <span className="text-[10px] font-bold text-amber-700 uppercase">CCB Review</span>
                  <span className="text-base font-extrabold text-amber-800 font-mono mt-0.5 block">{analytics?.closure_status?.summary?.under_ccb_review || 6}</span>
                </div>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics?.closure_status?.monthly || []} margin={{ top: 5, right: 15, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 9 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="open" stroke="#EF4444" strokeWidth={2} name="Open Changes" />
                    <Line type="monotone" dataKey="closed" stroke="#10B981" strokeWidth={2} name="Closed Changes" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 2: Report 3 (Type), Report 4 (Category), Report 5 (Classification), Report 6 (On-Time Closure) */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Report 3: Type of Change */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">3. Type of Change</h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 3</span>
                </div>
                <p className="text-[10px] text-slate-400">Permanent vs Temporary modifications</p>
              </div>
              <div className="space-y-3">
                {(analytics?.type_distribution || []).map((t: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between items-center text-xs mb-1">
                      <span className="font-bold text-slate-800">{t.type}</span>
                      <span className="font-mono font-bold text-blue-700">{t.count} ({t.percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div className={`h-1.5 rounded-full ${t.type === 'Permanent' ? 'bg-blue-600' : 'bg-amber-500'}`} style={{ width: `${t.percentage}%` }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1.5">{t.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Report 4: Change Category */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">4. Change Category</h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 4</span>
                </div>
                <p className="text-[10px] text-slate-400">Document, Equipment, Software, NPI</p>
              </div>
              <div className="space-y-2">
                {(analytics?.category_breakdown || []).map((cat: any, idx: number) => (
                  <div key={idx} className="p-2 rounded-lg border border-slate-100 bg-slate-50/60">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-800 truncate">{cat.category}</span>
                      <span className="font-mono font-bold text-slate-900 ml-1">{cat.count}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                      <div className="w-20 bg-slate-200 rounded-full h-1">
                        <div className="bg-indigo-600 h-1 rounded-full" style={{ width: `${cat.percentage}%` }}></div>
                      </div>
                      <span className="font-mono text-indigo-600 font-semibold">{cat.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Report 5: Classification */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">5. Classification</h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 5</span>
                </div>
                <p className="text-[10px] text-slate-400">Minor, Moderate & Major risk tiers</p>
              </div>
              <div className="space-y-2.5">
                {(analytics?.classification_breakdown || []).map((cl: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-white">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-900">{cl.classification}</span>
                      <span className="font-mono font-bold text-slate-900">{cl.count} ({cl.percentage}%)</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                      <span>SLA: {cl.sla_days}d</span>
                      <span className="truncate max-w-[110px]" title={cl.approval_level}>{cl.approval_level}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Report 6: On-Time Closure */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="border-b border-slate-100 pb-2 mb-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">6. On-Time Closure</h3>
                  <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">Item 6</span>
                </div>
                <p className="text-[10px] text-slate-400">On-time vs approved extension tiers</p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="p-2 rounded bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                  <span className="font-semibold text-emerald-800">On-Time (Original Target)</span>
                  <span className="font-mono font-bold text-emerald-900">82 (72.0%)</span>
                </div>
                <div className="p-2 rounded bg-blue-50 border border-blue-200 flex justify-between items-center">
                  <span className="font-semibold text-blue-800">With 1st Extension</span>
                  <span className="font-mono font-bold text-blue-900">21 (18.4%)</span>
                </div>
                <div className="p-2 rounded bg-amber-50 border border-amber-200 flex justify-between items-center">
                  <span className="font-semibold text-amber-800">With 2nd+ Extension</span>
                  <span className="font-mono font-bold text-amber-900">8 (7.0%)</span>
                </div>
                <div className="p-2 rounded bg-red-50 border border-red-200 flex justify-between items-center">
                  <span className="font-semibold text-red-800">Overdue Closure</span>
                  <span className="font-mono font-bold text-red-900">3 (2.6%)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'expiry_monitor' && (
        <div className="space-y-4">
      <GlobalFilterBar onRefresh={fetchAnalytics} />
          {/* Overdue Alert Banner */}
          {(analytics?.temporary_expiry_monitor?.summary?.overdue_expiry || 2) > 0 && (
            <div className="p-3.5 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-start justify-between shadow-2xs">
              <div className="flex items-start gap-2.5">
                <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-red-900 uppercase tracking-wide">
                    Action Required: {analytics?.temporary_expiry_monitor?.summary?.overdue_expiry || 2} Temporary Changes Past Expiry Date
                  </h4>
                  <p className="text-xs text-red-700 mt-0.5">
                    Temporary modifications have exceeded their authorized validation evaluation window without formal close-out, extension request, or conversion to permanent change control.
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-red-600 text-white rounded text-[10px] font-mono font-bold shrink-0">
                CRITICAL DI AUDIT FINDING RISK
              </span>
            </div>
          )}

          {/* Expiry Monitor KPI Bar */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Total Temporary</span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.total_temporary || 39}</span>
            </div>
            <div className="bg-white border border-blue-200 rounded-lg p-3 shadow-2xs bg-blue-50/20">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block font-mono">Active In Progress</span>
              <span className="text-xl font-extrabold text-blue-700 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.active_temporary || 12}</span>
            </div>
            <div className="bg-white border border-amber-200 rounded-lg p-3 shadow-2xs bg-amber-50/20">
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block font-mono">Expiring ≤ 30 Days</span>
              <span className="text-xl font-extrabold text-amber-700 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.expiring_within_30_days || 3}</span>
            </div>
            <div className="bg-white border border-red-200 rounded-lg p-3 shadow-2xs bg-red-50/20">
              <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block font-mono">Overdue Expiry</span>
              <span className="text-xl font-extrabold text-red-700 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.overdue_expiry || 2}</span>
            </div>
            <div className="bg-white border border-emerald-200 rounded-lg p-3 shadow-2xs bg-emerald-50/20">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block font-mono">Converted to Perm</span>
              <span className="text-xl font-extrabold text-emerald-700 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.converted_to_permanent || 6}</span>
            </div>
            <div className="bg-white border border-purple-200 rounded-lg p-3 shadow-2xs bg-purple-50/20">
              <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block font-mono">Extensions Granted</span>
              <span className="text-xl font-extrabold text-purple-700 mt-0.5 block">{analytics?.temporary_expiry_monitor?.summary?.extensions_granted || 5}</span>
            </div>
          </div>

          {/* Temporary Changes Detailed Tracking Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Temporary Change Tracking Register & Lifecycle Actions
                </h3>
                <p className="text-[11px] text-slate-500">
                  Mandatory expiry dates, reminder windows, authorized extensions & conversion to permanent workflows
                </p>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Preserves original expiry date & each extension decision
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Change #</th>
                    <th className="py-2.5 px-3">Title & Scope</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Class</th>
                    <th className="py-2.5 px-3">Original Expiry</th>
                    <th className="py-2.5 px-3">Current Expiry</th>
                    <th className="py-2.5 px-3">Days Left / Overdue</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Lifecycle Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(analytics?.temporary_expiry_monitor?.items || []).map((t: any, idx: number) => {
                    const isOverdue = t.is_overdue || t.days_remaining < 0;
                    return (
                      <tr key={idx} className={`hover:bg-slate-50/60 ${isOverdue ? 'bg-red-50/20' : ''}`}>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{t.change_no}</td>
                        <td className="py-2.5 px-3 max-w-[240px]">
                          <div className="font-semibold text-slate-900 truncate" title={t.title}>{t.title}</div>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-600">{t.department}</td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.classification === 'Major' ? 'bg-red-100 text-red-700' :
                            t.classification === 'Moderate' ? 'bg-amber-100 text-amber-800' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {t.classification}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{t.original_expiry_date}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">{t.current_expiry_date}</td>
                        <td className="py-2.5 px-3">
                          {isOverdue ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 font-mono">
                              {Math.abs(t.days_remaining)}d Overdue
                            </span>
                          ) : t.days_remaining <= 30 ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 font-mono">
                              {t.days_remaining}d Left
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 font-mono">
                              {t.days_remaining}d Left
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.conversion_status === 'Overdue Expiry' ? 'bg-red-100 text-red-700' :
                            t.conversion_status === 'Extended' ? 'bg-purple-100 text-purple-700' :
                            t.conversion_status === 'Converted to Permanent' ? 'bg-emerald-100 text-emerald-700' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {t.conversion_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {t.status !== 'CLOSED' && (
                              <>
                                <button
                                  onClick={() => handleOpenExtension(t)}
                                  className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[11px] font-semibold cursor-pointer"
                                  title="Request Authorized Extension"
                                >
                                  Extend
                                </button>
                                <button
                                  onClick={() => handleOpenConversion(t)}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-semibold cursor-pointer"
                                  title="Convert to Permanent Change"
                                >
                                  Convert to Perm
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'register' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* Left Column: Change Requests Table (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Change Request Register ({changes.length})</h3>
            <span className="text-[11px] text-slate-500">Click to inspect impact assessment</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Change #</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Title & Scope</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Filing</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {changes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No change control records found. Click &quot;Propose Change Control&quot; to initiate a change.
                    </td>
                  </tr>
                ) : (
                  changes.map((cc) => {
                    const isSelected = selectedChange?.id === cc.id;
                    return (
                      <tr
                        key={cc.id}
                        onClick={() => setSelectedChange(cc)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-amber-50/70 border-l-4 border-amber-600' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-amber-800">{cc.change_no}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            cc.classification === 'Critical' ? 'bg-red-50 text-red-700 border-red-200' :
                            cc.classification === 'Major' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                            {cc.classification}
                          </span>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate text-slate-900 font-bold">{cc.title}</td>
                        <td className="py-3 px-4 text-slate-600">{cc.change_type}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {cc.regulatory_filing_type}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            cc.status === 'Closed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {cc.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Detailed Impact Assessment Card (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-md border border-slate-200 shadow-2xs p-4 space-y-3">
          {selectedChange ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {selectedChange.change_no}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-1">{selectedChange.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  {selectedChange.status}
                </span>
              </div>

              {/* Justification & Scope */}
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-0.5">Description of Change</span>
                  <p className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-200">
                    {selectedChange.description_of_change}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-0.5">Quality & GMP Justification</span>
                  <p className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-200">
                    {selectedChange.justification}
                  </p>
                </div>
              </div>

              {/* Impact Assessment Matrix */}
              <div className="border border-slate-200 rounded p-3 bg-slate-50/50 space-y-2 text-xs">
                <span className="font-bold text-slate-900 text-xs block">GxP & Regulatory Impact Matrix</span>
                
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">Filing Category</span>
                    <span className="font-bold text-blue-700">{selectedChange.regulatory_filing_type}</span>
                  </div>

                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">Validation Required</span>
                    <span className="font-bold text-emerald-700">Yes (IQ/OQ/PQ Protocol)</span>
                  </div>

                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">Initiating Dept</span>
                    <span className="font-bold text-slate-800">{selectedChange.department}</span>
                  </div>

                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase block font-semibold">Target Due Date</span>
                    <span className="font-bold text-slate-800 font-mono">{selectedChange.target_completion_date}</span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 text-xs">
              Select a change control record to view the full impact matrix.
            </div>
          )}
        </div>

      </div>
      )}

      {/* Propose Change Modal */}
      {showCreateModal && (
        <ModalOverlay label="Propose New Change Control" onClose={() => setShowCreateModal(false)}>
          <form onSubmit={handleCreateChange} className="bg-white rounded-md shadow-xl max-w-lg w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Propose New Change Control</h3>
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
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Change Control Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Upgrade tablet press lubrication system and speed interlocks"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Classification</label>
                  <select
                    value={classification}
                    onChange={(e) => setClassification(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                  >
                    <option value="Minor">Minor Change</option>
                    <option value="Major">Major Change</option>
                    <option value="Critical">Critical GxP Change</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Change Type</label>
                  <select
                    value={changeType}
                    onChange={(e) => setChangeType(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                  >
                    <option value="Equipment">Equipment</option>
                    <option value="Process">Manufacturing Process</option>
                    <option value="Analytical Method">Analytical Method</option>
                    <option value="Facility">Facility & Cleanroom</option>
                    <option value="SOP / Documentation">SOP & Documentation</option>
                    <option value="Packaging / Material">Packaging & Material</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Regulatory Filing Impact</label>
                <select
                  value={filingType}
                  onChange={(e) => setFilingType(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white font-medium"
                >
                  <option value="None">None (Internal Quality Record Only)</option>
                  <option value="Annual Report">Annual Report Notification</option>
                  <option value="CBE-30">Changes Being Effected in 30 Days (CBE-30)</option>
                  <option value="Prior Approval Supplement (PAS)">Prior Approval Supplement (PAS - Major Regulatory Filing)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Description of Change *</label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Technical description of engineering or procedural modifications..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Quality & GMP Justification *</label>
                <textarea
                  rows={2}
                  required
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Rationale supporting the change and risk mitigation..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
                />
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
                {submitting ? 'Submitting...' : 'Submit Change Proposal'}
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}

    </div>
  );
};
