import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  FlaskConical,
  FileText,
  AlertTriangle,
  CheckCircle,
  GitBranch,
  Clock,
  Eye,
  Plus,
  Save,
  CheckSquare,
  Building,
  User,
  ExternalLink,
  BookOpen
} from 'lucide-react';
import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { api } from '../../lib/api';
import { toast } from '../../lib/notifications';

interface InvestigationWorkbenchModalProps {
  investigationId: string;
  onClose: () => void;
  onRefreshList?: () => void;
}

export const InvestigationWorkbenchModal: React.FC<InvestigationWorkbenchModalProps> = ({
  investigationId,
  onClose,
  onRefreshList
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<
    'lab-evidence' | 'physical' | 'lab-phase1' | 'interviews-timeline' | 'manufacturing' | 'conclusion-rca'
  >('lab-evidence');

  // SOP Viewer Modal
  const [showSOPViewer, setShowSOPViewer] = useState(false);
  const [sopFullDoc, setSopFullDoc] = useState<any>(null);

  // RCA creation modal state
  const [showRCAModal, setShowRCAModal] = useState(false);
  const [rcaMethodology, setRcaMethodology] = useState('Fishbone (6M)');
  const [rcaCategory, setRcaCategory] = useState('Method / Procedure');
  const [rcaStatement, setRcaStatement] = useState('');
  const [rcaCreating, setRcaCreating] = useState(false);

  // CAPA creation modal state
  const [showCAPAModal, setShowCAPAModal] = useState(false);
  const [capaCategory, setCapaCategory] = useState('Corrective');
  const [capaActionPlan, setCapaActionPlan] = useState('');
  const [capaEffectiveness, setCapaEffectiveness] = useState(
    'Verify assay reproducibility across 3 consecutive commercial release batches with zero OOS recurrence.'
  );
  const [capaCreating, setCapaCreating] = useState(false);

  // Deviation creation modal state
  const [showDevModal, setShowDevModal] = useState(false);
  const [devTitle, setDevTitle] = useState('Procedural Excursion during testing');
  const [devSeverity, setDevSeverity] = useState('Major');
  const [devActualCondition, setDevActualCondition] = useState('');
  const [devCreating, setDevCreating] = useState(false);

  // Change Control creation modal state
  const [showCCModal, setShowCCModal] = useState(false);
  const [ccTitle, setCcTitle] = useState('Equipment / Procedure Modification');
  const [ccClassification, setCcClassification] = useState('Major');
  const [ccChangeType, setCcChangeType] = useState('Equipment');
  const [ccDescription, setCcDescription] = useState('');
  const [ccJustification, setCcJustification] = useState('');
  const [ccCreating, setCcCreating] = useState(false);

  // Editable Form Sections
  const [physicalStatus, setPhysicalStatus] = useState<string>('COMPLETED');
  const [physicalJustification, setPhysicalJustification] = useState<string>('');
  const [physicalFindings, setPhysicalFindings] = useState<string>('');
  
  // Phase 1 Lab Checklist
  const [labErrorIdentified, setLabErrorIdentified] = useState<boolean>(false);
  const [dilutionChecked, setDilutionChecked] = useState<boolean>(true);
  const [standardPurityChecked, setStandardPurityChecked] = useState<boolean>(true);
  const [systemSuitabilityPassed, setSystemSuitabilityPassed] = useState<boolean>(true);
  const [instrumentNoiseChecked, setInstrumentNoiseChecked] = useState<boolean>(true);
  const [labFindingsText, setLabFindingsText] = useState<string>('');

  // Timeline & Interviews
  const [newTimelineEvent, setNewTimelineEvent] = useState<string>('');
  const [newInterviewPerson, setNewInterviewPerson] = useState<string>('');
  const [newInterviewRole, setNewInterviewRole] = useState<string>('QC Analyst');
  const [newInterviewStatement, setNewInterviewStatement] = useState<string>('');

  // Manufacturing Phase II
  const [dispensingChecked, setDispensingChecked] = useState<boolean>(true);
  const [granulationLODChecked, setGranulationLODChecked] = useState<boolean>(true);
  const [compressionLogsChecked, setCompressionLogsChecked] = useState<boolean>(true);
  const [mfgObservations, setMfgObservations] = useState<string>('');

  // Conclusion
  const [investigationConclusion, setInvestigationConclusion] = useState<string>('');
  const [reviewerComments, setReviewerComments] = useState<string>('');
  const [investigationStatus, setInvestigationStatus] = useState<string>('In Progress');

  const loadDossier = () => {
    setLoading(true);
    api.getInvestigationDetail(investigationId)
      .then(res => {
        setData(res);
        const inv = res.investigation;
        
        // Populate fields
        setPhysicalStatus(inv.physical_inspection_status || 'COMPLETED');
        setPhysicalJustification(
          inv.physical_inspection_justification ||
          'Physical examination of batch tablet cores, container closure integrity, and appearance verification.'
        );
        setPhysicalFindings(
          inv.physical_inspection_findings ||
          'Visual inspection completed on 100 sample units from PCM-2026-101. Tablet color uniform off-white, no physical chipping, capping, or moisture damage observed.'
        );

        setLabErrorIdentified(!!inv.lab_error_identified);
        const labF = inv.lab_investigation_findings || {};
        setDilutionChecked(labF.dilution_checked !== undefined ? labF.dilution_checked : true);
        setStandardPurityChecked(labF.standard_purity_checked !== undefined ? labF.standard_purity_checked : true);
        setSystemSuitabilityPassed(labF.system_suitability_passed !== undefined ? labF.system_suitability_passed : true);
        setInstrumentNoiseChecked(labF.instrument_noise_checked !== undefined ? labF.instrument_noise_checked : true);
        setLabFindingsText(
          labF.notes ||
          'Phase I laboratory investigation conducted: Instrument HPLC-04 calibration current. Column pressure stable at 1450 psi. Analyst verified standard preparation calculations; no laboratory preparation error identified.'
        );

        const mfgF = inv.mfg_batch_record_checks || {};
        setDispensingChecked(mfgF.dispensing_checked !== undefined ? mfgF.dispensing_checked : true);
        setGranulationLODChecked(mfgF.granulation_lod_checked !== undefined ? mfgF.granulation_lod_checked : true);
        setCompressionLogsChecked(mfgF.compression_logs_checked !== undefined ? mfgF.compression_logs_checked : true);
        setMfgObservations(
          mfgF.observations ||
          'Batch manufacturing record (BMR) reviewed: Raw material lot RM-PCM-901 API assay verified. Granulation blend uniformity sampling indicated localized low-assay trend.'
        );

        const concl = inv.conclusion_and_reviewer_comments || {};
        setInvestigationConclusion(
          concl.conclusion ||
          'Phase I laboratory error ruled out. Phase II manufacturing investigation confirmed localized blend potency variation as root cause of Assay 92% result.'
        );
        setReviewerComments(concl.reviewer_comments || 'Confirmed genuine OOS. Batch quarantine maintained. Initiated 6M Fishbone RCA and CAPA.');
        setInvestigationStatus(inv.status || 'In Progress');

        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load investigation dossier:', err);
        setError(err.message || 'Investigation not found');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadDossier();
  }, [investigationId]);

  // Open SOP Doc Details
  const handleOpenSOP = async () => {
    if (data?.linked_sop_document?.id) {
      try {
        const doc = await api.getKnowledgeDocumentDetails(data.linked_sop_document.id);
        setSopFullDoc(doc);
        setShowSOPViewer(true);
      } catch (err: any) {
        toast.error('Could not retrieve SOP document: ' + err.message);
      }
    } else {
      toast.info('SOP document reference not directly indexed in Knowledge Center.');
    }
  };

  // Save current sections
  const handleSaveSections = async () => {
    if (physicalStatus !== 'NOT_APPLICABLE' && !physicalJustification.trim()) {
      toast.warning('Physical inspection justification is required.');
      return;
    }

    try {
      setSaving(true);
      const payload: any = {
        physical_inspection_status: physicalStatus,
        physical_inspection_justification: physicalJustification,
        physical_inspection_findings: physicalFindings,
        lab_error_identified: labErrorIdentified,
        lab_investigation_findings: {
          dilution_checked: dilutionChecked,
          standard_purity_checked: standardPurityChecked,
          system_suitability_passed: systemSuitabilityPassed,
          instrument_noise_checked: instrumentNoiseChecked,
          notes: labFindingsText
        },
        mfg_batch_record_checks: {
          dispensing_checked: dispensingChecked,
          granulation_lod_checked: granulationLODChecked,
          compression_logs_checked: compressionLogsChecked,
          observations: mfgObservations
        },
        conclusion_and_reviewer_comments: {
          conclusion: investigationConclusion,
          reviewer_comments: reviewerComments
        },
        status: investigationStatus,
        reason: 'Investigation findings and evidence updated in QMS workbench'
      };

      if (newTimelineEvent.trim()) {
        payload.new_timeline_entry = newTimelineEvent.trim();
      }

      await api.updateInvestigationSections(investigationId, payload);
      setNewTimelineEvent('');
      setSaving(false);
      toast.success('Investigation sections saved successfully.');
      loadDossier();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      setSaving(false);
      toast.error('Error saving investigation sections: ' + err.message);
    }
  };

  // Add Interview
  const handleAddInterview = async () => {
    if (!newInterviewPerson.trim() || !newInterviewStatement.trim()) {
      toast.warning('Person name and interview statement are required.');
      return;
    }
    try {
      setSaving(true);
      await api.updateInvestigationSections(investigationId, {
        new_interview: {
          person: newInterviewPerson.trim(),
          role: newInterviewRole.trim(),
          statement: newInterviewStatement.trim()
        },
        reason: `Recorded statement from ${newInterviewPerson}`
      });
      setNewInterviewPerson('');
      setNewInterviewStatement('');
      setSaving(false);
      toast.success(`Statement from ${newInterviewPerson} recorded.`);
      loadDossier();
    } catch (err: any) {
      setSaving(false);
      toast.error('Error recording interview: ' + err.message);
    }
  };

  // Link RCA Handler
  const handleCreateRCA = async () => {
    if (!rcaStatement.trim()) {
      toast.warning('Please enter a root cause statement.');
      return;
    }
    try {
      setRcaCreating(true);
      await api.linkRCAtoInvestigation(investigationId, {
        methodology: rcaMethodology,
        primary_category: rcaCategory,
        root_cause_statement: rcaStatement.trim(),
        title: `Root Cause Analysis: ${data.investigation.title}`
      });
      setRcaCreating(false);
      setShowRCAModal(false);
      setRcaStatement('');
      toast.success('Root Cause Analysis linked successfully.');
      loadDossier();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      setRcaCreating(false);
      toast.error('Error linking RCA: ' + err.message);
    }
  };

  // Link CAPA Handler
  const handleCreateCAPA = async () => {
    if (!capaActionPlan.trim()) {
      toast.warning('Please enter a CAPA action plan.');
      return;
    }
    try {
      setCapaCreating(true);
      await api.linkCAPAtoInvestigation(investigationId, {
        title: `CAPA: ${data.investigation.title}`,
        category: capaCategory,
        action_plan: capaActionPlan.trim(),
        effectiveness_check: capaEffectiveness.trim()
      });
      setCapaCreating(false);
      setShowCAPAModal(false);
      setCapaActionPlan('');
      toast.success('CAPA linked successfully.');
      loadDossier();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      setCapaCreating(false);
      toast.error('Error linking CAPA: ' + err.message);
    }
  };

  // Link Deviation Handler
  const handleCreateDeviation = async () => {
    if (!devTitle.trim()) {
      toast.warning('Please enter a deviation title.');
      return;
    }
    try {
      setDevCreating(true);
      await api.linkDeviationToInvestigation(investigationId, {
        title: devTitle.trim(),
        severity: devSeverity,
        probable_root_cause: devActualCondition.trim() || undefined,
        justification: `Documented deviation from investigation ${data?.investigation?.investigation_no}: ${devTitle.trim()}`
      });
      setDevCreating(false);
      setShowDevModal(false);
      setDevTitle('');
      setDevActualCondition('');
      toast.success('Deviation linked successfully.');
      loadDossier();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      setDevCreating(false);
      toast.error('Error linking Deviation: ' + err.message);
    }
  };

  // Link Change Control Handler
  const handleCreateChangeControl = async () => {
    if (!ccTitle.trim()) {
      toast.warning('Please enter a change control title.');
      return;
    }
    try {
      setCcCreating(true);
      await api.linkChangeControlToInvestigation(investigationId, {
        title: ccTitle.trim(),
        classification: ccClassification,
        change_type: ccChangeType,
        description_of_change: ccDescription.trim() || ccTitle.trim(),
        justification: ccJustification.trim() || `Proposed change resulting from investigation ${data?.investigation?.investigation_no}`
      });
      setCcCreating(false);
      setShowCCModal(false);
      setCcTitle('');
      setCcDescription('');
      setCcJustification('');
      toast.success('Change Control linked successfully.');
      loadDossier();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      setCcCreating(false);
      toast.error('Error linking Change Control: ' + err.message);
    }
  };

  if (loading) {
    return (
      <ModalOverlay label="Investigation Workbench" onClose={onClose}>
        <div className="bg-white rounded-md p-6 max-w-sm w-full shadow-lg border border-slate-200 text-center">
          <FlaskConical className="w-6 h-6 text-blue-600 animate-spin mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-700">Loading Investigation Dossier...</p>
        </div>
      </ModalOverlay>
    );
  }

  if (error || !data) {
    return (
      <ModalOverlay label="Investigation Workbench" onClose={onClose}>
        <div className="bg-white rounded-md p-5 max-w-sm w-full shadow-lg border border-slate-200 text-center">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-900">Record Error</h3>
          <p className="text-xs text-slate-500 mt-1 mb-3">{error || 'Investigation dossier not found'}</p>
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer shadow-2xs"
          >
            Close
          </button>
        </div>
      </ModalOverlay>
    );
  }

  const { investigation, linked_lab_test, linked_event, linked_rca, linked_capa, linked_sop_document, linked_deviation, linked_change_control } = data;

  return (
    <ModalOverlay label="Investigation Workbench" onClose={onClose}>
      <div className="bg-white rounded-lg shadow-2xl max-w-5xl w-full max-h-[94vh] flex flex-col overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Top Header */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 text-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shadow-2xs">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {investigation.investigation_no}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  {investigation.investigation_type}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                  investigation.status === 'Closed'
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                    : 'bg-amber-950 text-amber-300 border-amber-700'
                }`}>
                  {investigation.status}
                </span>
              </div>
              <h2 className="text-sm font-bold text-slate-100 mt-0.5">{investigation.title}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveSections}
              disabled={saving}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Dossier'}
            </button>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 border-b border-slate-200 bg-slate-50 overflow-x-auto shrink-0 py-1.5 text-xs">
          <button
            onClick={() => setActiveSection('lab-evidence')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'lab-evidence'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            1. Lab Data & SOP Linkage
          </button>
          <button
            onClick={() => setActiveSection('physical')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'physical'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            2. Physical Inspection
          </button>
          <button
            onClick={() => setActiveSection('lab-phase1')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'lab-phase1'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            3. Phase I Lab Checklist
          </button>
          <button
            onClick={() => setActiveSection('interviews-timeline')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'interviews-timeline'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            4. Timeline & Interviews
          </button>
          <button
            onClick={() => setActiveSection('manufacturing')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'manufacturing'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            5. Mfg Batch Record Checks
          </button>
          <button
            onClick={() => setActiveSection('conclusion-rca')}
            className={`px-3 py-1.5 rounded font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'conclusion-rca'
                ? 'bg-white text-blue-700 border border-slate-200 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            6. Conclusion, RCA & CAPA
          </button>
        </div>

        {/* Scrollable Dossier Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">

          {/* Section 1: Original Lab Test & SOP Reference */}
          {activeSection === 'lab-evidence' && (
            <div className="space-y-4">
              <div className="border border-red-200 bg-red-50/20 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200 font-mono">
                      IMMUTABLE TEST RECORD
                    </span>
                    <h3 className="text-xs font-bold text-slate-900">
                      Originating Analytical Lab Result (Traceability Grounding)
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 font-mono">
                    21 CFR 211.194 & Schedule M Data Integrity
                  </span>
                </div>

                {linked_lab_test ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-white p-3.5 rounded border border-red-100">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Product Name</span>
                      <span className="font-bold text-slate-900">{investigation.product_name || 'Paracetamol Tablet'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Batch Number</span>
                      <span className="font-mono font-bold text-blue-700">{investigation.batch_no || 'PCM-2026-101'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Test Parameter (CQA)</span>
                      <span className="font-bold text-slate-900">{linked_lab_test.cqa_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Observed Reading</span>
                      <span className="font-mono font-black text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200 inline-block">
                        {linked_lab_test.reading} {linked_lab_test.unit} (OOS)
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Approved Specification</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {linked_lab_test.lsl} – {linked_lab_test.usl} {linked_lab_test.unit} (Target: {linked_lab_test.target_value})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Analytical Method</span>
                      <span className="font-semibold text-slate-800">{linked_lab_test.test_method}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Instrument & Cal Status</span>
                      <span className="font-semibold text-slate-800">
                        {linked_lab_test.equipment_name || investigation.equipment_name || 'HPLC-04'} • 
                        <span className="text-emerald-700 font-bold ml-1">CALIBRATED</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">Executing QC Analyst</span>
                      <span className="font-mono font-semibold text-slate-800">{linked_lab_test.analyst || 'qc_analyst'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-white rounded border border-slate-200 text-slate-500">
                    Direct measurement link not configured. Test Parameter: {investigation.test_parameter}, Initial Result: {investigation.initial_result}.
                  </div>
                )}

                {linked_lab_test?.raw_data_summary && (
                  <div className="bg-white p-3 rounded border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
                      Raw Data & Chromatogram Summary
                    </span>
                    <p className="font-mono text-slate-800 text-[11px]">{linked_lab_test.raw_data_summary}</p>
                  </div>
                )}
              </div>

              {/* Governing SOP Card (Knowledge Center Integration) */}
              <div className="border border-blue-200 bg-blue-50/20 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-blue-950">
                      Approved Standard Operating Procedure (Knowledge Center RAG)
                    </h3>
                  </div>
                  <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                    Version Controlled & Traceable
                  </span>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3.5 rounded border border-blue-100">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">
                      {investigation.sop_number || 'SOP-QC-701'} (Rev {investigation.sop_version || '2.0'})
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Quantitative Determination of Paracetamol in Finished Dosage Forms by Isocratic RP-HPLC (IP/USP)
                    </p>
                  </div>
                  <button
                    onClick={handleOpenSOP}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Approved SOP Excerpt
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Section 2: Physical Inspection & Observations */}
          {activeSection === 'physical' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-600" /> Physical Inspection Status & Verification Justification
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">Mandatory CDSCO Regulatory Requirement</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Physical Inspection Requirement Status *
                    </label>
                    <select
                      value={physicalStatus}
                      onChange={(e) => setPhysicalStatus(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-semibold focus:ring-1 focus:ring-blue-600"
                    >
                      <option value="COMPLETED">COMPLETED (Physical Inspection Executed)</option>
                      <option value="PENDING">PENDING (Inspection Scheduled)</option>
                      <option value="REQUIRED">REQUIRED (Must be completed before disposition)</option>
                      <option value="NOT_APPLICABLE">NOT_APPLICABLE (Documented Technical Exemption)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Regulatory Justification for Status *
                    </label>
                    <input
                      type="text"
                      required
                      value={physicalJustification}
                      onChange={(e) => setPhysicalJustification(e.target.value)}
                      placeholder="e.g. Visual verification of tablet core appearance, blister pocket seal, and retained samples..."
                      className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Physical Observations & Findings Details
                  </label>
                  <textarea
                    rows={4}
                    value={physicalFindings}
                    onChange={(e) => setPhysicalFindings(e.target.value)}
                    placeholder="Document visual inspection results: tablet core appearance, weight variation, hardness, friability, capping/chipping..."
                    className="w-full text-xs border border-slate-300 rounded p-2.5 bg-white font-medium"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 font-mono">
                    <span>Distinguished from documented analytical data</span>
                    <span>Recorded By: {investigation.physical_inspection_recorded_by || 'Current User'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 3: Phase I QC Lab Investigation Checklist */}
          {activeSection === 'lab-phase1' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-blue-600" /> Phase I Laboratory Investigation Checklist
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">FDA OOS Guidance & CDSCO Schedule M</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3 rounded border border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dilutionChecked}
                      onChange={(e) => setDilutionChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      1. Standard & sample solution dilution / balance weighing calculations verified
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={standardPurityChecked}
                      onChange={(e) => setStandardPurityChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      2. Reference working standard purity, COA, and expiration dates verified
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={systemSuitabilityPassed}
                      onChange={(e) => setSystemSuitabilityPassed(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      3. HPLC system suitability passed (%RSD ≤ 1.0%, peak symmetry 0.8–1.5)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={instrumentNoiseChecked}
                      onChange={(e) => setInstrumentNoiseChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      4. Instrument column pressure, baseline drift, and glassware cleanliness verified
                    </span>
                  </label>
                </div>

                {/* Lab Error Invalidation Toggle */}
                <div className="p-3 rounded-md border border-slate-200 bg-white space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Phase I Conclusion: Has a Clear Laboratory Error Been Identified? *
                  </label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="labError"
                        checked={!labErrorIdentified}
                        onChange={() => setLabErrorIdentified(false)}
                      />
                      <span className="text-xs font-semibold text-slate-800">
                        No (Lab Error Ruled Out → Proceed to Phase II Manufacturing Investigation)
                      </span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="labError"
                        checked={labErrorIdentified}
                        onChange={() => setLabErrorIdentified(true)}
                      />
                      <span className="text-xs font-semibold text-amber-800">
                        Yes (Lab Error Identified → Invalidate Initial Test & Re-test)
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Phase I Laboratory Findings & Analyst Observations
                  </label>
                  <textarea
                    rows={3}
                    value={labFindingsText}
                    onChange={(e) => setLabFindingsText(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded p-2.5 bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Timeline & Interviews */}
          {activeSection === 'interviews-timeline' && (
            <div className="space-y-4">
              {/* Chronological Timeline */}
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-600" /> Incident Description & Timeline
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">GxP Audit Traceability</span>
                </div>

                <div className="space-y-2">
                  {((investigation.incident_timeline as any[]) || []).map((t, idx) => (
                    <div key={idx} className="p-2.5 bg-white rounded border border-slate-200 flex items-start gap-3">
                      <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 shrink-0">
                        {t.timestamp ? new Date(t.timestamp).toLocaleString() : 'Record'}
                      </span>
                      <div className="flex-1">
                        <p className="text-xs text-slate-800 font-medium">{t.event}</p>
                        <span className="text-[10px] text-slate-400 font-mono">Logged by: {t.author || 'User'}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newTimelineEvent}
                    onChange={(e) => setNewTimelineEvent(e.target.value)}
                    placeholder="Enter new timeline milestone (e.g. 14:30 - QA Manager notified of assay deviation)..."
                    className="flex-1 text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                  />
                  <button
                    onClick={handleSaveSections}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded text-xs font-semibold cursor-pointer shrink-0"
                  >
                    + Add Timeline Entry
                  </button>
                </div>
              </div>

              {/* Interviews & Statements */}
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-blue-600" /> Personnel Interviews & Formal Statements
                </h3>

                <div className="space-y-2">
                  {((investigation.interviews_and_statements as any[]) || []).map((iv, idx) => (
                    <div key={idx} className="p-3 bg-white rounded border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">
                          {iv.person} ({iv.role})
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          Recorded: {iv.timestamp ? new Date(iv.timestamp).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{iv.statement}</p>
                    </div>
                  ))}
                </div>

                <div className="bg-white p-3 rounded border border-slate-200 space-y-2">
                  <span className="text-[10px] font-bold text-slate-600 uppercase block">Record New Statement</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newInterviewPerson}
                      onChange={(e) => setNewInterviewPerson(e.target.value)}
                      placeholder="Person Interviewed (e.g. R. Sharma)"
                      className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    />
                    <input
                      type="text"
                      value={newInterviewRole}
                      onChange={(e) => setNewInterviewRole(e.target.value)}
                      placeholder="Designation / Role"
                      className="text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newInterviewStatement}
                    onChange={(e) => setNewInterviewStatement(e.target.value)}
                    placeholder="Document interview findings and operator/analyst statements..."
                    className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                  />
                  <div className="flex justify-end">
                    <button
                      onClick={handleAddInterview}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold cursor-pointer"
                    >
                      Record Interview Statement
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 5: Manufacturing Batch Record Checks */}
          {activeSection === 'manufacturing' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-blue-600" /> Phase II Manufacturing & Batch-Record Investigation
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">BMR / BPR Cross-Verification</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-3 rounded border border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dispensingChecked}
                      onChange={(e) => setDispensingChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      Dispensing weigh-slips verified vs master formula
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={granulationLODChecked}
                      onChange={(e) => setGranulationLODChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      Granulation drying loss-on-drying (LOD) within 1.5–2.5%
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={compressionLogsChecked}
                      onChange={(e) => setCompressionLogsChecked(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs text-slate-800 font-medium">
                      Compression force & weight uniformity logs reviewed
                    </span>
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Manufacturing Process Investigation Findings & Equipment Checks
                  </label>
                  <textarea
                    rows={4}
                    value={mfgObservations}
                    onChange={(e) => setMfgObservations(e.target.value)}
                    placeholder="Document raw material lots, environmental monitoring, machinery calibration, and process deviations..."
                    className="w-full text-xs border border-slate-300 rounded p-2.5 bg-white font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Section 6: Conclusion, RCA & CAPA Workflow Connectors */}
          {activeSection === 'conclusion-rca' && (
            <div className="space-y-4">
              
              {/* Investigation Conclusion */}
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-blue-600" /> Formal Investigation Conclusion & Reviewer Comments
                </h3>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Confirmed Investigation Conclusion *
                  </label>
                  <textarea
                    rows={3}
                    value={investigationConclusion}
                    onChange={(e) => setInvestigationConclusion(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded p-2.5 bg-white font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Reviewer Comments / QA Disposition Direction
                  </label>
                  <textarea
                    rows={2}
                    value={reviewerComments}
                    onChange={(e) => setReviewerComments(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded p-2.5 bg-white"
                  />
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <label className="text-[11px] font-bold text-slate-700">Investigation Status:</label>
                  <select
                    value={investigationStatus}
                    onChange={(e) => setInvestigationStatus(e.target.value)}
                    className="text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-semibold"
                  >
                    <option value="In Progress">In Progress</option>
                    <option value="Phase I Complete">Phase I Complete</option>
                    <option value="Under QA Review">Under QA Review</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              {/* Downstream QMS Connectors: RCA and CAPA */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* RCA Connector */}
                <div className="border border-slate-200 bg-white rounded-md p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <GitBranch className="w-4 h-4 text-purple-600" /> Root Cause Analysis (RCA)
                    </span>
                    {linked_rca ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200 font-mono">
                        {linked_rca.rca_no}
                      </span>
                    ) : (
                      <button
                        onClick={() => setShowRCAModal(true)}
                        className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                      >
                        + Link RCA
                      </button>
                    )}
                  </div>

                  {linked_rca ? (
                    <div className="p-3 bg-purple-50/40 rounded border border-purple-100 space-y-1.5 text-xs">
                      <div className="font-bold text-purple-950">{linked_rca.title}</div>
                      <div className="text-[11px] text-slate-600">
                        Methodology: <strong>{linked_rca.methodology}</strong> • Category: <strong>{linked_rca.primary_category}</strong>
                      </div>
                      <p className="text-slate-800 font-medium text-[11px] bg-white p-2 rounded border border-purple-200">
                        "{linked_rca.root_cause_statement}"
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No Root Cause Analysis currently linked. Link a 5-Whys or 6M Ishikawa Fishbone analysis to establish the confirmed failure cause.
                    </p>
                  )}
                </div>

                {/* CAPA Connector */}
                <div className="border border-slate-200 bg-white rounded-md p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" /> Corrective & Preventive Action (CAPA)
                    </span>
                    {linked_capa ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono">
                        {linked_capa.capa_no}
                      </span>
                    ) : (
                      <button
                        onClick={() => setShowCAPAModal(true)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                      >
                        + Initiate CAPA
                      </button>
                    )}
                  </div>

                  {linked_capa ? (
                    <div className="p-3 bg-emerald-50/40 rounded border border-emerald-100 space-y-1.5 text-xs">
                      <div className="font-bold text-emerald-950">{linked_capa.title}</div>
                      <p className="text-slate-800 font-medium text-[11px] bg-white p-2 rounded border border-emerald-200">
                        Action Plan: {linked_capa.action_plan}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No CAPA initiated for this investigation. Formulate corrective actions and scheduled effectiveness verifications.
                    </p>
                  )}
                </div>

                {/* Deviation Connector */}
                <div className="border border-slate-200 bg-white rounded-md p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-blue-600" /> Formal Deviation Record
                    </span>
                    {linked_deviation ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 font-mono">
                        {linked_deviation.deviation_no}
                      </span>
                    ) : (
                      <button
                        onClick={() => setShowDevModal(true)}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                      >
                        + Log Deviation
                      </button>
                    )}
                  </div>

                  {linked_deviation ? (
                    <div className="p-3 bg-blue-50/40 rounded border border-blue-100 space-y-1.5 text-xs">
                      <div className="font-bold text-blue-950">{linked_deviation.title}</div>
                      <div className="text-[11px] text-slate-600">
                        Severity: <strong>{linked_deviation.severity}</strong> • Status: <strong>{linked_deviation.status}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Per CDSCO Schedule M, an OOS does not automatically prove a deviation. Log a deviation only if evidence establishes a procedural or operational departure.
                    </p>
                  )}
                </div>

                {/* Change Control Connector */}
                <div className="border border-slate-200 bg-white rounded-md p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <GitBranch className="w-4 h-4 text-amber-600" /> Controlled Change Management
                    </span>
                    {linked_change_control ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 font-mono">
                        {linked_change_control.change_no}
                      </span>
                    ) : (
                      <button
                        onClick={() => setShowCCModal(true)}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                      >
                        + Initiate Change Control
                      </button>
                    )}
                  </div>

                  {linked_change_control ? (
                    <div className="p-3 bg-amber-50/40 rounded border border-amber-100 space-y-1.5 text-xs">
                      <div className="font-bold text-amber-950">{linked_change_control.title}</div>
                      <div className="text-[11px] text-slate-600">
                        Classification: <strong>{linked_change_control.classification}</strong> • Type: <strong>{linked_change_control.change_type}</strong> • Status: <strong>{linked_change_control.status}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      If remediation requires equipment modification, SOP revision, or method changes, initiate a formal Change Control record.
                    </p>
                  )}
                </div>

              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <span className="text-[10px] text-slate-500 font-mono">
            GxP Investigation Dossier • 21 CFR Part 11 Audit Trail Active
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveSections}
              disabled={saving}
              className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save & Update'}
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded text-xs transition-colors cursor-pointer shadow-2xs"
            >
              Close Dossier
            </button>
          </div>
        </div>

      </div>

      {/* SOP Content Viewer Modal */}
      {showSOPViewer && sopFullDoc && (
        <ModalOverlay label="SOP Document Viewer" onClose={() => setShowSOPViewer(false)}>
          <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-300">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 text-slate-900 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">{sopFullDoc.file_name}</h3>
                <span className="text-[10px] text-blue-700 font-mono font-semibold">Knowledge Center Grounded SOP</span>
              </div>
              <button
                onClick={() => setShowSOPViewer(false)}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50">
              {sopFullDoc.full_text || 'No full text extracted for this document.'}
            </div>
            <div className="p-3 border-t border-slate-200 bg-white flex justify-end">
              <button
                onClick={() => setShowSOPViewer(false)}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer"
              >
                Close SOP
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* RCA Modal */}
      {showRCAModal && (
        <ModalOverlay label="Link Root Cause Analysis" onClose={() => setShowRCAModal(false)}>
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Link Root Cause Analysis</h3>
              <button onClick={() => setShowRCAModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">RCA Methodology</label>
                <select
                  value={rcaMethodology}
                  onChange={(e) => setRcaMethodology(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                >
                  <option value="Fishbone (6M)">Fishbone (6M Ishikawa)</option>
                  <option value="5-Whys Analysis">5-Whys Analysis</option>
                  <option value="Fault Tree Analysis">Fault Tree Analysis</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Primary Category</label>
                <select
                  value={rcaCategory}
                  onChange={(e) => setRcaCategory(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                >
                  <option value="Method / Procedure">Method / Procedure</option>
                  <option value="Machine / Equipment">Machine / Equipment</option>
                  <option value="Material / Raw Material">Material / Raw Material</option>
                  <option value="Man / Personnel">Man / Personnel</option>
                  <option value="Measurement">Measurement</option>
                  <option value="Milieu / Environment">Milieu / Environment</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Root Cause Statement *</label>
                <textarea
                  rows={3}
                  required
                  value={rcaStatement}
                  onChange={(e) => setRcaStatement(e.target.value)}
                  placeholder="Root cause identified through systematic investigation..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => setShowRCAModal(false)}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateRCA}
                  disabled={rcaCreating || !rcaStatement.trim()}
                  className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs font-semibold"
                >
                  {rcaCreating ? 'Linking...' : 'Confirm & Link RCA'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* CAPA Modal */}
      {showCAPAModal && (
        <ModalOverlay label="Initiate CAPA" onClose={() => setShowCAPAModal(false)}>
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Initiate Linked CAPA</h3>
              <button onClick={() => setShowCAPAModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">CAPA Category</label>
                <select
                  value={capaCategory}
                  onChange={(e) => setCapaCategory(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                >
                  <option value="Corrective">Corrective</option>
                  <option value="Preventive">Preventive</option>
                  <option value="Both">Corrective & Preventive</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Action Plan *</label>
                <textarea
                  rows={3}
                  required
                  value={capaActionPlan}
                  onChange={(e) => setCapaActionPlan(e.target.value)}
                  placeholder="Specific actions to remediate root cause and prevent recurrence..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Effectiveness Verification Plan</label>
                <input
                  type="text"
                  value={capaEffectiveness}
                  onChange={(e) => setCapaEffectiveness(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1 bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => setShowCAPAModal(false)}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateCAPA}
                  disabled={capaCreating || !capaActionPlan.trim()}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold"
                >
                  {capaCreating ? 'Creating...' : 'Initiate CAPA'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Deviation Modal */}
      {showDevModal && (
        <ModalOverlay label="Log Formal Deviation" onClose={() => setShowDevModal(false)}>
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Log Formal Deviation</h3>
              <button onClick={() => setShowDevModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Deviation Title *</label>
                <input
                  type="text"
                  required
                  value={devTitle}
                  onChange={(e) => setDevTitle(e.target.value)}
                  placeholder="e.g. Sampling depth excursion from SOP-QC-701"
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Severity</label>
                <select
                  value={devSeverity}
                  onChange={(e) => setDevSeverity(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                >
                  <option value="Critical">Critical (Immediate Escalation)</option>
                  <option value="Major">Major (30-Day SLA)</option>
                  <option value="Minor">Minor</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Actual Observed Condition / Evidence</label>
                <textarea
                  rows={3}
                  value={devActualCondition}
                  onChange={(e) => setDevActualCondition(e.target.value)}
                  placeholder="Document specific evidence of procedural departure or operational excursion..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => setShowDevModal(false)}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateDeviation}
                  disabled={devCreating || !devTitle.trim()}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold cursor-pointer"
                >
                  {devCreating ? 'Logging...' : 'Confirm Deviation'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* Change Control Modal */}
      {showCCModal && (
        <ModalOverlay label="Initiate Change Control" onClose={() => setShowCCModal(false)}>
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-5 border border-slate-300 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase">Initiate Change Control</h3>
              <button onClick={() => setShowCCModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Change Title *</label>
                <input
                  type="text"
                  required
                  value={ccTitle}
                  onChange={(e) => setCcTitle(e.target.value)}
                  placeholder="e.g. Retrofit IBC discharge hoppers with internal anti-segregation baffles"
                  className="w-full text-xs border border-slate-300 rounded px-2.5 py-1 bg-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Classification</label>
                  <select
                    value={ccClassification}
                    onChange={(e) => setCcClassification(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                  >
                    <option value="Minor">Minor</option>
                    <option value="Major">Major</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Change Type</label>
                  <select
                    value={ccChangeType}
                    onChange={(e) => setCcChangeType(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                  >
                    <option value="Equipment">Equipment</option>
                    <option value="Process">Process</option>
                    <option value="SOP / Documentation">SOP / Documentation</option>
                    <option value="Analytical Method">Analytical Method</option>
                    <option value="Facility">Facility</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Description of Change</label>
                <textarea
                  rows={2}
                  value={ccDescription}
                  onChange={(e) => setCcDescription(e.target.value)}
                  placeholder="Technical scope of modifications..."
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Quality & Regulatory Justification</label>
                <textarea
                  rows={2}
                  value={ccJustification}
                  onChange={(e) => setCcJustification(e.target.value)}
                  placeholder="Why is this change necessary to prevent recurrence?"
                  className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => setShowCCModal(false)}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-xs"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateChangeControl}
                  disabled={ccCreating || !ccTitle.trim()}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold cursor-pointer"
                >
                  {ccCreating ? 'Initiating...' : 'Submit Change Proposal'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

    </ModalOverlay>
  );
};

export default InvestigationWorkbenchModal;
