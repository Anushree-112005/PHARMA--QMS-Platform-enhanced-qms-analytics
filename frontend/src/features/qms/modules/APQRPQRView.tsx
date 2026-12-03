import React, { useState, useEffect } from 'react';
import {
  FilePieChart, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, Shield, Calendar, BarChart2
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const APQRPQRView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [compiling, setCompiling] = useState<boolean>(false);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const data = await api.getAPQRReports();
      setReports(data || []);
    } catch (err: any) {
      toast.error('Failed to load APQR reports: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleCompile = async () => {
    setCompiling(true);
    try {
      await api.compileAPQR({ product_name: 'Paracetamol Tablet 500 mg', year: 2026 });
      toast.success('APQR for 2026 compiled across batches, deviations, OOS, and complaints');
      fetchReports();
    } catch (err: any) {
      toast.error('Failed to compile APQR: ' + (err.message || 'Error'));
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <FilePieChart className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Annual Product Quality Review (APQR / PQR)</h1>
            <p className="text-xs text-slate-500 font-medium">Annual Cross-Functional Review of Batches, Deviations, OOS, Changes, Complaints, and Process Capability (Cpk)</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchReports}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleCompile}
            disabled={compiling}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
          >
            <BarChart2 className="w-4 h-4" />
            <span>{compiling ? 'Compiling Metrics...' : 'Compile Annual APQR'}</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            Loading APQR reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium text-xs">
            No APQR reports compiled yet.
          </div>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                    {r.apqr_no}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{r.product_name} &bull; Year {r.reporting_year}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {r.status}
                </span>
              </div>

              {/* High-level metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Batches Made</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 font-mono">{r.batches_reviewed_count}</p>
                </div>
                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100">
                  <span className="text-emerald-700 text-[10px] uppercase font-bold">Released</span>
                  <p className="text-base font-bold text-emerald-800 mt-0.5 font-mono">{r.batches_released_count}</p>
                </div>
                <div className="p-3 bg-red-50/60 rounded-xl border border-red-100">
                  <span className="text-red-700 text-[10px] uppercase font-bold">Rejected</span>
                  <p className="text-base font-bold text-red-800 mt-0.5 font-mono">{r.batches_rejected_count}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Deviations</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 font-mono">{r.deviations_count}</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">OOS Events</span>
                  <p className="text-base font-bold text-slate-900 mt-0.5 font-mono">{r.oos_count}</p>
                </div>
                <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100">
                  <span className="text-blue-700 text-[10px] uppercase font-bold">Assay Cpk</span>
                  <p className="text-base font-bold text-blue-800 mt-0.5 font-mono">{r.cpk_assay}</p>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl text-xs space-y-2">
                <div>
                  <strong className="text-slate-800 font-semibold">Trend Evaluation: </strong>
                  <span className="text-slate-600">{r.trend_evaluation}</span>
                </div>
                <div>
                  <strong className="text-slate-800 font-semibold">Regulatory Conclusion: </strong>
                  <span className="text-slate-600">{r.conclusion}</span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-400">
                <span>Signoff: {r.approved_by || 'QA Director'}</span>
                <span>Approval Date: {r.approved_date || 'N/A'}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

