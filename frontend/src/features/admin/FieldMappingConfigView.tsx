import React, { useState } from 'react';
import {
  Layers,
  ArrowRight,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Tag,
  Building2,
  Scale
} from 'lucide-react';

export const FieldMappingConfigView: React.FC = () => {
  const [departmentAliases, setDepartmentAliases] = useState([
    { alias: 'MFG', canonical: 'Production / Manufacturing' },
    { alias: 'PROD', canonical: 'Production / Manufacturing' },
    { alias: 'SOL-MFG', canonical: 'Production / Manufacturing' },
    { alias: 'QC-LAB', canonical: 'Quality Control (QC)' },
    { alias: 'ANALYTICAL-LAB', canonical: 'Quality Control (QC)' },
    { alias: 'MICRO-TEST', canonical: 'Quality Control (QC)' },
    { alias: 'QA-COMPLIANCE', canonical: 'Quality Assurance (QA)' },
    { alias: 'ENG-MAINT', canonical: 'Engineering / Maintenance' },
    { alias: 'FACILITIES', canonical: 'Engineering / Maintenance' },
    { alias: 'STORES', canonical: 'Supply Chain / Warehouse' },
    { alias: 'LOGISTICS', canonical: 'Supply Chain / Warehouse' }
  ]);

  const [unitMappings] = useState([
    { sourceUnit: 'deg C / degC / Celsius', canonicalUnit: '°C' },
    { sourceUnit: 'psig / PSI / bar-g', canonicalUnit: 'bar' },
    { sourceUnit: 'RPM / rpm / r/min', canonicalUnit: 'RPM' },
    { sourceUnit: 'mg/ml / mg/mL / ppm', canonicalUnit: 'mg/mL' },
    { sourceUnit: 'hr / hrs / hours', canonicalUnit: 'hours' },
    { sourceUnit: '% RH / %RH / rh%', canonicalUnit: '% RH' }
  ]);

  const [newAlias, setNewAlias] = useState('');
  const [newDept, setNewDept] = useState('');
  const [saved, setSaved] = useState(false);

  const handleAddAlias = () => {
    if (!newAlias.trim() || !newDept.trim()) return;
    setDepartmentAliases([...departmentAliases, { alias: newAlias.trim(), canonical: newDept.trim() }]);
    setNewAlias('');
    setNewDept('');
  };

  const handleRemoveAlias = (index: number) => {
    setDepartmentAliases(departmentAliases.filter((_, idx) => idx !== index));
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200/60">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Extraction & Field Normalization Rules
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-2xl">
            Configure automatic standardizers that resolve divergent departmental naming, site codes, and engineering units
            into clean canonical analytical models.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Save Normalization Rules
        </button>
      </div>

      {saved && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Field normalization rules synchronized to the real-time ingestion parser.
        </div>
      )}

      {/* Department Aliases Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Department Name Canonical Resolution</h3>
            <p className="text-xs text-slate-500">Normalizes legacy document abbreviations to standard QMS departments</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Incoming Source Document Text</th>
                <th className="py-2.5 px-4">Canonical Normalized Department</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departmentAliases.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{item.alias}</td>
                  <td className="py-2.5 px-4 font-medium text-blue-700 flex items-center gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    {item.canonical}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => handleRemoveAlias(idx)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add new alias row */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-3 border-t border-slate-100 text-xs">
          <input
            type="text"
            placeholder="Incoming alias (e.g. SOL-DOS-02)"
            value={newAlias}
            onChange={(e) => setNewAlias(e.target.value)}
            className="w-full sm:w-1/2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
          />
          <input
            type="text"
            placeholder="Canonical target (e.g. Manufacturing)"
            value={newDept}
            onChange={(e) => setNewDept(e.target.value)}
            className="w-full sm:w-1/2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={handleAddAlias}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-blue-700 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Rule
          </button>
        </div>
      </div>

      {/* Physical Units Normalization */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Physical Units & Scientific Notation Standardizer</h3>
            <p className="text-xs text-slate-500">Harmonizes sensor and laboratory engineering units across batch datasets</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {unitMappings.map((u, idx) => (
            <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs flex items-center justify-between">
              <span className="font-mono text-slate-800 font-semibold">{u.sourceUnit}</span>
              <div className="flex items-center gap-2">
                <ArrowRight className="w-3 h-3 text-slate-400" />
                <span className="font-mono text-blue-700 font-bold">{u.canonicalUnit}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
