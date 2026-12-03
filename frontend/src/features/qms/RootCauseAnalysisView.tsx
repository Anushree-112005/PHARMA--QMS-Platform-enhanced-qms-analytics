import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Layers,
  Search,
  Filter,
  Plus,
  HelpCircle,
  CheckCircle,
  FileText,
  Activity,
  ArrowRight,
  Shield,
  Clock,
  Sparkles,
  X
} from 'lucide-react';
import { api } from '../../lib/api';
import CustomDropdown from '../../components/shared/CustomDropdown';

export const RootCauseAnalysisView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [rcas, setRcas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRca, setSelectedRca] = useState<any | null>(null);
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const loadRCAs = () => {
    setLoading(true);
    const params: Record<string, any> = {};
    if (methodFilter !== 'ALL') params.methodology = methodFilter;
    if (categoryFilter !== 'ALL') params.category = categoryFilter;

    api.getRCAs(params)
      .then(res => {
        setRcas(res || []);
        if (res && res.length > 0 && !selectedRca) {
          setSelectedRca(res[0]);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading RCAs:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadRCAs();
  }, [methodFilter, categoryFilter]);

  const selectRecord = (r: any) => {
    setSelectedRca(r);
  };

  const fiveWhys = selectedRca?.five_whys_data || {};
  const fishbone = selectedRca?.fishbone_data || {};

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Root Cause Analysis (RCA)</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              5-Whys & 6M Ishikawa Methodology
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured investigation methodologies to identify fundamental causal mechanisms and prevent excursion recurrence
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 text-xs">
          <CustomDropdown
            value={methodFilter}
            onChange={(val) => setMethodFilter(val)}
            options={[
              { value: 'ALL', label: 'All Methodologies' },
              { value: '5-Whys', label: '5-Whys' },
              { value: 'Fishbone (6M)', label: 'Fishbone (6M)' },
            ]}
            size="sm"
            className="min-w-[150px]"
          />

          <CustomDropdown
            value={categoryFilter}
            onChange={(val) => setCategoryFilter(val)}
            options={[
              { value: 'ALL', label: 'All 6M Categories' },
              { value: 'Machine / Equipment', label: 'Machine / Equipment' },
              { value: 'Material', label: 'Material' },
              { value: 'Method / Procedure', label: 'Method / Procedure' },
              { value: 'Man / Personnel', label: 'Man / Personnel' },
              { value: 'Measurement', label: 'Measurement' },
              { value: 'Milieu / Environment', label: 'Milieu / Environment' },
            ]}
            size="sm"
            className="min-w-[170px]"
          />
        </div>
      </div>

      {/* 2. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* Left Column: RCA Records List (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden flex flex-col h-[650px]">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">RCA Dossiers ({rcas.length})</span>
            <span className="text-[10px] text-slate-500 font-mono">Select to visualize</span>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {rcas.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No RCA dossiers logged yet. Initiate an investigation to begin 5-Whys or Ishikawa analysis.
              </div>
            ) : (
              rcas.map((r) => {
                const isSelected = selectedRca?.id === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => selectRecord(r)}
                    className={`p-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/80 border-l-4 border-blue-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-blue-700">{r.rca_no}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {r.methodology}
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-slate-900 line-clamp-1">{r.title}</h4>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold text-blue-900 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 text-[10px]">
                        {r.primary_category}
                      </span>
                      <span className="text-[10px] font-mono">{r.lead_analyst}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Visual Methodology Explorer (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-md border border-slate-200 shadow-2xs p-4 flex flex-col space-y-4">
          
          {selectedRca ? (
            <>
              {/* Record Summary Card */}
              <div className="border border-slate-200 bg-slate-50 rounded-md p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {selectedRca.rca_no}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900">{selectedRca.title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {selectedRca.status}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-1">Confirmed Root Cause Statement</span>
                  <p className="text-xs font-semibold text-slate-900 bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
                    {selectedRca.root_cause_statement}
                  </p>
                </div>
              </div>

              {/* 5-Whys Visual Waterfall */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-blue-600" /> 5-Whys Causal Drill-Down Chain
                  </h4>
                  <span className="text-[10px] text-slate-500">Sequential root cause progression</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  {Object.entries(fiveWhys).map(([key, val], idx) => (
                    <div
                      key={key}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded flex items-start gap-2.5 hover:border-blue-300 transition-colors"
                    >
                      <span className="w-5 h-5 rounded bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase block">Why #{idx + 1}</span>
                        <p className="text-slate-800 font-medium text-xs mt-0.5">{String(val)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fishbone / Ishikawa 6M Diagram Grid */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" /> Ishikawa 6M Category Mapping
                  </h4>
                  <span className="text-[10px] text-slate-500">Fishbone causal factors</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {['man', 'machine', 'material', 'method', 'measurement', 'milieu'].map((catKey) => {
                    const factors = fishbone[catKey] || [];
                    const isPrimary = selectedRca.primary_category.toLowerCase().includes(catKey);
                    return (
                      <div
                        key={catKey}
                        className={`p-2.5 rounded border ${
                          isPrimary ? 'bg-blue-50 border-blue-300 shadow-2xs' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-slate-900 uppercase text-[10px]">{catKey}</span>
                          {isPrimary && (
                            <span className="px-1.5 py-0.2 rounded text-[8px] font-bold bg-blue-600 text-white font-mono">
                              PRIMARY
                            </span>
                          )}
                        </div>
                        <ul className="space-y-0.5 text-[11px] text-slate-600">
                          {factors.map((f: string, fIdx: number) => (
                            <li key={fIdx} className="line-clamp-2 list-disc list-inside">
                              {f}
                            </li>
                          ))}
                          {factors.length === 0 && (
                            <li className="text-slate-400 italic text-[10px]">No anomalies noted</li>
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contributing Factors */}
              {selectedRca.contributing_factors && selectedRca.contributing_factors.length > 0 && (
                <div className="p-2.5 bg-amber-50/50 border border-amber-200 rounded space-y-1 text-xs">
                  <span className="font-semibold text-amber-900 text-[11px] block">Contributing Systemic Factors</span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-700 text-[11px]">
                    {selectedRca.contributing_factors.map((cf: string, cfIdx: number) => (
                      <li key={cfIdx}>{cf}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 text-xs">
              Select an RCA record from the list to view the interactive 5-Whys and Fishbone model.
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
