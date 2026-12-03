import React from 'react';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Layers,
  ArrowRight
} from 'lucide-react';

interface DataQualityCoverageCardProps {
  totalDocs: number;
  successfulDocs: number;
  failedDocs: number;
  validationReqDocs: number;
  incompleteDocs: number;
  latestImport: string;
  categories: { category: string; count: number }[];
  onNavigateToHistory?: () => void;
}

export const DataQualityCoverageCard: React.FC<DataQualityCoverageCardProps> = ({
  totalDocs,
  successfulDocs,
  failedDocs,
  validationReqDocs,
  incompleteDocs,
  latestImport,
  categories = [],
  onNavigateToHistory
}) => {
  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            Data Quality, Ingestion Health & Source Coverage
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time audit of source document reliability, validation queues, and parsed extraction accuracy
          </p>
        </div>

        {onNavigateToHistory && (
          <button
            onClick={onNavigateToHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-700 text-xs font-semibold border border-slate-200 transition cursor-pointer"
          >
            <span>Processing History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 text-center">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Total Uploads</span>
          <span className="text-xl font-bold text-slate-900 font-mono">{totalDocs}</span>
        </div>

        <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-center">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block mb-1 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Processed
          </span>
          <span className="text-xl font-bold text-emerald-700 font-mono">{successfulDocs}</span>
        </div>

        <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100 text-center">
          <span className="text-[10px] uppercase font-bold text-amber-700 block mb-1 flex items-center justify-center gap-1">
            <Clock className="w-3 h-3" /> In Validation
          </span>
          <span className="text-xl font-bold text-amber-700 font-mono">{validationReqDocs}</span>
        </div>

        <div className="p-3 bg-rose-50/50 rounded-xl border border-rose-100 text-center">
          <span className="text-[10px] uppercase font-bold text-rose-700 block mb-1 flex items-center justify-center gap-1">
            <XCircle className="w-3 h-3" /> Ingestion Failed
          </span>
          <span className="text-xl font-bold text-rose-700 font-mono">{failedDocs}</span>
        </div>

        <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100 text-center">
          <span className="text-[10px] uppercase font-bold text-amber-700 block mb-1 flex items-center justify-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Incomplete Warnings
          </span>
          <span className="text-xl font-bold text-amber-700 font-mono">{incompleteDocs}</span>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 text-center">
          <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Latest Ingest</span>
          <span className="text-xs font-bold text-slate-800 font-mono block truncate" title={latestImport}>
            {latestImport !== 'Unavailable' && latestImport !== 'None'
              ? new Date(latestImport).toLocaleDateString()
              : 'Unavailable'}
          </span>
        </div>
      </div>

      {/* Category Distribution Pills */}
      {categories.length > 0 && (
        <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-semibold flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Ingested Document Categories:
          </span>
          {categories.map((c, idx) => (
            <span
              key={idx}
              className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5"
            >
              <span>{c.category}</span>
              <span className="px-1.5 py-0.2 rounded bg-white text-blue-700 border border-slate-200 font-mono text-[10px] font-bold">
                {c.count}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
