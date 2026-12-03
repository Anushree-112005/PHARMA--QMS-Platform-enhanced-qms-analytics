import React, { useState, useEffect } from 'react';
import {
  FlaskConical, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Check, FileCheck, ShieldAlert,
  TrendingUp, BarChart3, Layers, GitCompare, Shield, Activity, CalendarClock, ShieldCheck
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  Legend, CartesianGrid, ReferenceLine
} from 'recharts';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const AnalyticalRDSReviewView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');

  // Tabs & Statistical Control Limits State
  const [rdsTab, setRdsTab] = useState<'register' | 'control_limits' | 'convergence'>('register');
  const [selectedTest, setSelectedTest] = useState<string>('Assay (HPLC)');
  const [statData, setStatData] = useState<any | null>(null);
  const [statLoading, setStatLoading] = useState<boolean>(false);

  // Convergence State
  const [convData, setConvData] = useState<any | null>(null);
  const [convLoading, setConvLoading] = useState<boolean>(false);
  const [actionLimitsNote, setActionLimitsNote] = useState<string>('');
  const [savingStrategy, setSavingStrategy] = useState<boolean>(false);

  const fetchStatistics = async (param: string) => {
    setStatLoading(true);
    try {
      const data = await api.getAnalyticalStatistics({ test_parameter: param });
      setStatData(data);
    } catch (err: any) {
      toast.error('Failed to load analytical statistics: ' + (err.message || 'Error'));
    } finally {
      setStatLoading(false);
    }
  };

  const fetchConvergence = async () => {
    setConvLoading(true);
    try {
      const data = await api.getConvergenceControlStrategy();
      setConvData(data);
      if (data?.approved_control_strategy?.established_action_limits) {
        setActionLimitsNote(data.approved_control_strategy.established_action_limits);
      }
    } catch (err: any) {
      toast.error('Failed to load convergence strategy: ' + (err.message || 'Error'));
    } finally {
      setConvLoading(false);
    }
  };

  useEffect(() => {
    if (rdsTab === 'control_limits') {
      fetchStatistics(selectedTest);
    } else if (rdsTab === 'convergence') {
      fetchConvergence();
    }
  }, [rdsTab, selectedTest]);

  const handleSaveControlStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionLimitsNote) {
      toast.error('Established action limits and control notes are required.');
      return;
    }
    setSavingStrategy(true);
    try {
      await api.saveConvergenceStrategy({
        product_name: convData?.product_name || 'Paracetamol Tablet 500 mg',
        established_action_limits: actionLimitsNote
      });
      toast.success('Convergence control strategy signed and saved with 21 CFR Part 11 audit trail');
      fetchConvergence();
    } catch (err: any) {
      toast.error('Failed to save strategy: ' + (err.message || 'Error'));
    } finally {
      setSavingStrategy(false);
    }
  };

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const data = await api.getAnalyticalReviews();
      setReviews(data || []);
    } catch (err: any) {
      toast.error('Failed to load analytical reviews: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const filtered = reviews.filter(r => {
    const q = search.toLowerCase();
    return (
      r.review_no?.toLowerCase().includes(q) ||
      r.sample_id?.toLowerCase().includes(q) ||
      r.batch_no?.toLowerCase().includes(q) ||
      r.test_parameter?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-50 text-purple-600 rounded-xl border border-purple-100">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Analytical Record & RDS Review</h1>
            <p className="text-xs text-slate-500 font-medium">QC Raw Data Sheet (RDS) Verification, STP Compliance, and Statistical OOT Detection</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchReviews}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3 bg-slate-50/60 p-3 rounded-xl border border-slate-200">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search review #, sample ID, batch, parameter..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Reviewed Data Sheets: <span className="font-bold text-slate-800">{filtered.length}</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">Review No</th>
              <th className="py-3 px-4">Sample / Batch</th>
              <th className="py-3 px-4">Parameter & STP</th>
              <th className="py-3 px-4">System Suitability</th>
              <th className="py-3 px-4">OOT Flag</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                  Loading analytical review records...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                  No analytical records found matching query.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-blue-600">{r.review_no}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{r.sample_id}</div>
                    <div className="text-[11px] font-mono text-slate-500">Batch: {r.batch_no}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-800">{r.test_parameter}</div>
                    <div className="text-[11px] font-mono text-slate-500">{r.stp_number}</div>
                  </td>
                  <td className="py-3 px-4">
                    {r.system_suitability_pass ? (
                      <span className="flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Pass (%RSD &lt; 1%)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-700 font-semibold text-xs">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        Failed
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {r.oot_rule_triggered ? (
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-red-50 text-red-700 border border-red-200">
                        {r.oot_rule_triggered}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-xs">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      r.status === 'VERIFIED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : r.status === 'OOT_FLAGGED'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onNavigateTab?.('qms-investigations')}
                      className="px-2.5 py-1 text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg font-bold transition-all cursor-pointer"
                    >
                      View Investigation &rarr;
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

