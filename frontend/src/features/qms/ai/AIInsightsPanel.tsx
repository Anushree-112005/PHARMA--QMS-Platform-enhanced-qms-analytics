import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  FileText,
  Clock,
  Shield,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Cpu,
  History,
  Info,
  CheckSquare,
  HelpCircle,
  X
} from 'lucide-react';
import { api } from '../../../lib/api';

export interface AIAnalysisResponse {
  analysis_id: string;
  module: string;
  analysis_type: string;
  status: 'COMPLETED' | 'PARTIALLY_VALIDATED' | 'INSUFFICIENT_EVIDENCE' | 'UNAVAILABLE' | 'FAILED';
  validation_status: 'PASSED' | 'PARTIALLY_VALIDATED' | 'REJECTED';
  summary: string;
  observations: Array<{
    finding: string;
    evidence_ids: string[];
    explanation: string;
    citation_status?: string;
  }>;
  risk_signals: Array<{
    signal: string;
    evidence_ids: string[];
    confidence: string;
    citation_status?: string;
  }>;
  missing_information: string[];
  recommended_reviews: string[];
  verified_evidence_ids: string[];
  limitations: string[];
  model_name: string;
  prompt_version: string;
  execution_duration_ms?: number;
  generated_at: string;
}

interface AIInsightsPanelProps {
  moduleName: 'deviation' | 'investigation' | 'capa' | 'change_control';
  moduleTitle: string;
  filters: Record<string, any>;
  onSelectRecordId?: (recordId: string) => void;
  className?: string;
}

export const AIInsightsPanel: React.FC<AIInsightsPanelProps> = ({
  moduleName,
  moduleTitle,
  filters,
  onSelectRecordId,
  className = ''
}) => {
  const [analysis, setAnalysis] = useState<AIAnalysisResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [historyRuns, setHistoryRuns] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [aiHealth, setAiHealth] = useState<{ available: boolean; model: string; status: string } | null>(null);

  // Check Ollama health on mount
  useEffect(() => {
    let mounted = true;
    const checkHealth = async () => {
      try {
        const res = await api.getAIStatus();
        if (mounted) {
          setAiHealth({
            available: res.ollama_available && res.model_available,
            model: res.configured_model,
            status: res.status
          });
        }
      } catch {
        if (mounted) {
          setAiHealth({ available: false, model: 'qwen2.5:1.5b', status: 'offline' });
        }
      }
    };
    checkHealth();
    return () => {
      mounted = false;
    };
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      let res: AIAnalysisResponse;
      if (moduleName === 'deviation') {
        res = await api.analyzeDeviationsAI(filters);
      } else if (moduleName === 'investigation') {
        res = await api.analyzeInvestigationsAI(filters);
      } else if (moduleName === 'capa') {
        res = await api.analyzeCAPAsAI(filters);
      } else if (moduleName === 'change_control') {
        res = await api.analyzeChangeControlsAI(filters);
      } else {
        throw new Error(`Unsupported module: ${moduleName}`);
      }
      setAnalysis(res);
      setIsExpanded(true);
    } catch (err: any) {
      console.error(`AI analysis failed for ${moduleName}:`, err);
      setError(err?.message || 'Failed to complete AI analysis. Check local Ollama server status.');
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await api.getAIAnalysisHistory(moduleName);
      setHistoryRuns(data || []);
    } catch (err) {
      console.error('Failed to load AI history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const openHistory = () => {
    setShowHistory(true);
    fetchHistory();
  };

  return (
    <div className={`bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden text-slate-800 ${className}`}>
      {/* 1. Header Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-blue-50/70 via-indigo-50/30 to-white border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-blue-100 border border-blue-200 text-blue-700">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold tracking-wider uppercase text-slate-800 font-mono">
                {moduleTitle} AI Analytical Insights
              </h3>
              {aiHealth && (
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${
                    aiHealth.available
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {aiHealth.available ? `Local Engine: ${aiHealth.model}` : 'Ollama Offline'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Evidence-grounded pattern detection, risk identification, and completeness review
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={openHistory}
            className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="View Audit Trail History"
          >
            <History className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
              loading
                ? 'bg-blue-300 text-white cursor-not-allowed border border-blue-300'
                : 'bg-blue-600 hover:bg-blue-700 text-white border border-blue-600'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Analyzing Records...' : analysis ? 'Re-Analyze Scope' : 'Generate AI Insights'}
          </button>

          {analysis && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* 2. Loading State */}
      {loading && (
        <div className="p-6 flex flex-col items-center justify-center space-y-3 bg-slate-50/50">
          <div className="relative">
            <Cpu className="w-8 h-8 text-blue-600 animate-pulse" />
            <div className="absolute inset-0 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></div>
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-800 font-mono">
              Analyzing verified quality records via Qwen 2.5 1.5B...
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Calculating cross-record correlations, verifying citations, and synthesizing findings.
            </p>
          </div>
        </div>
      )}

      {/* 3. Error Banner */}
      {error && !loading && (
        <div className="p-3.5 bg-rose-50 border-b border-rose-200 flex items-start gap-2.5">
          <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-xs font-bold text-rose-900">AI Analysis Unavailable</h4>
            <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
          </div>
          <button
            onClick={handleGenerate}
            className="text-[11px] font-semibold text-rose-700 bg-white hover:bg-rose-100 px-2.5 py-1 rounded border border-rose-300 shadow-2xs"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. Empty State before user triggers analysis */}
      {!analysis && !loading && !error && (
        <div className="p-5 text-center bg-slate-50/30">
          <p className="text-xs text-slate-500">
            Click <strong className="text-slate-700 font-semibold">Generate AI Insights</strong> to evaluate current dashboard records for recurring trends, risk signals, and evidence sufficiency.
          </p>
        </div>
      )}

      {/* 5. Analysis Output View */}
      {analysis && !loading && isExpanded && (
        <div className="p-4 space-y-4 text-xs bg-white">
          {/* Executive Summary */}
          <div className="p-3.5 rounded-lg bg-blue-50/60 border border-blue-100 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 font-mono flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-blue-600" /> Executive Analytical Summary
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded border font-medium ${
                    analysis.validation_status === 'PASSED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  Validation: {analysis.validation_status}
                </span>
                {analysis.execution_duration_ms && (
                  <span className="text-[9px] font-mono text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {analysis.execution_duration_ms}ms
                  </span>
                )}
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed font-sans text-[12px]">{analysis.summary}</p>
          </div>

          {/* Observations and Risk Signals Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Key Observations */}
            <div className="space-y-2 p-3 rounded-lg bg-slate-50/70 border border-slate-200/80">
              <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                Key Observations ({analysis.observations?.length || 0})
              </h4>
              {(!analysis.observations || analysis.observations.length === 0) ? (
                <p className="text-[11px] text-slate-400 italic">No recurring patterns detected in this scope.</p>
              ) : (
                <div className="space-y-2">
                  {analysis.observations.map((obs, idx) => (
                    <div key={idx} className="p-2.5 rounded-md bg-white border border-slate-200 shadow-2xs">
                      <div className="font-semibold text-slate-800">{obs.finding}</div>
                      <p className="text-[11px] text-slate-600 mt-1">{obs.explanation}</p>
                      {obs.evidence_ids && obs.evidence_ids.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-medium">Cited Records:</span>
                          {obs.evidence_ids.map((id, idIdx) => (
                            <button
                              key={idIdx}
                              onClick={() => onSelectRecordId && onSelectRecordId(id)}
                              className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-mono text-[10px] cursor-pointer transition-colors font-medium"
                              title="Click to view record detail"
                            >
                              {id}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Risk Signals */}
            <div className="space-y-2 p-3 rounded-lg bg-slate-50/70 border border-slate-200/80">
              <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Identified Risk Signals ({analysis.risk_signals?.length || 0})
              </h4>
              {(!analysis.risk_signals || analysis.risk_signals.length === 0) ? (
                <p className="text-[11px] text-slate-400 italic">No acute risk signals flagged in this scope.</p>
              ) : (
                <div className="space-y-2">
                  {analysis.risk_signals.map((rs, idx) => (
                    <div key={idx} className="p-2.5 rounded-md bg-white border border-slate-200 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{rs.signal}</span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                            rs.confidence === 'HIGH'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {rs.confidence} CONFIDENCE
                        </span>
                      </div>
                      {rs.evidence_ids && rs.evidence_ids.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-medium">Supporting Evidence:</span>
                          {rs.evidence_ids.map((id, idIdx) => (
                            <button
                              key={idIdx}
                              onClick={() => onSelectRecordId && onSelectRecordId(id)}
                              className="px-1.5 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-mono text-[10px] cursor-pointer transition-colors font-medium"
                            >
                              {id}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Missing Information & Recommended QA Reviews */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Missing Documentation */}
            <div className="p-3 rounded-lg bg-slate-50/70 border border-slate-200/80">
              <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2">
                <Info className="w-3.5 h-3.5 text-blue-600" />
                Documentation Gaps & Missing Information
              </h4>
              {(!analysis.missing_information || analysis.missing_information.length === 0) ? (
                <p className="text-[11px] text-slate-400 italic">Documentation appears complete for analyzed records.</p>
              ) : (
                <ul className="space-y-1 list-disc list-inside text-slate-600 text-[11px]">
                  {analysis.missing_information.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">{item}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Recommended QA Reviews */}
            <div className="p-3 rounded-lg bg-slate-50/70 border border-slate-200/80">
              <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2">
                <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                Advisory QA Review Recommendations
              </h4>
              {(!analysis.recommended_reviews || analysis.recommended_reviews.length === 0) ? (
                <p className="text-[11px] text-slate-400 italic">No additional procedural reviews advised.</p>
              ) : (
                <ul className="space-y-1 list-disc list-inside text-slate-600 text-[11px]">
                  {analysis.recommended_reviews.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Limitations and Compliance Disclaimer */}
          <div className="pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              <span>Advisory intelligence only. Final disposition and regulatory decisions require qualified human QA signoff.</span>
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              Run: {analysis.analysis_id} | Model: {analysis.model_name} | Prompt: {analysis.prompt_version}
            </div>
          </div>
        </div>
      )}

      {/* 6. Audit History Drawer Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden text-slate-800">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 text-slate-800">
                <History className="w-4 h-4 text-blue-600" />
                AI Analysis Audit Trail History ({moduleTitle})
              </h3>
              <button
                onClick={() => setShowHistory(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-2">
              {loadingHistory ? (
                <p className="text-center text-slate-400 py-4 text-xs">Loading audit runs...</p>
              ) : historyRuns.length === 0 ? (
                <p className="text-center text-slate-400 py-4 text-xs italic">No historical AI analyses recorded for this module yet.</p>
              ) : (
                historyRuns.map((r, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs shadow-2xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-blue-700">{r.analysis_id}</span>
                      <span className="text-[10px] text-slate-500">{r.timestamp ? new Date(r.timestamp).toLocaleString() : 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span>User: <strong className="text-slate-700">{r.performed_by}</strong> ({r.user_role})</span>
                      <span>Status: <strong className="text-emerald-700 font-semibold">{r.after_state?.status || 'COMPLETED'}</strong></span>
                      <span>Verified Citations: <strong className="text-blue-700 font-semibold">{r.after_state?.verified_evidence_count || 0}</strong></span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowHistory(false)}
                className="px-3 py-1.5 text-xs bg-white hover:bg-slate-100 text-slate-700 rounded-md font-medium border border-slate-200 shadow-2xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

