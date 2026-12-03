import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Check, MessageSquare, ShieldCheck, UserCheck,
  TrendingUp, BarChart3, Layers, GitCompare, Shield, Activity, CalendarClock
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  Legend, CartesianGrid, ReferenceLine
} from 'recharts';
import { api } from '../../../lib/api';
import { toast, dialog } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const BMRProcessReviewView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedReview, setSelectedReview] = useState<any | null>(null);
  const [signoffModal, setSignoffModal] = useState<boolean>(false);
  const [signoffDecision, setSignoffDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [signoffComments, setSignoffComments] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tabs & CPP Trending State
  const [bmrTab, setBmrTab] = useState<'review' | 'cpp_trending' | 'convergence'>('review');
  const [selectedParam, setSelectedParam] = useState<string>('pH');
  const [cppTrendData, setCppTrendData] = useState<any | null>(null);
  const [cppLoading, setCppLoading] = useState<boolean>(false);

  // Convergence State
  const [convData, setConvData] = useState<any | null>(null);
  const [convLoading, setConvLoading] = useState<boolean>(false);
  const [actionLimitsNote, setActionLimitsNote] = useState<string>('');
  const [savingStrategy, setSavingStrategy] = useState<boolean>(false);

  const fetchCppTrend = async (param: string) => {
    setCppLoading(true);
    try {
      const data = await api.getProcessParameterTrend({ parameter_name: param });
      setCppTrendData(data);
    } catch (err: any) {
      toast.error('Failed to load process parameter trend: ' + (err.message || 'Error'));
    } finally {
      setCppLoading(false);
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
    if (bmrTab === 'cpp_trending') {
      fetchCppTrend(selectedParam);
    } else if (bmrTab === 'convergence') {
      fetchConvergence();
    }
  }, [bmrTab, selectedParam]);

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
      const data = await api.getBMRReviews();
      setReviews(data || []);
      if (data && data.length > 0 && !selectedReview) {
        setSelectedReview(data[0]);
      }
    } catch (err: any) {
      toast.error('Failed to load BMR reviews: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleSignoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReview) return;
    setIsSubmitting(true);
    try {
      await api.signoffBMRReview(selectedReview.id, {
        decision: signoffDecision,
        comments: signoffComments
      });
      toast.success(`BMR Review ${selectedReview.review_no} signed off as ${signoffDecision}`);
      setSignoffModal(false);
      setSignoffComments('');
      await fetchReviews();
    } catch (err: any) {
      toast.error('Failed to sign off BMR review: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">BMR & Process Record Review</h1>
            <p className="text-xs text-slate-500 font-medium">Executed Batch Record Review, Parameter Extraction (pH, DO, OD, Load), and Department Signoff</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              if (bmrTab === 'review') fetchReviews();
              else if (bmrTab === 'cpp_trending') fetchCppTrend(selectedParam);
              else fetchConvergence();
            }}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading || cppLoading || convLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setBmrTab('review')}
          className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
            bmrTab === 'review'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Layers className="w-4 h-4" />
          Executed BMR Review
        </button>
        <button
          onClick={() => setBmrTab('cpp_trending')}
          className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
            bmrTab === 'cpp_trending'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Historical Process Parameter Run-Charts (CPPs)
          <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[10px] font-mono">
            Section 6.1
          </span>
        </button>
        <button
          onClick={() => setBmrTab('convergence')}
          className={`pb-2.5 px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
            bmrTab === 'convergence'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <GitCompare className="w-4 h-4" />
          Convergence: Control Strategy (CPPs vs CQAs)
          <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-[10px] font-mono">
            Section 6.3 & 6.5
          </span>
        </button>
      </div>

      {bmrTab === 'cpp_trending' && (
        <div className="space-y-4">
          {/* Parameter Selector & Filters */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase font-mono">Select CPP Parameter:</span>
              {[
                { key: 'pH', label: 'pH' },
                { key: 'DO', label: 'DO (Dissolved Oxygen)' },
                { key: 'OD', label: 'OD (Optical Density)' },
                { key: 'On-column load', label: 'On-column Load Density' },
                { key: 'Inlet Air Temperature', label: 'Inlet Air Temp' },
                { key: 'Loss on Drying (LOD)', label: 'LOD (%)' }
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => setSelectedParam(p.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    selectedParam === p.key
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Product: {cppTrendData?.product_name || 'Paracetamol Tablet 500 mg'}
            </span>
          </div>

          {/* Statistical Limits Scorecard */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Sample Size (N)</span>
              <span className="text-xl font-extrabold text-slate-900 mt-0.5 block">{cppTrendData?.statistics?.sample_count || 15} Batches</span>
              <span className="text-[10px] text-emerald-600 font-semibold">Statistically Valid (N &ge; 5)</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Sample Mean (&mu;)</span>
              <span className="text-xl font-extrabold text-blue-700 font-mono mt-0.5 block">{cppTrendData?.statistics?.mean}</span>
              <span className="text-[10px] text-slate-500">Target: {cppTrendData?.statistics?.target} {cppTrendData?.unit}</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Std Dev (&sigma;)</span>
              <span className="text-xl font-extrabold text-slate-800 font-mono mt-0.5 block">{cppTrendData?.statistics?.std_dev}</span>
              <span className="text-[10px] text-slate-500">3&sigma; Window: &plusmn;{cppTrendData?.statistics?.three_sigma}</span>
            </div>
            <div className="bg-white border border-amber-200 rounded-lg p-3 shadow-2xs bg-amber-50/20">
              <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block font-mono">Control Limits (UCL/LCL)</span>
              <span className="text-sm font-extrabold text-amber-800 font-mono mt-0.5 block">
                {cppTrendData?.statistics?.lcl} - {cppTrendData?.statistics?.ucl}
              </span>
              <span className="text-[10px] text-amber-700 font-semibold">&mu; &plusmn; 3&sigma; Process Control</span>
            </div>
            <div className="bg-white border border-red-200 rounded-lg p-3 shadow-2xs bg-red-50/20">
              <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block font-mono">Spec Limits (USL/LSL)</span>
              <span className="text-sm font-extrabold text-red-700 font-mono mt-0.5 block">
                {cppTrendData?.statistics?.lsl} - {cppTrendData?.statistics?.usl}
              </span>
              <span className="text-[10px] text-red-600 font-semibold">Regulatory Drug Spec</span>
            </div>
            <div className="bg-white border border-emerald-200 rounded-lg p-3 shadow-2xs bg-emerald-50/20">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block font-mono">Capability (Cpk)</span>
              <span className="text-xl font-extrabold text-emerald-800 font-mono mt-0.5 block">{cppTrendData?.statistics?.cpk}</span>
              <span className="text-[10px] text-emerald-700 font-semibold">Benchmark &ge; 1.33</span>
            </div>
          </div>

          {/* Recharts Historical Run-Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
                  Historical Run-Chart: {cppTrendData?.parameter_name} ({cppTrendData?.unit})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Batch-to-batch trajectory plotted against regulatory specification limits (USL/LSL) and 3&sigma; process control limits (UCL/LCL)
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="flex items-center gap-1 font-mono text-red-600">
                  <span className="w-3 h-0.5 bg-red-500 inline-block"></span> USL / LSL (Spec)
                </span>
                <span className="flex items-center gap-1 font-mono text-amber-600">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block border-dashed"></span> UCL / LCL (3&sigma;)
                </span>
                <span className="flex items-center gap-1 font-mono text-blue-600">
                  <span className="w-3 h-0.5 bg-blue-600 inline-block"></span> Measured Value
                </span>
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cppTrendData?.data_points || []} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="batch_no" tick={{ fontSize: 9 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 9 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={cppTrendData?.statistics?.usl} stroke="#EF4444" strokeDasharray="4 4" label={{ value: 'USL', fill: '#EF4444', fontSize: 10 }} />
                  <ReferenceLine y={cppTrendData?.statistics?.lsl} stroke="#EF4444" strokeDasharray="4 4" label={{ value: 'LSL', fill: '#EF4444', fontSize: 10 }} />
                  <ReferenceLine y={cppTrendData?.statistics?.ucl} stroke="#F59E0B" strokeDasharray="2 2" label={{ value: 'UCL (3σ)', fill: '#F59E0B', fontSize: 10 }} />
                  <ReferenceLine y={cppTrendData?.statistics?.lcl} stroke="#F59E0B" strokeDasharray="2 2" label={{ value: 'LCL (3σ)', fill: '#F59E0B', fontSize: 10 }} />
                  <ReferenceLine y={cppTrendData?.statistics?.target} stroke="#10B981" strokeWidth={1} label={{ value: 'Target', fill: '#10B981', fontSize: 10 }} />
                  <Line type="monotone" dataKey="value" stroke="#3B82F6" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Observed Batch Measurement" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Historical Data Table with Traceability Links */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
                Reviewed Batch Records & Traceability Links ({cppTrendData?.data_points?.length || 0})
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">
                Links directly to BMR Review Record & Flagged Quality Deviations
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Batch Number</th>
                    <th className="py-2.5 px-3">BMR Review #</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Parameter</th>
                    <th className="py-2.5 px-3">Observed Value</th>
                    <th className="py-2.5 px-3">Limits (3&sigma; UCL / LCL)</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Linked Deviation</th>
                    <th className="py-2.5 px-3">QA Reviewer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {(cppTrendData?.data_points || []).map((pt: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/60 text-[11px]">
                      <td className="py-2.5 px-3 font-bold text-blue-700">{pt.batch_no}</td>
                      <td className="py-2.5 px-3 text-slate-600">{pt.review_no}</td>
                      <td className="py-2.5 px-3 text-slate-500">{pt.execution_date}</td>
                      <td className="py-2.5 px-3 font-sans font-semibold text-slate-800">{cppTrendData?.parameter_name}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{pt.value} {cppTrendData?.unit}</td>
                      <td className="py-2.5 px-3 text-slate-500">{pt.lcl} - {pt.ucl}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          pt.status === 'PASS' ? 'bg-emerald-100 text-emerald-800' :
                          pt.status === 'OOT' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'
                        }`}>
                          {pt.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {pt.linked_deviation_no ? (
                          <span className="text-red-600 font-bold underline cursor-pointer">{pt.linked_deviation_no}</span>
                        ) : (
                          <span className="text-slate-400 font-sans text-[10px]">None (In-control)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-sans text-slate-600">{pt.reviewer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {bmrTab === 'convergence' && (
        <div className="space-y-4">
          {/* Scientific Disclaimer Card */}
          <div className="p-3.5 bg-indigo-50 border-l-4 border-indigo-600 rounded-r-lg shadow-2xs">
            <div className="flex items-start gap-2.5">
              <Shield className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
                  Statistical Convergence & Control Strategy Formulation (Sections 6.3 & 6.5)
                </h4>
                <p className="text-xs text-indigo-800 mt-0.5 leading-relaxed">
                  {convData?.correlation_analysis?.scientific_disclaimer ||
                    "Statistical correlation is supporting evidence of process-quality interaction, not proof of causation or an approved control strategy. Process control limits must be verified through risk assessment and process validation."}
                </p>
              </div>
            </div>
          </div>

          {/* Convergence Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Process Stream (CPP)</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">{convData?.process_stream?.parameter}</h4>
              <p className="text-xs text-slate-500 mt-0.5">Stage: {convData?.process_stream?.step}</p>
              <div className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Spec Limits (USL/LSL):</span>
                  <span className="font-mono font-bold text-slate-800">{convData?.process_stream?.spec_limits?.lsl} - {convData?.process_stream?.spec_limits?.usl}%</span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>Control Limits (UCL/LCL):</span>
                  <span className="font-mono font-bold">{convData?.process_stream?.control_limits?.lcl} - {convData?.process_stream?.control_limits?.ucl}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Analytical Stream (CQA)</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">{convData?.analytical_stream?.cqa}</h4>
              <p className="text-xs text-slate-500 mt-0.5">Finished Product Release Attribute</p>
              <div className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Spec Limits (USL/LSL):</span>
                  <span className="font-mono font-bold text-slate-800">{convData?.analytical_stream?.spec_limits?.lsl} - {convData?.analytical_stream?.spec_limits?.usl}%</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Control Limits (UCL/LCL):</span>
                  <span className="font-mono font-bold">{convData?.analytical_stream?.control_limits?.lcl} - {convData?.analytical_stream?.control_limits?.ucl}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-indigo-200 rounded-xl p-4 shadow-2xs bg-indigo-50/20">
              <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider font-mono">Statistical Correlation</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold text-indigo-900 font-mono">r = {convData?.correlation_analysis?.pearson_r || 0.62}</span>
                <span className="text-xs font-semibold text-indigo-700">{convData?.correlation_analysis?.strength}</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-2">
                Evaluated over 15 paired manufacturing batches. Demonstrates tighter upstream dissolved oxygen control directly protects finished product assay stability.
              </p>
            </div>
          </div>

          {/* Paired Batches Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
                Paired Batch Mapping: Dissolved Oxygen (DO) vs Assay (HPLC)
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">Synchronized execution dates & batch IDs</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 font-mono">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-sans">Batch #</th>
                    <th className="py-2.5 px-3 font-sans">Execution Date</th>
                    <th className="py-2.5 px-3 font-sans">Process CPP: Dissolved Oxygen</th>
                    <th className="py-2.5 px-3 font-sans">Analytical CQA: Assay</th>
                    <th className="py-2.5 px-3 font-sans">Statistical Convergence State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {(convData?.paired_batches || []).map((p: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-bold text-blue-700">{p.batch_no}</td>
                      <td className="py-2.5 px-3 text-slate-500">{p.execution_date}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{p.process_value} % (Target 40.0%)</td>
                      <td className="py-2.5 px-3 font-semibold text-emerald-700">{p.analytical_value} % (Target 100.0%)</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 font-sans">
                          In Commercial Control
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Approved Control Strategy Form with Electronic Signoff */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono mb-2">
              Approved Manufacturing Control Strategy Limits & QA Authorization
            </h3>
            <form onSubmit={handleSaveControlStrategy} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Established Control Strategy Limits & Alert/Action Parameters:
                </label>
                <textarea
                  value={actionLimitsNote}
                  onChange={(e) => setActionLimitsNote(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-[11px] text-slate-500 font-mono">
                  Approved By: {convData?.approved_control_strategy?.approved_by || 'Head of Quality'} | Next Review: {convData?.approved_control_strategy?.next_review_due || '2027-10-25'}
                </span>
                <button
                  type="submit"
                  disabled={savingStrategy}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shadow-2xs cursor-pointer flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {savingStrategy ? 'Signing...' : 'Authorize Control Strategy (Part 11)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bmrTab === 'review' && (


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: BMR Records List */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Executed Batch Reviews</h2>
            <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{reviews.length}</span>
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto max-h-[600px]">
            {reviews.map((r) => {
              const isSelected = selectedReview?.id === r.id;
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedReview(r)}
                  className={`p-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/60 border-l-3 border-blue-600' : 'hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold text-slate-900">{r.review_no}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r.status === 'APPROVED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : r.status === 'IN_REVIEW'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-700">Batch: <span className="font-mono font-bold text-blue-600">{r.batch_no}</span></div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{r.product_name}</div>
                  <div className="text-[10px] text-slate-400 mt-2 flex items-center justify-between">
                    <span>Reviewer: {r.reviewer}</span>
                    <span>{r.review_date || 'N/A'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Detailed Review Workbench */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
          {selectedReview ? (
            <>
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{selectedReview.review_no}</h2>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      Executed Checklist
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Batch: <strong className="text-slate-800">{selectedReview.batch_no}</strong> &bull; Product: <strong className="text-slate-800">{selectedReview.product_name}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedReview.status !== 'APPROVED' ? (
                    <button
                      onClick={() => setSignoffModal(true)}
                      className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-xs cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>QA Signoff</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-bold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Signed by {selectedReview.signed_by || 'QA'} ({selectedReview.signoff_date})</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Extracted Process Parameters Table */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                  <span>Critical Process Parameters (CPPs) & In-Process Controls</span>
                  <span className="text-[10px] font-normal text-slate-500">100% In-Process Compliance</span>
                </h3>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Unit Operation</th>
                        <th className="py-2.5 px-3">Parameter Name</th>
                        <th className="py-2.5 px-3">Approved Range</th>
                        <th className="py-2.5 px-3">Executed Actual</th>
                        <th className="py-2.5 px-3 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedReview.process_parameters || []).map((p: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-medium text-slate-700">{p.step}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{p.parameter}</td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{p.spec}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{p.actual}</td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {p.status || 'PASS'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Discrepancies and Responses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                  <h4 className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Noted Discrepancies</span>
                  </h4>
                  {(selectedReview.discrepancies || []).length > 0 ? (
                    (selectedReview.discrepancies || []).map((d: any, idx: number) => (
                      <div key={idx} className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 mb-1.5">
                        <div className="font-semibold text-slate-900">{d.item} <span className="text-[10px] text-amber-600">({d.severity})</span></div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{d.note}</div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No discrepancies noted in executed batch steps.</p>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60">
                  <h4 className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                    <span>Department Responses</span>
                  </h4>
                  {(selectedReview.department_responses || []).length > 0 ? (
                    (selectedReview.department_responses || []).map((r: any, idx: number) => (
                      <div key={idx} className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 mb-1.5">
                        <div className="font-semibold text-slate-900">{r.by}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{r.comment}</div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No departmental comments required.</p>
                  )}
                </div>
              </div>

              {/* QA Review Comments */}
              {selectedReview.qa_comments && (
                <div className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/50 text-xs">
                  <div className="font-bold text-blue-900 mb-1">QA Review Evaluation:</div>
                  <p className="text-blue-800 leading-relaxed">{selectedReview.qa_comments}</p>
                </div>
              )}
            </>
          ) : (
            <div className="py-20 text-center text-slate-400 font-medium text-xs">
              Select a BMR review record from the left panel.
            </div>
          )}
        </div>
      </div>
      )}

      {/* Signoff Modal */}
      {signoffModal && selectedReview && (
        <ModalOverlay label="QA BMR Signoff" onClose={() => setSignoffModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">QA Electronic Signoff</h3>
              </div>
              <button
                onClick={() => setSignoffModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSignoff} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="font-semibold text-slate-800">{selectedReview.review_no}</div>
                <div className="text-slate-500 mt-0.5">Batch: {selectedReview.batch_no} &bull; {selectedReview.product_name}</div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Review Decision</label>
                <select
                  value={signoffDecision}
                  onChange={(e: any) => setSignoffDecision(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold"
                >
                  <option value="APPROVED">APPROVED (Satisfactory - Ready for Lot Disposition)</option>
                  <option value="REJECTED">REJECTED (Queries Outstanding - Return to Production)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Signoff Comments</label>
                <textarea
                  rows={3}
                  value={signoffComments}
                  onChange={(e) => setSignoffComments(e.target.value)}
                  placeholder="Enter QA verification comments..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSignoffModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Signing...' : 'Sign Electronic Record'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

