import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Shield,
  AlertTriangle,
  CheckCircle,
  FileText,
  Activity,
  Layers,
  Bot,
  Building,
  Tag,
  ArrowRight,
  Plus,
  FlaskConical,
  Database,
  ExternalLink
} from 'lucide-react';
import { api } from '../../lib/api';
import { toast } from '../../lib/notifications';

interface CreateEventModalProps {
  onClose: () => void;
  onCreated: () => void;
  onNavigateTab?: (tab: string) => void;
}

export const CreateEventModal: React.FC<CreateEventModalProps> = ({ onClose, onCreated, onNavigateTab }) => {
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('Deviation (Manufacturing / Process)');
  const [severity, setSeverity] = useState('Major (30-Day SLA - Comprehensive RCA & CAPA)');
  const [department, setDepartment] = useState('');
  const [siteName, setSiteName] = useState('Baddi Plant 1 (CDSCO Scope)');
  
  // Master Data Linked Selections
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productName, setProductName] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [lotNo, setLotNo] = useState('');
  const [equipmentName, setEquipmentName] = useState('');
  const [linkedLabTestId, setLinkedLabTestId] = useState('');

  // Sourced Lab Test Attributes
  const [sampleId, setSampleId] = useState('');
  const [testMethod, setTestMethod] = useState('');
  const [sopNumber, setSopNumber] = useState('');
  const [initialResult, setInitialResult] = useState('');
  const [specificationLimits, setSpecificationLimits] = useState('');

  const [immediateContainment, setImmediateContainment] = useState('');
  const [triageAssessment, setTriageAssessment] = useState('');
  const [justificationReason, setJustificationReason] = useState('Routine event intake submission (CDSCO Revised Schedule M & Part 11 Compliant)');

  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  // Master Repositories
  const [departments, setDepartments] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [labTests, setLabTests] = useState<any[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);

  useEffect(() => {
    const loadMasterData = async () => {
      try {
        setLoadingMaster(true);
        const [dList, pList, bList, tRes] = await Promise.all([
          api.getMasterDepartments(true),
          api.getMasterProducts(false),
          api.getMasterBatches(),
          api.getLabTests()
        ]);
        setDepartments(dList || []);
        if (dList && dList.length > 0) setDepartment(dList[0].name);

        setProducts(pList || []);
        setBatches(bList || []);
        const rawTests = Array.isArray(tRes) ? tRes : (tRes?.items || []);
        setLabTests(rawTests);
        setLoadingMaster(false);
      } catch (err) {
        console.error('Failed to load master repositories', err);
        setLoadingMaster(false);
      }
    };
    loadMasterData();
  }, []);

  // Filter batches by selected product
  const availableBatches = batches.filter(
    b => !selectedProductId || b.product_id === selectedProductId
  );

  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setProductName(prod.name);
    } else {
      setProductName('');
    }
    setBatchNo('');
  };

  const handleLabTestSelect = (testId: string) => {
    setLinkedLabTestId(testId);
    const test = labTests.find(t => t.id === testId);
    if (test) {
      setProductName(test.product_name || productName);
      if (test.product_id) setSelectedProductId(test.product_id);
      setBatchNo(test.batch_no || batchNo);
      setSampleId(test.sample_id || '');
      setTestMethod(test.test_method || '');
      setSopNumber(test.sop_number || '');
      setInitialResult(`${test.reading} ${test.unit}`);
      setSpecificationLimits(`[${test.lsl} ${test.unit} – ${test.usl} ${test.unit}]`);
      if (test.equipment_name) setEquipmentName(test.equipment_name);
      
      // Auto-set title if blank
      if (!title) {
        setTitle(`Out of Specification: ${test.cqa_name} reading ${test.reading} ${test.unit} on batch ${test.batch_no}`);
      }
      toast.info(`Populated source details from Lab Test (${test.cqa_name})`);
    }
  };

  const isOosEvent = eventType.toLowerCase().includes('oos');

  const handleRunAiTriage = async () => {
    if (!title) {
      toast.warning('Please enter a brief title first so the AI can analyze the excursion.');
      return;
    }
    try {
      setAiAnalyzing(true);
      const res = await api.aiTriageAssist({
        title,
        description: `${immediateContainment} ${triageAssessment}`,
        product_name: productName
      });
      setAiResult(res);
      setAiAnalyzing(false);
      toast.success('AI Triage analysis generated.');
    } catch (err: any) {
      setAiAnalyzing(false);
      toast.error('AI analysis error: ' + err.message);
    }
  };

  const handleApplyAiSuggestions = () => {
    if (!aiResult) return;
    if (aiResult.suggested_severity) setSeverity(aiResult.suggested_severity);
    if (aiResult.suggested_event_type) setEventType(aiResult.suggested_event_type);
    if (aiResult.working_hypotheses && aiResult.working_hypotheses.length > 0) {
      setTriageAssessment(prev => (prev ? prev + '\n' : '') + aiResult.working_hypotheses.join('\n'));
    }
    if (aiResult.regulatory_recommendations && aiResult.regulatory_recommendations.length > 0) {
      setImmediateContainment(prev => (prev ? prev + '\n' : '') + aiResult.regulatory_recommendations[0]);
    }
    toast.info('Applied AI recommendations to form fields.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !justificationReason) {
      toast.warning('Please fill all mandatory fields including Part 11 justification reason.');
      return;
    }
    if (isOosEvent && !productName) {
      toast.warning('OOS Quality Events require linking an existing Product.');
      return;
    }

    try {
      setSubmitting(true);
      await api.createQualityEvent({
        title,
        event_type: eventType,
        severity,
        department,
        site_name: siteName,
        product_name: productName,
        batch_no: batchNo || undefined,
        lot_no: lotNo || undefined,
        equipment_name: equipmentName || undefined,
        linked_measurement_id: linkedLabTestId || undefined,
        sample_id: sampleId || undefined,
        test_method: testMethod || undefined,
        sop_number: sopNumber || undefined,
        initial_result: initialResult || undefined,
        specification_limits: specificationLimits || undefined,
        immediate_containment: immediateContainment,
        triage_assessment: triageAssessment,
        justification_reason: justificationReason
      });
      setSubmitting(false);
      toast.success('Quality Event logged successfully.');
      onCreated();
      onClose();
    } catch (err: any) {
      setSubmitting(false);
      toast.error('Error creating event: ' + err.message);
    }
  };

  return (
    <ModalOverlay label="Log New Quality Event" onClose={onClose}>
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-300">
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-slate-900 flex items-center justify-center text-white shrink-0">
              <Shield className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 tracking-tight">Log Quality Event</h2>
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-blue-800 font-mono">
                  Master Data Integrated
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Links existing Product, Batch, Department & Lab Test records with CDSCO Schedule M compliance.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
          
          {/* Section 1: Event Summary */}
          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-900 text-xs">Event Title / Excursion Summary *</label>
              <button
                type="button"
                onClick={handleRunAiTriage}
                disabled={aiAnalyzing || !title}
                className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 bg-white hover:bg-blue-50 disabled:opacity-50 px-2.5 py-1 rounded border border-blue-200 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                {aiAnalyzing ? 'AI Triage Running...' : 'Run Quality Triage Assistant'}
              </button>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Out-of-Specification Assay (92.0%) during Stage II finished tablet release"
              className="w-full text-xs border border-slate-300 rounded px-3 py-2 bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-600 focus:border-blue-600 font-medium"
            />
          </div>

          {/* AI Result Card if generated */}
          {aiResult && (
            <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-md space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-blue-600" /> AI Grounded Triage Recommendations
                </span>
                <button
                  type="button"
                  onClick={handleApplyAiSuggestions}
                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-[11px] shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                >
                  Apply Suggestions <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 bg-white rounded border border-blue-100">
                  <span className="text-[10px] font-semibold text-slate-400 block uppercase">Suggested Severity</span>
                  <span className="font-bold text-red-700">{aiResult.suggested_severity}</span>
                </div>
                <div className="p-2 bg-white rounded border border-blue-100">
                  <span className="text-[10px] font-semibold text-slate-400 block uppercase">Suggested Type</span>
                  <span className="font-bold text-blue-700">{aiResult.suggested_event_type}</span>
                </div>
              </div>
            </div>
          )}

          {/* Section 2: GxP Classification & Department */}
          <div className="border border-slate-200 rounded-md p-3.5 bg-white space-y-3">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Classification & Originating Scope</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Event Type *</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                >
                  <option value="Deviation (Manufacturing / Process)">Deviation (Manufacturing / Process)</option>
                  <option value="OOS (Out of Specification)">OOS (Out of Specification)</option>
                  <option value="Customer Complaint (Product Quality)">Customer Complaint</option>
                  <option value="Internal / Regulatory Audit Finding">Audit Finding</option>
                  <option value="Environmental Excursion (Cleanroom / HVAC)">Environmental Excursion</option>
                  <option value="Equipment / Calibration Failure">Equipment / Calibration Failure</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Severity Classification *</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                >
                  <option value="Critical (24-Hour Regulatory Escalation & QA Containment)">Critical (24-Hour SLA)</option>
                  <option value="Major (30-Day SLA - Comprehensive RCA & CAPA)">Major (30-Day SLA)</option>
                  <option value="Minor (Trending & Local Correction Only)">Minor (Local Containment)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700">Originating Department *</label>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateTab('qms-departments');
                      }}
                      className="text-[10px] text-blue-600 hover:underline cursor-pointer"
                    >
                      Manage Depts →
                    </button>
                  )}
                </div>
                <select
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Master Data Linkage (Product, Batch, Lab Test) */}
          <div className="border border-slate-200 rounded-md p-3.5 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Persisted Master Data Linkage
              </h3>
              <div className="flex items-center gap-2 text-[10px] text-slate-500">
                {onNavigateTab && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateTab('qms-products');
                      }}
                      className="text-blue-600 hover:underline cursor-pointer"
                    >
                      Products
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateTab('qms-batches');
                      }}
                      className="text-blue-600 hover:underline cursor-pointer"
                    >
                      Batches
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Optional Source Lab Test Selector (Highlighted for OOS) */}
            <div className={`p-2.5 rounded border ${isOosEvent ? 'bg-amber-50/60 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5 text-amber-600" />
                  Source Lab Test Record {isOosEvent && <span className="text-amber-800 font-normal">(Select failed QC test to auto-link)</span>}
                </label>
              </div>
              <select
                value={linkedLabTestId}
                onChange={(e) => handleLabTestSelect(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
              >
                <option value="">None / Not linked to a lab test</option>
                {labTests.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.batch_no} · {t.cqa_name}: {t.reading} {t.unit} ({t.status}) [{t.test_method}]
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Product / Formulation {isOosEvent && <span className="text-red-500">*</span>}
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600 font-medium"
                >
                  <option value="">Select from Product Register...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Production Batch {isOosEvent && <span className="text-red-500">*</span>}
                </label>
                <select
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-mono focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">Select from Batch Register...</option>
                  {availableBatches.map(b => (
                    <option key={b.id} value={b.batch_no}>
                      {b.batch_no} ({b.status}) · {b.campaign}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Manufacturing Line / Equipment</label>
                <input
                  type="text"
                  value={equipmentName}
                  onChange={(e) => setEquipmentName(e.target.value)}
                  placeholder="e.g. HPLC-04 / Compression Line 1"
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
                />
              </div>
            </div>

            {/* If lab test linked, show grounded traceability info */}
            {linkedLabTestId && (
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2 rounded border border-slate-200 text-[11px]">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-medium block">Initial Result</span>
                  <span className="font-bold text-red-700">{initialResult}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-medium block">Approved Limits</span>
                  <span className="font-mono text-slate-700">{specificationLimits}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-medium block">SOP Document</span>
                  <span className="font-mono text-slate-700">{sopNumber}</span>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Containment & Triage */}
          <div className="border border-slate-200 rounded-md p-3.5 bg-white space-y-3">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Containment & Impact Assessment</h3>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Immediate Containment Action (CDSCO Schedule M Mandate)
              </label>
              <textarea
                rows={2}
                value={immediateContainment}
                onChange={(e) => setImmediateContainment(e.target.value)}
                placeholder="e.g. Physical quarantine lock applied in ERP, batch segregated in staging booth..."
                className="w-full text-xs border border-slate-300 rounded p-2 bg-white focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Preliminary Triage Assessment</label>
              <textarea
                rows={2}
                value={triageAssessment}
                onChange={(e) => setTriageAssessment(e.target.value)}
                placeholder="e.g. Observed during routine QC assay testing. Phase I laboratory checks initiated to rule out analyst/dilution error."
                className="w-full text-xs border border-slate-300 rounded p-2 bg-white focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Section 5: Electronic Signature Justification */}
          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50 space-y-2">
            <label className="block text-[11px] font-bold text-slate-900">
              21 CFR Part 11 Electronic Justification Reason *
            </label>
            <input
              type="text"
              required
              value={justificationReason}
              onChange={(e) => setJustificationReason(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded px-3 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 font-medium text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Logging Event...' : 'Submit Quality Event'}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
};
