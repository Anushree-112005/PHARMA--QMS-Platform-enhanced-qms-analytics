import React, { useState, useEffect } from 'react';
import {
  Layers,
  BookOpen,
  Search,
  Filter,
  Plus,
  Shield,
  Activity,
  CheckCircle,
  FileCheck,
  Building,
  Sparkles,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { api } from '../../lib/api';

const GUIDELINES = [
  { id: 'ALL', name: 'All Frameworks', desc: 'CDSCO Schedule M, IP Standards & ICH Lifecycle' },
  { id: 'Schedule M', name: 'CDSCO Schedule M', desc: 'Indian Good Manufacturing Practices (Revised 2024)' },
  { id: 'ICH Q8(R2)', name: 'ICH Q8 / IP', desc: 'Pharmaceutical Development & Design Space' },
  { id: 'ICH Q9(R1)', name: 'ICH Q9(R1)', desc: 'Quality Risk Management (FMEA / RPN)' },
  { id: 'ICH Q10', name: 'ICH Q10', desc: 'Pharmaceutical Quality System (PQS)' },
  { id: 'ICH Q11', name: 'ICH Q11', desc: 'Manufacture of Drug Substances (API)' }
];

export const QbDGuidelineView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [qbdRecords, setQbdRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGuideline, setSelectedGuideline] = useState<string>('ALL');
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);

  const loadQbD = () => {
    setLoading(true);
    const params: Record<string, any> = {};
    if (selectedGuideline !== 'ALL') params.guideline = selectedGuideline;

    api.getQbDRecords(params)
      .then(res => {
        setQbdRecords(res || []);
        if (res && res.length > 0 && !selectedRecord) {
          setSelectedRecord(res[0]);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading QbD records:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadQbD();
  }, [selectedGuideline]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Quality by Design (QbD) & Guidelines</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              CDSCO Schedule M & ICH Q8–Q12
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Product Design Space, Critical Process Parameters (CPPs), Critical Quality Attributes (CQAs), and FMEA Risk Ranking
          </p>
        </div>
      </div>

      {/* 2. ICH Guideline Navigation Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {GUIDELINES.map((g) => {
          const isSelected = selectedGuideline === g.id;
          return (
            <button
              key={g.id}
              onClick={() => { setSelectedGuideline(g.id); setSelectedRecord(null); }}
              className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-wider block ${
                isSelected ? 'text-sky-300' : 'text-slate-400'
              }`}>
                Guideline
              </span>
              <span className="font-bold text-xs block mt-0.5">{g.name}</span>
              <span className={`text-[10px] line-clamp-1 block mt-0.5 ${
                isSelected ? 'text-slate-300' : 'text-slate-500'
              }`}>
                {g.desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Main Two-Column Design Space & FMEA Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        
        {/* Left Column: CQA-CPP Mapping Table (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Critical Process Parameters & CQAs ({qbdRecords.length})</h3>
            <span className="text-[11px] text-slate-500">Select parameter to inspect Design Space</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3.5">QbD #</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">Guideline</th>
                  <th className="py-2.5 px-3">Target CQA</th>
                  <th className="py-2.5 px-3">CPP</th>
                  <th className="py-2.5 px-3">RPN</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {qbdRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No QbD design space records found for the selected ICH framework.
                    </td>
                  </tr>
                ) : (
                  qbdRecords.map((q) => {
                    const isSelected = selectedRecord?.id === q.id;
                    return (
                      <tr
                        key={q.id}
                        onClick={() => setSelectedRecord(q)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/80 border-l-4 border-blue-600' : 'hover:bg-blue-50/30'
                        }`}
                      >
                        <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{q.qbd_no}</td>
                        <td className="py-2.5 px-3 text-slate-900 font-semibold">{q.product_name}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {q.ich_guideline}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">{q.cqa_name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{q.cpp_name}</td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          <span className={`px-1.5 py-0.2 rounded text-[10px] ${
                            q.rpn_score > 60 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {q.rpn_score}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            q.status === 'VALIDATED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {q.status}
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

        {/* Right Column: Design Space & FMEA Card (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-md border border-slate-200 shadow-2xs p-4 space-y-3">
          {selectedRecord ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {selectedRecord.qbd_no}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-1">{selectedRecord.product_name}</h3>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  {selectedRecord.guideline_section}
                </span>
              </div>

              {/* Design Space Boundaries */}
              <div className="bg-slate-50 border border-slate-200 rounded p-3 space-y-2 text-xs">
                <span className="font-bold text-slate-900 text-xs block flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-blue-600" /> Multidimensional Design Space Limits
                </span>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Proven Acceptable Range (PAR)</span>
                    <span className="font-bold text-slate-900 text-xs font-mono">{selectedRecord.proven_acceptable_range}</span>
                  </div>

                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Design Space Boundary</span>
                    <span className="font-bold text-blue-700 text-xs font-mono">{selectedRecord.design_space_limits}</span>
                  </div>
                </div>

                <div className="pt-1">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-0.5">Control Strategy</span>
                  <p className="text-slate-800 bg-white p-2 rounded border border-slate-200">
                    {selectedRecord.control_strategy}
                  </p>
                </div>
              </div>

              {/* FMEA Risk Scoring Matrix */}
              <div className="border border-slate-200 rounded p-3 bg-white space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs">FMEA Risk Priority Number (RPN)</span>
                  <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    RPN: {selectedRecord.rpn_score}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 bg-slate-50 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Severity (S)</span>
                    <span className="font-bold text-red-600 text-base">{selectedRecord.severity_score}</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Scale 1–10</span>
                  </div>

                  <div className="p-2 bg-slate-50 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Occurrence (O)</span>
                    <span className="font-bold text-amber-600 text-base">{selectedRecord.occurrence_score}</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Scale 1–10</span>
                  </div>

                  <div className="p-2 bg-slate-50 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Detection (D)</span>
                    <span className="font-bold text-blue-600 text-base">{selectedRecord.detection_score}</span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Scale 1–10</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 italic">
                  Formula: RPN = Severity × Occurrence × Detection. RPN values below 80 denote an established and validated GxP control space.
                </p>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-48 text-slate-400 text-xs">
              Select a parameter from the left table to inspect the multidimensional Design Space.
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
