import React, { useState, useEffect } from 'react';
import { X, FlaskConical, AlertTriangle, CheckCircle, Shield, FileText, Database } from 'lucide-react';
import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { api } from '../../lib/api';

interface RecordLabTestModalProps {
  onClose: () => void;
  onSuccess: (test: any) => void;
}

export const RecordLabTestModal: React.FC<RecordLabTestModalProps> = ({ onClose, onSuccess }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [specifications, setSpecifications] = useState<any[]>([]);
  const [equipments, setEquipments] = useState<any[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);

  // Form State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedSpecId, setSelectedSpecId] = useState('');
  const [selectedEquipmentName, setSelectedEquipmentName] = useState('HPLC-04 (Waters Alliance e2695)');
  const [sampleId, setSampleId] = useState('SMP-PCM-01');
  const [sampleType, setSampleType] = useState('Finished Product');
  
  // Spec fields auto-populated
  const [cqaName, setCqaName] = useState('Assay');
  const [targetValue, setTargetValue] = useState<number | ''>(100.0);
  const [lsl, setLsl] = useState<number | ''>(95.0);
  const [usl, setUsl] = useState<number | ''>(105.0);
  const [unit, setUnit] = useState('%');
  const [testMethod, setTestMethod] = useState('HPLC Assay Method (IP/USP 2024)');
  
  // Test reading & notes
  const [reading, setReading] = useState<string>('92');
  const [sopNumber, setSopNumber] = useState('SOP-QC-701');
  const [sopVersion, setSopVersion] = useState('2.0');
  const [analyst, setAnalyst] = useState('qc_analyst');
  const [rawDataSummary, setRawDataSummary] = useState('Peak area integration: 452,100 µV*s; RT: 4.12 min; Tail: 1.1; System suitability %RSD: 0.65%.');
  const [justificationReason, setJustificationReason] = useState('Analytical QC test execution per CDSCO Schedule M and IP 2024 release testing protocol.');
  
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load master data on mount
  useEffect(() => {
    setLoadingMaster(true);
    Promise.all([
      api.getMasterProducts(),
      api.getMasterEquipments()
    ])
      .then(([prodRes, eqRes]) => {
        setProducts(prodRes || []);
        setEquipments(eqRes || []);

        // Pick Paracetamol Tablet if available, else first
        const pcm = prodRes?.find((p: any) => p.name.toLowerCase().includes('paracetamol')) || prodRes?.[0];
        if (pcm) {
          setSelectedProductId(pcm.id);
        }
        setLoadingMaster(false);
      })
      .catch(err => {
        console.error('Failed to load master data:', err);
        setError('Failed to load master products or equipments');
        setLoadingMaster(false);
      });
  }, []);

  // When product changes, fetch batches & specifications
  useEffect(() => {
    if (!selectedProductId) return;
    Promise.all([
      api.getMasterBatches(selectedProductId),
      api.getMasterSpecifications(selectedProductId)
    ])
      .then(([batchRes, specRes]) => {
        setBatches(batchRes || []);
        setSpecifications(specRes || []);

        // Pick PCM-2026-101 if exists
        const pcmBatch = batchRes?.find((b: any) => b.batch_no.includes('PCM-2026-101')) || batchRes?.[0];
        if (pcmBatch) setSelectedBatchId(pcmBatch.id);

        // Pick Assay spec if exists
        const assaySpec = specRes?.find((s: any) => s.parameter_name.toLowerCase().includes('assay')) || specRes?.[0];
        if (assaySpec) {
          setSelectedSpecId(assaySpec.id);
          setCqaName(assaySpec.parameter_name);
          setTargetValue(assaySpec.target_value);
          setLsl(assaySpec.lsl);
          setUsl(assaySpec.usl);
          setUnit(assaySpec.unit || '%');
          if (assaySpec.test_method) setTestMethod(assaySpec.test_method);
        }
      })
      .catch(err => console.error('Failed to load batches/specs for product:', err));
  }, [selectedProductId]);

  // Handle spec change
  const handleSpecChange = (specId: string) => {
    setSelectedSpecId(specId);
    const spec = specifications.find(s => s.id === specId);
    if (spec) {
      setCqaName(spec.parameter_name);
      setTargetValue(spec.target_value);
      setLsl(spec.lsl);
      setUsl(spec.usl);
      setUnit(spec.unit || '%');
      if (spec.test_method) setTestMethod(spec.test_method);
    }
  };

  // Evaluation logic
  const numReading = parseFloat(reading);
  const numLsl = typeof lsl === 'number' ? lsl : parseFloat(String(lsl));
  const numUsl = typeof usl === 'number' ? usl : parseFloat(String(usl));
  const isEvaluated = !isNaN(numReading) && !isNaN(numLsl) && !isNaN(numUsl);
  const isOOS = isEvaluated && (numReading < numLsl || numReading > numUsl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !selectedBatchId || !cqaName || isNaN(numReading)) {
      setError('Please provide product, batch, CQA parameter, and a valid reading.');
      return;
    }
    if (!justificationReason) {
      setError('21 CFR Part 11 electronic submission justification is mandatory.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const payload = {
        product_id: selectedProductId,
        batch_id: selectedBatchId,
        cqa_name: cqaName,
        reading: numReading,
        sample_id: sampleId,
        sample_type: sampleType,
        specification_id: selectedSpecId || undefined,
        unit: unit,
        lsl: typeof lsl === 'number' ? lsl : undefined,
        usl: typeof usl === 'number' ? usl : undefined,
        target_value: typeof targetValue === 'number' ? targetValue : undefined,
        test_method: testMethod,
        sop_number: sopNumber,
        sop_version: sopVersion,
        analyst: analyst,
        equipment_name: selectedEquipmentName,
        equipment_calibration_status: 'CALIBRATED',
        raw_data_summary: rawDataSummary,
        justification_reason: justificationReason
      };

      const res = await api.recordLabTest(payload);
      setSubmitting(false);
      onSuccess(res);
      onClose();
    } catch (err: any) {
      setSubmitting(false);
      setError(err.message || 'Failed to record lab test result.');
    }
  };

  return (
    <ModalOverlay label="Record Lab Test Analysis" onClose={onClose}>
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-blue-600 text-white flex items-center justify-center">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Record QC Lab Test Analysis</h2>
              <p className="text-[11px] text-slate-500 font-mono">
                Automated Specification Evaluation • 21 CFR Part 11 & Schedule M
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Product & Batch Linking */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-md border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Product / Formulation *
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                required
              >
                {products.map(p => (
                  <option key={p.id} value={p.id}>{p.name} ({p.code || 'N/A'})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Batch Number *
              </label>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600 font-mono"
                required
              >
                {batches.length === 0 ? (
                  <option value="">No active batches for product</option>
                ) : (
                  batches.map(b => (
                    <option key={b.id} value={b.id}>{b.batch_no} (Status: {b.status})</option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Sample Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Sample ID *</label>
              <input
                type="text"
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                placeholder="e.g. SMP-PCM-01"
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Sample Type</label>
              <select
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="Finished Product">Finished Product (Commercial Release)</option>
                <option value="In-Process Core">In-Process Core Tablet</option>
                <option value="Lubricated Blend">Lubricated Blend</option>
                <option value="Stability Sample">Stability Chamber Retain</option>
              </select>
            </div>
          </div>

          {/* Specification Selection & Limits */}
          <div className="border border-slate-200 rounded-md p-3 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-blue-600" /> Approved Release Specification
              </span>
              <span className="text-[10px] text-slate-500 font-mono">Automated Upper & Lower Limits</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Test Parameter (CQA)</label>
                <select
                  value={selectedSpecId}
                  onChange={(e) => handleSpecChange(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white font-semibold"
                >
                  {specifications.map(s => (
                    <option key={s.id} value={s.id}>{s.parameter_name} ({s.lsl} - {s.usl} {s.unit})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Lower Limit (LSL)</label>
                <input
                  type="number"
                  step="0.01"
                  value={lsl}
                  onChange={(e) => setLsl(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Upper Limit (USL)</label>
                <input
                  type="number"
                  step="0.01"
                  value={usl}
                  onChange={(e) => setUsl(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white font-mono"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <span className="text-[10px] text-slate-500 block">Test Method</span>
                <span className="font-semibold text-slate-800">{testMethod}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Measurement Unit</span>
                <span className="font-semibold text-slate-800">{unit}</span>
              </div>
            </div>
          </div>

          {/* Test Execution & Live Evaluation Banner */}
          <div className="border border-blue-200 bg-blue-50/20 rounded-md p-3.5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-900 mb-1">
                  Actual Observed Test Result ({unit}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={reading}
                  onChange={(e) => setReading(e.target.value)}
                  placeholder="Enter observed numerical result..."
                  className="w-full text-sm font-bold border border-slate-300 rounded px-3 py-1.5 bg-white font-mono focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Testing Equipment
                </label>
                <select
                  value={selectedEquipmentName}
                  onChange={(e) => setSelectedEquipmentName(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                >
                  {equipments.map(eq => (
                    <option key={eq.id} value={eq.name}>{eq.name} (Status: {eq.status})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Automated OOS / PASS Evaluation */}
            {isEvaluated && (
              <div className={`p-2.5 rounded-md border flex items-center justify-between ${
                isOOS
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}>
                <div className="flex items-center gap-2">
                  {isOOS ? (
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <span className="font-bold text-xs">
                      {isOOS ? 'OUT OF SPECIFICATION (OOS) DETECTED' : 'WITHIN APPROVED SPECIFICATION (PASS)'}
                    </span>
                    <p className="text-[11px] opacity-90">
                      Observed result <strong className="font-mono">{numReading} {unit}</strong> {isOOS ? 'violates limits' : 'meets criteria'} [{numLsl} – {numUsl} {unit}].
                    </p>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded text-xs font-black font-mono tracking-wider ${
                  isOOS ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                }`}>
                  {isOOS ? 'OOS' : 'PASS'}
                </span>
              </div>
            )}
          </div>

          {/* SOP Reference & Raw Data */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Governing SOP # & Version</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sopNumber}
                  onChange={(e) => setSopNumber(e.target.value)}
                  className="w-2/3 text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-mono"
                  placeholder="SOP-QC-701"
                />
                <input
                  type="text"
                  value={sopVersion}
                  onChange={(e) => setSopVersion(e.target.value)}
                  className="w-1/3 text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-mono"
                  placeholder="v2.0"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">QC Analyst ID</label>
              <input
                type="text"
                value={analyst}
                onChange={(e) => setAnalyst(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Raw Data / Analytical Instrument Chromatogram Summary
            </label>
            <textarea
              rows={2}
              value={rawDataSummary}
              onChange={(e) => setRawDataSummary(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
            />
          </div>

          {/* Part 11 Electronic Signature Justification */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              21 CFR Part 11 Electronic Submission Justification *
            </label>
            <input
              type="text"
              required
              value={justificationReason}
              onChange={(e) => setJustificationReason(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer shadow-2xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || loadingMaster}
              className={`px-4 py-1.5 rounded text-xs font-semibold text-white shadow-2xs cursor-pointer flex items-center gap-1.5 ${
                isOOS ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {submitting ? 'Recording & Signing...' : isOOS ? 'Submit OOS Lab Result' : 'Record Lab Result'}
            </button>
          </div>
        </form>

      </div>
    </ModalOverlay>
  );
};

