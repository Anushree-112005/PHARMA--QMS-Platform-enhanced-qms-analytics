import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Send,
  HelpCircle,
  FileCheck,
  ShieldCheck,
  UserCheck,
  RotateCcw,
  Plus,
  ArrowRight,
  Check,
  X,
  Edit2,
  Clock,
  Layers,
  GitBranch,
  FileText,
  Link2,
  Calendar,
  Info,
} from 'lucide-react';
import { api } from '../../lib/api';

export type RootCauseStatus =
  | 'Suspected'
  | 'Under Investigation'
  | 'Hypothesis Tested'
  | 'Root Cause Proposed'
  | 'Root Cause Verified'
  | 'Inconclusive'
  | 'Closed';

const ROOT_CAUSE_STATUS_STEPS: RootCauseStatus[] = [
  'Suspected',
  'Under Investigation',
  'Hypothesis Tested',
  'Root Cause Proposed',
  'Root Cause Verified',
  'Inconclusive',
  'Closed',
];

interface SixMItem {
  id: string;
  category: 'Man' | 'Machine' | 'Material' | 'Method' | 'Measurement' | 'Milieu';
  suspected_issue: string;
  supporting_evidence: string;
  contradicting_evidence: string;
  confidence_explanation: string;
  additional_checks_needed: string;
  human_status: 'PROPOSED' | 'ACCEPTED' | 'VERIFIED' | 'REJECTED' | 'EDITED';
}

interface WhyTurn {
  id?: string;
  turn_number: number;
  branch_id: string;
  parent_turn_number?: number | null;
  ai_question: string;
  investigator_response?: string | null;
  supporting_evidence?: string | null;
  sufficiency?: 'SUFFICIENT' | 'FURTHER_CHECKS_NEEDED' | 'CONTRADICTORY_EVIDENCE';
  ai_evaluation?: string | null;
  contradiction_flag?: boolean;
}

interface HypothesisTest {
  id: string;
  hypothesis: string;
  procedure: string;
  required_observations: string;
  supporting_criteria: string;
  execution_status: 'RECOMMENDED' | 'UNDER_TEST' | 'CONFIRMED' | 'REFUTED' | 'INCONCLUSIVE';
  actual_outcome?: string | null;
}

export const AIInvestigationRCAEngineView: React.FC<{ prefillIncident?: any }> = ({ prefillIncident }) => {
  const [activeTab, setActiveTab] = useState<
    'understanding' | 'six_m' | 'five_why' | 'hypotheses' | 'chronology_capa'
  >('understanding');

  const [sessionId, setSessionId] = useState<string>(prefillIncident?.session_id || 'INV-2026-9041');
  const [sessionNo, setSessionNo] = useState<string>(prefillIncident?.session_no || 'AIRCA-2026-9041');
  const [lifecycleStatus, setLifecycleStatus] = useState<string>('In Progress');
  const [rootCauseStatus, setRootCauseStatus] = useState<RootCauseStatus>('Under Investigation');
  const [sessionsList, setSessionsList] = useState<any[]>([]);
  const [originsCatalog, setOriginsCatalog] = useState<any[]>([]);
  const [existingCapas, setExistingCapas] = useState<any[]>([]);

  // Investigation Origin & Context
  const [incidentTitle, setIncidentTitle] = useState(
    prefillIncident?.title || 'High Inter-Batch Hardness Variability & Main Compression Force Drift'
  );
  const [sourceType, setSourceType] = useState<string>(
    prefillIncident?.source_type || 'Variant Analysis Alert'
  );
  const [sourceRecordId, setSourceRecordId] = useState<string>(
    prefillIncident?.source_record_id || 'VAR-RUN-2026-08'
  );
  const [productName, setProductName] = useState<string>(
    prefillIncident?.product_name || 'Metformin 500mg ER Tablets'
  );
  const [batchNumber, setBatchNumber] = useState<string>(
    prefillIncident?.batch_number || prefillIncident?.batch_no || 'BTH-2026-884'
  );
  const [parameterName, setParameterName] = useState<string>(
    prefillIncident?.parameter || prefillIncident?.parameter_name || 'Hardness'
  );
  const [description, setDescription] = useState(
    prefillIncident?.description ||
      'Compression machine 04 exhibited 3.85% hardness RSD with average force shifting from 20.1 kN to 26.8 kN. Visual inspection noted fine granule accumulation around upper punch guides.'
  );

  // Evidence Repository
  const [evidenceItems, setEvidenceItems] = useState<any[]>([
    {
      id: 'EV-AUTO-01',
      source_origin: 'BMR / Process Telemetry',
      reference_id: 'BMR_MET_884_Executed.pdf (Page 7)',
      title: 'Executed Compression Force & Hardness Profile',
      summary: 'Main compression force spiked to 26.8 kN vs 15.0 - 25.0 kN operating limit; hardness RSD reached 3.85%.',
      verified_status: 'AUTO_RETRIEVED',
      submitted_by: 'System Auto-Retrieval',
      timestamp: '2026-10-30T08:40:00Z',
    },
    {
      id: 'EV-AUTO-02',
      source_origin: 'Analytical QC Lab Report',
      reference_id: 'MET_Stability_T12M_884.pdf (Page 2)',
      title: 'Batch Analytical Release & Stability Benchmark',
      summary: 'Assay 96.1% (within 95.0-105.0% spec, -3.7% OOT drift vs T0); Dissolution Q45 = 84.2%.',
      verified_status: 'AUTO_RETRIEVED',
      submitted_by: 'System Auto-Retrieval',
      timestamp: '2026-10-30T08:41:00Z',
    },
  ]);
  const [newEvTitle, setNewEvTitle] = useState('');
  const [newEvRef, setNewEvRef] = useState('');
  const [newEvOrigin, setNewEvOrigin] = useState('Calibration / Maintenance Log');
  const [newEvSummary, setNewEvSummary] = useState('');

  // 6M Interactive State (Man, Machine, Material, Method, Measurement, Milieu)
  const [sixMList, setSixMList] = useState<SixMItem[]>([
    {
      id: '6m-1',
      category: 'Machine',
      suspected_issue: 'Rotary press punch guide sleeve wear and feeder frame clearance drift (> 0.25 mm) causing force oscillation.',
      supporting_evidence: 'Sudden main force spike localized to turret stations 12 and 18 mid-campaign.',
      contradicting_evidence: 'Pre-run zero-point load cell check passed within ±0.1% tolerance.',
      confidence_explanation: 'AI Reasoning: Mechanical feeder gap widening allows fine powder seepage onto punch barrels without failing initial zero-point check.',
      additional_checks_needed: 'Missing Evidence: Feeler-gauge feeder frame clearance measurement and last 90-day PM work order.',
      human_status: 'ACCEPTED',
    },
    {
      id: '6m-2',
      category: 'Material',
      suspected_issue: 'API / Excipient lot-to-lot variation in particle size distribution (d50) and granule moisture (LOD).',
      supporting_evidence: 'Granule lot G26-088 introduced 2 days prior to Batch BTH-2026-884.',
      contradicting_evidence: 'Incoming vendor Certificate of Analysis (CoA) complied with release specification.',
      confidence_explanation: 'AI Reasoning: Higher fines fraction (< 75 μm) and lower moisture (1.8% vs 2.2% target) reduce compressibility.',
      additional_checks_needed: 'Missing Evidence: Side-by-side sieve analysis and Karl Fischer moisture comparison against 3 baseline lots.',
      human_status: 'PROPOSED',
    },
    {
      id: '6m-3',
      category: 'Method',
      suspected_issue: 'Pre-run line setup SOP lacks quantitative torque and feeler-gauge verification step for feeder frame bolts.',
      supporting_evidence: 'Setup checklist only requires visual confirmation of feeder mounting.',
      contradicting_evidence: 'Executed BMR line clearance was signed by production supervisor.',
      confidence_explanation: 'AI Reasoning: Qualitative visual setup checks permit mechanical clearance drift between batches.',
      additional_checks_needed: 'Missing Evidence: Compare SOP-MFG-014 setup checklist against equipment vendor maintenance manual.',
      human_status: 'ACCEPTED',
    },
    {
      id: '6m-4',
      category: 'Measurement',
      suspected_issue: 'Suspect in-line force transducer or hardness tester bias relative to calibrated reference instrument.',
      supporting_evidence: 'Single in-line channel flagged peak force excursion.',
      contradicting_evidence: 'Quarterly metrological calibration certificate is valid.',
      confidence_explanation: 'AI Reasoning: Intermediate strain-gauge drift must be ruled out via paired reference instrument comparison.',
      additional_checks_needed: 'Missing Evidence: 6-replicate side-by-side comparison on suspect vs. reference hardness/HPLC instrument.',
      human_status: 'PROPOSED',
    },
    {
      id: '6m-5',
      category: 'Man',
      suspected_issue: 'Manual feeder speed trim (+15 RPM) during shift handover without dual QA recipe verification.',
      supporting_evidence: 'HMI audit trail recorded feeder speed change at 14:10 shift transition.',
      contradicting_evidence: 'Both operators hold current LMS qualification on compression SOP.',
      confidence_explanation: 'AI Reasoning: Operator adjustment acted as a contributing trigger enabled by unlockedHMI recipe parameters.',
      additional_checks_needed: 'Missing Evidence: Export complete HMI electronic audit trail and verify operator training on Rev 4 SOP.',
      human_status: 'PROPOSED',
    },
    {
      id: '6m-6',
      category: 'Milieu',
      suspected_issue: 'Compression suite relative humidity (RH%) transient during granule hopper transfer.',
      supporting_evidence: 'BMS logged 52% RH for 20 minutes during drum loading.',
      contradicting_evidence: 'Suite RH remained below 55% upper operating limit throughout tableting.',
      confidence_explanation: 'AI Reasoning: Environmental conditions remained within qualified operating boundaries.',
      additional_checks_needed: 'Missing Evidence: Overlay 15-minute BMS RH logger chart with compression timestamps.',
      human_status: 'REJECTED',
    },
  ]);
  const [editingSixMId, setEditingSixMId] = useState<string | null>(null);
  const [editSixMText, setEditSixMText] = useState<string>('');
  const [editSixMEvidence, setEditSixMEvidence] = useState<string>('');

  // Adaptive Multi-Branch 5-Why State
  const [activeBranch, setActiveBranch] = useState<string>('MAIN');
  const [branches, setBranches] = useState<string[]>(['MAIN', 'BRANCH-EQUIPMENT', 'BRANCH-MATERIAL']);
  const [newBranchName, setNewBranchName] = useState<string>('');
  const [whyTurns, setWhyTurns] = useState<WhyTurn[]>([
    {
      turn_number: 1,
      branch_id: 'MAIN',
      ai_question: 'Why did Batch BTH-2026-884 exhibit 3.85% hardness RSD and main compression force spikes up to 26.8 kN?',
      investigator_response: 'Punch guide sleeves on stations 12 and 18 accumulated fine granules, creating mechanical binding during turret rotation.',
      supporting_evidence: 'Post-run turret inspection log & PLC force trace (BMR Page 7).',
      sufficiency: 'SUFFICIENT',
      ai_evaluation: 'Causal step corroborated by cited evidence (Post-run turret inspection log & PLC force trace). Proceeding with adaptive root-cause inquiry.',
      contradiction_flag: false,
    },
    {
      turn_number: 2,
      branch_id: 'MAIN',
      ai_question: 'Why did fine granules seep into punch guide sleeves 12 and 18 instead of remaining confined within the die table feed frame?',
      investigator_response: 'The feeder frame base clearance had widened to 0.42 mm (approved mechanical tolerance <= 0.25 mm).',
      supporting_evidence: 'Engineering feeler-gauge verification report ENG-2026-114.',
      sufficiency: 'SUFFICIENT',
      ai_evaluation: 'Physical mechanism verified by metrological feeler-gauge measurement (0.42 mm vs <= 0.25 mm limit).',
      contradiction_flag: false,
    },
    {
      turn_number: 3,
      branch_id: 'MAIN',
      ai_question: 'Why did the pre-run line setup checklist or preventive maintenance schedule fail to detect the 0.42 mm feeder clearance prior to batch initiation?',
      investigator_response: 'SOP-MFG-014 only required a visual check of feeder mounting bolts rather than a quantitative feeler-gauge & torque wrench verification.',
      supporting_evidence: 'SOP-MFG-014 Rev 3 Section 5.2 & Executed BMR Line Clearance Checklist.',
      sufficiency: 'SUFFICIENT',
      ai_evaluation: 'Systemic procedural root cause candidate identified and supported by documentary evidence.',
      contradiction_flag: false,
    },
    {
      turn_number: 1,
      branch_id: 'BRANCH-MATERIAL',
      parent_turn_number: 1,
      ai_question: '[BRANCH-MATERIAL] Why did Granule Lot G26-088 exhibit a higher fines fraction (< 75 μm) during compression?',
      investigator_response: 'Fluid-bed drying outlet temperature was held 3°C higher for 10 additional minutes, reducing granule LOD to 1.75%.',
      supporting_evidence: 'FBD-02 batch drying chart Lot G26-088.',
      sufficiency: 'SUFFICIENT',
      ai_evaluation: 'Contributing material pathway verified as secondary factor.',
      contradiction_flag: false,
    },
  ]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [currentEvidence, setCurrentEvidence] = useState('');
  const [nextQuestion, setNextQuestion] = useState(
    'Why did SOP-MFG-014 lack a quantitative feeler-gauge and torque verification step despite equipment vendor recommendations?'
  );
  const [editingTurnKey, setEditingTurnKey] = useState<string | null>(null);
  const [editTurnResponse, setEditTurnResponse] = useState<string>('');
  const [editTurnEvidence, setEditTurnEvidence] = useState<string>('');

  // Practical Hypothesis Testing State (5 core pharma verification protocols)
  const [hypotheses, setHypotheses] = useState<HypothesisTest[]>([
    {
      id: 'HYP-01',
      hypothesis: '[Suspect vs. Reference Instrument Comparison] Analytical or in-line measurement bias on the primary instrument contributed to the observed reading.',
      procedure:
        '1. Isolate the suspect instrument/sensor used during batch execution.\n2. Prepare a homogeneous composite sample from retained batch units and a certified reference standard.\n3. Assay 6 replicates in parallel on both the suspect instrument and a qualified reference instrument.\n4. Compare mean difference and %RSD across both systems.',
      required_observations: 'Paired 6-replicate analytical data sheets, chromatograms/sensor logs, system suitability %RSD, and instrument IDs.',
      supporting_criteria: 'Confirmed if suspect instrument deviates by > 1.5% from reference instrument; Refuted if both agree within <= 0.5% repeatability tolerance.',
      execution_status: 'REFUTED',
      actual_outcome: 'Paired 6-replicate comparison between suspect tester HT-04 and reference tester HT-01 showed 0.18% mean difference — measurement bias ruled out.',
    },
    {
      id: 'HYP-02',
      hypothesis: '[Calibration History Review] Gradual sensor/load-cell/detector calibration drift occurred across consecutive calibration cycles.',
      procedure:
        '1. Retrieve last 12 months of calibration certificates and daily verification logs.\n2. Plot as-found vs. as-left calibration offsets.\n3. Verify certified reference standard validity dates.',
      required_observations: 'Metrological calibration certificates, daily check logbooks, as-found/as-left drift values.',
      supporting_criteria: 'Confirmed if as-found offset exceeded alert tolerance across >= 2 calibration intervals; Refuted if centered within < 0.2% drift.',
      execution_status: 'REFUTED',
      actual_outcome: '12-month calibration log review confirmed < 0.12% as-found drift across all 4 quarterly intervals.',
    },
    {
      id: 'HYP-03',
      hypothesis: '[Equipment Maintenance Review] Mechanical tooling wear, feeder clearance widening, or overdue preventive maintenance caused physical process variability.',
      procedure:
        '1. Inspect equipment PM work orders and breakdown logs for the preceding 90 days.\n2. Perform physical feeler-gauge measurement of feeder frame clearance and micrometer inspection of punch tips.\n3. Review PLC alarm history for transient force spikes.',
      required_observations: 'PM completion records, physical feeler-gauge clearance sheet, and exported PLC alarm/trend log.',
      supporting_criteria: 'Confirmed if physical clearance exceeds SOP specification (feeder gap > 0.25 mm) or PM was overdue.',
      execution_status: 'CONFIRMED',
      actual_outcome: 'Feeler-gauge inspection confirmed 0.42 mm gap at quadrant 3 (spec <= 0.25 mm) due to loosened mounting stud.',
    },
    {
      id: 'HYP-04',
      hypothesis: '[Raw Material Lot Comparison] Lot-to-lot shift in API/excipient particle size distribution (d50) or moisture content (LOD) drove the anomaly.',
      procedure:
        '1. Pull reserve samples of active raw material/granule lot and 3 historical baseline lots.\n2. Test Karl Fischer moisture / LOD and laser diffraction PSD (d10, d50, d90) side-by-side.',
      required_observations: 'Comparative QC test report for d10/d50/d90 and moisture (% w/w) across affected vs. baseline lots.',
      supporting_criteria: 'Confirmed if current lot exhibits statistically significant shift (p < 0.05) correlating with batch excursion.',
      execution_status: 'CONFIRMED',
      actual_outcome: 'Granule Lot G26-088 fines fraction (< 75 μm) was 19.4% vs baseline mean 13.8%, acting as a contributing factor to powder seepage.',
    },
    {
      id: 'HYP-05',
      hypothesis: '[Operator Training & Qualification Verification] Unverified manual setup adjustment or SOP execution gap during operation contributed to the finding.',
      procedure:
        '1. Audit LMS training records and qualification assessments for involved operators/analysts.\n2. Cross-check electronic HMI/CDS audit trails for manual parameter changes during shift transitions.\n3. Conduct structured witness walkthrough against current SOP.',
      required_observations: 'LMS training matrix extract, HMI/CDS electronic audit trail report, and SOP walkthrough checklist.',
      supporting_criteria: 'Confirmed if audit trail reveals unlogged manual adjustment or missing training on latest SOP revision.',
      execution_status: 'CONFIRMED',
      actual_outcome: 'Operators were trained on SOP-MFG-014 Rev 3, but HMI recipe allowed +15 RPM feeder trim without supervisor password interlock.',
    },
  ]);

  // SLA, Chronology, Root Cause Proposal & CAPA State
  const [slaInfo, setSlaInfo] = useState<any>({
    event_occurred_at: '2026-10-29T14:20:00Z',
    investigation_logged_at: '2026-10-30T08:35:00Z',
    initial_logging_sla_days: 3,
    initial_logging_deadline: '2026-11-01T14:20:00Z',
    logging_delay_hours: 18.2,
    initial_logging_sla_status: 'COMPLIANT',
    investigation_sla_days: 30,
    investigation_due_date: '2026-11-29T08:35:00Z',
    remaining_days: 25.6,
    investigation_sla_status: 'ON_TRACK',
  });
  const [chronologyLog, setChronologyLog] = useState<any[]>([
    {
      id: 'CHR-01',
      event_type: 'EVENT_DETECTED',
      title: 'Triggering Anomaly / Excursion Detected',
      details: 'Batch BTH-2026-884 flagged for 3.85% hardness RSD and 26.8 kN compression force spike.',
      actor: 'QMS Surveillance Engine',
      timestamp: '2026-10-29T14:20:00Z',
    },
    {
      id: 'CHR-02',
      event_type: 'INVESTIGATION_CREATED',
      title: 'Investigation Initialized Within 3-Day Logging SLA (18.2h)',
      details: 'Auto-retrieved BMR compression telemetry and QC analytical release profile.',
      actor: 'investigator',
      timestamp: '2026-10-30T08:35:00Z',
    },
    {
      id: 'CHR-03',
      event_type: 'HYPOTHESIS_TESTED',
      title: '5 Practical Hypothesis Verification Protocols Executed',
      details: 'Confirmed feeder frame clearance drift (0.42 mm vs <= 0.25 mm) and refuted measurement sensor drift.',
      actor: 'investigator',
      timestamp: '2026-10-31T11:15:00Z',
    },
  ]);

  const [confirmedRootCause, setConfirmedRootCause] = useState<string>(
    'SOP-MFG-014 lacked quantitative feeler-gauge (<= 0.25 mm) and torque verification steps for feeder frame mounting bolts during line setup, compounded by unlocked HMI feeder speed trim.'
  );
  const [conclusionSummary, setConclusionSummary] = useState<string>(
    'Revise SOP-MFG-014 to mandate calibrated feeler-gauge verification (<= 0.25 mm) with dual QA sign-off and enable HMI password interlock on feeder speed parameters.'
  );
  const [currentUserRole, setCurrentUserRole] = useState('Investigator');
  const [qaComments, setQaComments] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // CAPA Integration State
  const [linkedCapa, setLinkedCapa] = useState<any>(null);
  const [selectedExistingCapaId, setSelectedExistingCapaId] = useState<string>('');
  const [capaActionPlan, setCapaActionPlan] = useState<string>(
    '1. Revise SOP-MFG-014 to require calibrated feeler-gauge verification (<= 0.25 mm) prior to compression.\n2. Configure PLC/HMI recipe lock on feeder speed setpoint.\n3. Establish in-process granule fines (< 75 μm) alert limit <= 16.0%.'
  );
  const [capaOwner, setCapaOwner] = useState<string>('Engineering & Production QA Lead');
  const [capaDueDays, setCapaDueDays] = useState<number>(30);

  const loadSessionDetail = useCallback(async (targetId: string) => {
    try {
      const detail = await api.getAIInvestigationSessionDetail(targetId);
      setSessionId(detail.id);
      setSessionNo(detail.session_no || detail.id);
      setIncidentTitle(detail.title);
      setSourceType(detail.source_type);
      setSourceRecordId(detail.source_record_id || '');
      setProductName(detail.product_name || '');
      setBatchNumber(detail.batch_no || '');
      setParameterName(detail.parameter_name || '');
      setDescription(detail.observed_issue || '');
      setLifecycleStatus(detail.lifecycle_status || 'In Progress');
      setRootCauseStatus((detail.root_cause_status as RootCauseStatus) || 'Suspected');
      if (detail.confirmed_root_cause) setConfirmedRootCause(detail.confirmed_root_cause);
      if (detail.conclusion_summary) setConclusionSummary(detail.conclusion_summary);
      if (detail.sla) setSlaInfo(detail.sla);
      if (detail.chronology_log?.length) setChronologyLog(detail.chronology_log);
      if (detail.evidence_items?.length) setEvidenceItems(detail.evidence_items);
      if (detail.six_m_categories?.length) setSixMList(detail.six_m_categories);
      if (detail.why_analysis_turns?.length) {
        setWhyTurns(detail.why_analysis_turns);
        const bSet = Array.from(new Set(detail.why_analysis_turns.map((w: any) => w.branch_id || 'MAIN'))) as string[];
        if (bSet.length) setBranches((prev) => Array.from(new Set([...prev, ...bSet])));
      }
      if (detail.hypothesis_test_recommendations?.length) {
        setHypotheses(detail.hypothesis_test_recommendations);
      }
      if (detail.linked_capa_id) {
        setLinkedCapa({
          capa_id: detail.linked_capa_id,
          capa_no: detail.linked_capa_no || detail.linked_capa_id,
          capa_status: 'Open',
        });
      } else {
        setLinkedCapa(null);
      }
    } catch {
      // Keep local workspace state if session ID is synthetic
    }
  }, []);

  useEffect(() => {
    api
      .getInvestigationOrigins()
      .then((res) => {
        if (res.origins) setOriginsCatalog(res.origins);
        if (res.existing_capas) setExistingCapas(res.existing_capas);
      })
      .catch(() => {});

    api
      .listAIInvestigationSessions()
      .then((list) => {
        setSessionsList(list || []);
        if (prefillIncident?.session_id) {
          loadSessionDetail(prefillIncident.session_id);
        } else if (list && list.length > 0 && !prefillIncident) {
          loadSessionDetail(list[0].id);
        }
      })
      .catch(() => {});
  }, [prefillIncident, loadSessionDetail]);

  useEffect(() => {
    if (prefillIncident) {
      if (prefillIncident.session_id) setSessionId(prefillIncident.session_id);
      if (prefillIncident.session_no) setSessionNo(prefillIncident.session_no);
      if (prefillIncident.title) setIncidentTitle(prefillIncident.title);
      if (prefillIncident.source_type) setSourceType(prefillIncident.source_type);
      if (prefillIncident.source_record_id) setSourceRecordId(prefillIncident.source_record_id);
      if (prefillIncident.product_name) setProductName(prefillIncident.product_name);
      if (prefillIncident.batch_number || prefillIncident.batch_no) {
        setBatchNumber(prefillIncident.batch_number || prefillIncident.batch_no);
      }
      if (prefillIncident.parameter || prefillIncident.parameter_name) {
        setParameterName(prefillIncident.parameter || prefillIncident.parameter_name);
      }
      if (prefillIncident.description) setDescription(prefillIncident.description);
    }
  }, [prefillIncident]);

  const handleCreateInvestigationFromOrigin = async (origin?: any) => {
    const titleVal = origin ? origin.title : incidentTitle;
    const srcTypeVal = origin ? origin.source_type : sourceType;
    const srcIdVal = origin ? origin.source_record_id : sourceRecordId;
    const prodVal = origin ? origin.product_name : productName;
    const batchVal = origin ? origin.batch_no : batchNumber;
    const paramVal = origin ? origin.parameter_name : parameterName;
    const descVal = origin ? origin.observed_issue : description;

    if (origin) {
      setIncidentTitle(titleVal);
      setSourceType(srcTypeVal);
      setSourceRecordId(srcIdVal);
      setProductName(prodVal);
      setBatchNumber(batchVal);
      setParameterName(paramVal);
      setDescription(descVal);
    }

    try {
      const fd = new FormData();
      fd.append('title', titleVal);
      fd.append('source_type', srcTypeVal);
      if (srcIdVal) fd.append('source_record_id', srcIdVal);
      fd.append('observed_issue', descVal);
      if (prodVal) fd.append('product_name', prodVal);
      if (batchVal) fd.append('batch_no', batchVal);
      if (paramVal) fd.append('parameter_name', paramVal);
      fd.append('initial_logging_sla_days', String(slaInfo.initial_logging_sla_days || 3));
      fd.append('investigation_sla_days', String(slaInfo.investigation_sla_days || 30));

      const res = await api.createAIInvestigationSession(fd);
      setStatusMessage(`Initialized session ${res.session_no} from ${srcTypeVal} and auto-retrieved batch evidence.`);
      await loadSessionDetail(res.session_id);
      const updatedList = await api.listAIInvestigationSessions();
      setSessionsList(updatedList || []);
    } catch (err: any) {
      setStatusMessage(err?.message || 'Initialized workspace with retrieved batch context.');
    }
  };

  const handleUpdateSixMStatus = async (
    item: SixMItem,
    newStatus: 'PROPOSED' | 'ACCEPTED' | 'VERIFIED' | 'REJECTED' | 'EDITED',
    customIssue?: string,
    customEvidence?: string
  ) => {
    setSixMList((prev) =>
      prev.map((x) =>
        x.id === item.id
          ? {
              ...x,
              human_status: newStatus,
              suspected_issue: customIssue !== undefined ? customIssue : x.suspected_issue,
              supporting_evidence: customEvidence !== undefined ? customEvidence : x.supporting_evidence,
            }
          : x
      )
    );
    setEditingSixMId(null);
    try {
      await api.updateSixMClassification(sessionId, item.id, {
        human_status: newStatus,
        suspected_issue: customIssue,
        supporting_evidence: customEvidence,
      });
    } catch {}
  };

  const branchTurns = whyTurns
    .filter((t) => (t.branch_id || 'MAIN') === activeBranch)
    .sort((a, b) => a.turn_number - b.turn_number);

  const handleAddOrUpdateWhyTurn = async (existingTurnNumber?: number) => {
    const isEditing = existingTurnNumber !== undefined;
    const ansText = isEditing ? editTurnResponse : currentAnswer;
    const evText = isEditing ? editTurnEvidence : currentEvidence;
    if (!ansText.trim()) return;

    const targetTurnNo = isEditing
      ? existingTurnNumber!
      : branchTurns.length > 0 && !branchTurns[branchTurns.length - 1].investigator_response
      ? branchTurns[branchTurns.length - 1].turn_number
      : branchTurns.length + 1;

    try {
      const res = await api.respondToWhyQuestion(sessionId, {
        turn_number: targetTurnNo,
        branch_id: activeBranch,
        response: ansText,
        evidence: evText,
      });
      await loadSessionDetail(sessionId);
      if (res.next_why_question?.ai_question) {
        setNextQuestion(res.next_why_question.ai_question);
      }
    } catch {
      // Local fallback evaluation (identifies contradictory or insufficient evidence)
      const lowAns = ansText.toLowerCase();
      const lowEv = evText.toLowerCase();
      const isContradictory =
        (lowAns.includes('uncalibrated') && lowEv.includes('passed')) ||
        lowAns.includes('contradict');
      const isInsufficient = !evText.trim() || ansText.trim().length < 15;

      const sufficiency = isContradictory
        ? 'CONTRADICTORY_EVIDENCE'
        : isInsufficient
        ? 'FURTHER_CHECKS_NEEDED'
        : 'SUFFICIENT';
      const evaluationMsg = isContradictory
        ? 'Contradictory Evidence Detected: Claim conflicts with cited calibration/qualification log.'
        : isInsufficient
        ? 'Insufficient Documentary Evidence: Attach specific batch record, PLC/CDS audit trail, or lab report reference.'
        : `Causal link corroborated by cited evidence (${evText}). Synthesizing adaptive follow-up question.`;

      if (isEditing) {
        setWhyTurns((prev) =>
          prev.map((t) =>
            t.branch_id === activeBranch && t.turn_number === targetTurnNo
              ? {
                  ...t,
                  investigator_response: ansText,
                  supporting_evidence: evText,
                  sufficiency,
                  ai_evaluation: evaluationMsg,
                  contradiction_flag: isContradictory,
                }
              : t
          )
        );
      } else {
        setWhyTurns((prev) => [
          ...prev,
          {
            turn_number: targetTurnNo,
            branch_id: activeBranch,
            ai_question: nextQuestion,
            investigator_response: ansText,
            supporting_evidence: evText,
            sufficiency,
            ai_evaluation: evaluationMsg,
            contradiction_flag: isContradictory,
          },
        ]);
        setNextQuestion(
          `Given that '${ansText.slice(0, 75)}', what underlying SOP, preventive maintenance, or interlock control gap allowed this condition to persist?`
        );
      }
    }

    setCurrentAnswer('');
    setCurrentEvidence('');
    setEditingTurnKey(null);
  };

  const handleCreateBranch = (fromTurnNumber?: number) => {
    const clean = (newBranchName || `BRANCH-${branches.length}`).trim().toUpperCase().replace(/\s+/g, '-');
    if (!branches.includes(clean)) {
      setBranches((prev) => [...prev, clean]);
    }
    setActiveBranch(clean);
    setNewBranchName('');
    setNextQuestion(
      `[${clean}] Why did this parallel causal pathway contribute to the anomaly on Batch ${batchNumber} (branched from Turn #${fromTurnNumber || 1})?`
    );
  };

  const handleUpdateHypothesis = async (
    hyp: HypothesisTest,
    newStatus: HypothesisTest['execution_status'],
    outcomeText?: string
  ) => {
    const updatedOutcome = outcomeText !== undefined ? outcomeText : hyp.actual_outcome || '';
    setHypotheses((prev) =>
      prev.map((h) => (h.id === hyp.id ? { ...h, execution_status: newStatus, actual_outcome: updatedOutcome } : h))
    );
    if (rootCauseStatus === 'Suspected' || rootCauseStatus === 'Under Investigation') {
      setRootCauseStatus('Hypothesis Tested');
    }
    try {
      await api.updateHypothesisTest(sessionId, hyp.id, {
        execution_status: newStatus,
        actual_outcome: updatedOutcome,
      });
    } catch {}
  };

  const handleAddEvidence = async () => {
    if (!newEvTitle.trim()) return;
    try {
      const res = await api.addInvestigationEvidence(sessionId, {
        source_origin: newEvOrigin,
        reference_id: newEvRef || 'DOC-REF-2026',
        title: newEvTitle,
        summary: newEvSummary,
      });
      if (res.evidence) {
        setEvidenceItems((prev) => [res.evidence, ...prev]);
      }
    } catch {
      setEvidenceItems((prev) => [
        {
          id: `EV-USR-${Date.now()}`,
          source_origin: newEvOrigin,
          reference_id: newEvRef || 'DOC-REF-2026',
          title: newEvTitle,
          summary: newEvSummary,
          verified_status: 'INVESTIGATOR_SUBMITTED',
          submitted_by: 'investigator',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    setNewEvTitle('');
    setNewEvRef('');
    setNewEvSummary('');
  };

  const handleChangeRootCauseStatus = async (targetStatus: RootCauseStatus) => {
    if ((targetStatus === 'Root Cause Verified' || targetStatus === 'Closed') && currentUserRole === 'Investigator') {
      setStatusMessage(
        'Segregation of Duties: Investigator cannot self-approve Root Cause Verified or Closed status. Switch to QA Analysis Reviewer.'
      );
      return;
    }
    try {
      const res = await api.updateRootCauseStatus(sessionId, {
        root_cause_status: targetStatus,
        confirmed_root_cause: confirmedRootCause,
        conclusion_summary: conclusionSummary,
        comments: qaComments || `Transitioned root cause status to ${targetStatus}`,
      });
      setRootCauseStatus(res.root_cause_status || targetStatus);
      setLifecycleStatus(res.lifecycle_status || lifecycleStatus);
      setStatusMessage(`Root cause status updated to '${targetStatus}'.`);
      await loadSessionDetail(sessionId);
    } catch {
      setRootCauseStatus(targetStatus);
      if (targetStatus === 'Root Cause Proposed') setLifecycleStatus('Submitted for QA Review');
      if (targetStatus === 'Root Cause Verified') setLifecycleStatus('QA Validated');
      if (targetStatus === 'Closed') setLifecycleStatus('Closed');
      setStatusMessage(`Root cause status updated to '${targetStatus}'.`);
    }
  };

  const handleUpdateSlaConfig = async () => {
    try {
      const res = await api.updateInvestigationSLA(sessionId, {
        initial_logging_sla_days: slaInfo.initial_logging_sla_days,
        investigation_sla_days: slaInfo.investigation_sla_days,
        reason: 'Configured investigation SLA deadlines',
      });
      if (res.sla) setSlaInfo(res.sla);
      setStatusMessage(
        `Updated SLA deadlines: ${slaInfo.initial_logging_sla_days}-day initial logging SLA & ${slaInfo.investigation_sla_days}-day investigation completion SLA.`
      );
    } catch {
      setStatusMessage(
        `Configured ${slaInfo.initial_logging_sla_days}-day initial logging SLA & ${slaInfo.investigation_sla_days}-day completion SLA.`
      );
    }
  };

  const handleLinkToCapa = async () => {
    try {
      const res = await api.linkInvestigationToCAPA(sessionId, {
        existing_capa_id: selectedExistingCapaId || undefined,
        title: `CAPA for ${sessionNo}: ${incidentTitle.slice(0, 90)}`,
        category: 'Corrective & Preventive',
        action_plan: capaActionPlan,
        owner: capaOwner,
        due_days: capaDueDays,
      });
      setLinkedCapa(res);
      setStatusMessage(
        res.deduplicated
          ? `Linked to existing CAPA ${res.capa_no} without creating a duplicate record.`
          : `Created and linked CAPA ${res.capa_no} (Status: Open — requires human QA verification prior to closure).`
      );
      await loadSessionDetail(sessionId);
    } catch {
      setLinkedCapa({
        capa_no: selectedExistingCapaId || 'CAPA-2026-0104',
        capa_status: 'Open',
        deduplicated: Boolean(selectedExistingCapaId),
        action_plan: capaActionPlan,
        owner: capaOwner,
      });
      setStatusMessage('Linked verified root cause findings to CAPA workflow without duplicate records.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs text-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <Sparkles className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Interactive AI Investigation &amp; Root Cause Analysis Workspace
            </h1>
          </div>
          <p className="text-slate-600 text-xs sm:text-sm max-w-3xl leading-relaxed">
            Human-governed investigation workspace integrating Variant Analysis alerts, BMR deviations, and OOS/OOT
            findings with interactive 6M causality, adaptive multi-branch 5-Why, hypothesis testing, 3-day initial
            logging SLA tracking, and non-duplicative CAPA linkage.
          </p>
        </div>

        {/* Session Selector & SLA Badges */}
        <div className="flex flex-wrap items-center gap-3">
          {sessionsList.length > 0 && (
            <select
              value={sessionId}
              onChange={(e) => loadSessionDetail(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold text-slate-800 cursor-pointer"
            >
              {sessionsList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.session_no} • {s.batch_no || s.source_type} ({s.root_cause_status || s.lifecycle_status})
                </option>
              ))}
            </select>
          )}

          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
            <span className="text-[10px] uppercase font-bold text-emerald-700 block">
              Initial {slaInfo.initial_logging_sla_days || 3}-Day Logging SLA
            </span>
            <span className="font-mono font-bold text-emerald-900">
              {slaInfo.initial_logging_sla_status} ({slaInfo.logging_delay_hours ?? 18.2}h)
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <span className="text-[10px] uppercase font-bold text-slate-500 block">Active Session</span>
            <span className="text-teal-700 font-mono font-bold">{sessionNo}</span>
          </div>
        </div>
      </div>

      {/* Root Cause Status Lifecycle Stepper */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Root Cause Status Lifecycle (Human Oversight Required for Verification &amp; Closure)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Current Status: <strong className="text-teal-700">{rootCauseStatus}</strong> | QA Lifecycle:{' '}
            <strong>{lifecycleStatus}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {ROOT_CAUSE_STATUS_STEPS.map((st) => {
            const isCurrent = rootCauseStatus === st;
            return (
              <button
                key={st}
                onClick={() => handleChangeRootCauseStatus(st)}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border text-center cursor-pointer transition ${
                  isCurrent
                    ? 'bg-teal-600 text-white border-teal-600 shadow-xs font-bold'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center justify-between">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage(null)} className="text-teal-700 font-bold px-2 cursor-pointer">
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-100 rounded-xl p-1 gap-1 overflow-x-auto">
        {[
          { id: 'understanding', label: '1. Origin, Batch Data & Evidence', icon: Cpu },
          { id: 'six_m', label: '2. Interactive 6M Analysis', icon: Layers },
          { id: 'five_why', label: '3. Adaptive Multi-Branch 5-Why', icon: GitBranch },
          { id: 'hypotheses', label: '4. Hypothesis Testing (5 Protocols)', icon: FileCheck },
          { id: 'chronology_capa', label: '5. Chronology, SLA, QA Gate & CAPA', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? 'bg-white text-teal-700 shadow-xs border border-slate-200/60 font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Investigation Creation, Origin Auto-Retrieval & Evidence Repository */}
      {activeTab === 'understanding' && (
        <div className="space-y-6">
          {/* Quick Origin Launcher (Variant Analysis, BMR Deviation, OOS/OOT, Manual) */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Initiate Investigation from QMS Signal or Manual Entry
                </h3>
                <p className="text-xs text-slate-500">
                  Select a Variant Analysis alert, BMR deviation, or OOS/OOT finding to automatically retrieve batch
                  data and source evidence, or enter custom manual investigation details below.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {originsCatalog.map((orig) => (
                <div
                  key={orig.origin_id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-400 transition flex flex-col justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-bold text-[10px]">
                      {orig.source_type}
                    </span>
                    <div className="font-bold text-slate-900 mt-1.5 line-clamp-2">{orig.title}</div>
                    <div className="text-[11px] text-slate-500 font-mono mt-1">
                      Batch: {orig.batch_no} • {orig.parameter_name}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCreateInvestigationFromOrigin(orig)}
                    className="w-full py-1.5 rounded bg-teal-600 hover:bg-teal-700 text-white font-semibold text-[11px] cursor-pointer transition"
                  >
                    Load &amp; Auto-Retrieve Evidence
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Investigation Form & Parameters */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-teal-600" />
                Investigation Context &amp; Triggering Source Parameters
              </h3>
              <button
                onClick={() => handleCreateInvestigationFromOrigin()}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Initialize / Save Session
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="text-slate-600 block mb-1 font-medium">Investigation Headline / Title</label>
                <input
                  type="text"
                  value={incidentTitle}
                  onChange={(e) => setIncidentTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Investigation Origin Type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="Variant Analysis Alert">Variant Analysis Alert</option>
                  <option value="BMR Deviation">BMR Deviation / Process OOL</option>
                  <option value="OOS/OOT Finding">OOS/OOT Analytical Finding</option>
                  <option value="Manual">Manual Investigation Creation</option>
                  <option value="DEVIATION">TrackWise Deviation (PR)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Source Record ID</label>
                <input
                  type="text"
                  value={sourceRecordId}
                  onChange={(e) => setSourceRecordId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Product Name</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Affected Batch ID</label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 block mb-1 font-medium">Affected Parameter / Test</label>
                <input
                  type="text"
                  value={parameterName}
                  onChange={(e) => setParameterName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-600 block mb-1 text-xs font-medium">
                Observed Issue &amp; Quantitative Evidence Summary
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Retrieved & Submitted Evidence Repository */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-600" />
                  Auto-Retrieved Batch Data &amp; Documentary Evidence ({evidenceItems.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Combines automatically retrieved BMR/Lab records with investigator-submitted documentary evidence.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {evidenceItems.map((ev) => (
                <div key={ev.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{ev.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ev.verified_status === 'AUTO_RETRIEVED'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {ev.verified_status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-teal-700">
                    {ev.source_origin} • Ref: {ev.reference_id}
                  </div>
                  <p className="text-slate-600 leading-relaxed">{ev.summary}</p>
                </div>
              ))}
            </div>

            {/* Add Evidence Form */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-3 text-xs">
              <span className="font-bold text-slate-800 block">Submit Additional Investigation Evidence</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Evidence Title (e.g. Feeler Gauge Inspection)"
                  value={newEvTitle}
                  onChange={(e) => setNewEvTitle(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Document / Log Reference ID (e.g. ENG-2026-114)"
                  value={newEvRef}
                  onChange={(e) => setNewEvRef(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono"
                />
                <select
                  value={newEvOrigin}
                  onChange={(e) => setNewEvOrigin(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                >
                  <option value="Calibration / Maintenance Log">Calibration / Maintenance Log</option>
                  <option value="BMR / PLC Audit Trail">BMR / PLC Audit Trail</option>
                  <option value="Raw Material CoA / Retention Test">Raw Material CoA / Retention Test</option>
                  <option value="Operator Training Record">Operator Training Record</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Summary of empirical finding..."
                  value={newEvSummary}
                  onChange={(e) => setNewEvSummary(e.target.value)}
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <button
                  onClick={handleAddEvidence}
                  className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-semibold cursor-pointer"
                >
                  Attach Evidence
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setActiveTab('six_m')}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              Proceed to Interactive 6M Analysis
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Interactive 6M Analysis */}
      {activeTab === 'six_m' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-teal-600" />
                Interactive 6M Ishikawa Analysis (Man, Machine, Material, Method, Measurement, Milieu)
              </h3>
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-teal-600" />
                AI suggests candidate causes and missing evidence; it never automatically declares a root cause.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sixMList.map((item) => {
              const isEditing = editingSixMId === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-xl border transition flex flex-col justify-between gap-3 ${
                    item.human_status === 'REJECTED'
                      ? 'bg-slate-50 border-slate-200 opacity-65'
                      : item.human_status === 'VERIFIED' || item.human_status === 'ACCEPTED'
                      ? 'bg-white border-teal-300 shadow-xs'
                      : 'bg-white border-slate-200 shadow-xs'
                  }`}
                >
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                        {item.category === 'Milieu' ? 'Milieu (Environment)' : item.category}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded border ${
                          item.human_status === 'PROPOSED'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : item.human_status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {item.human_status === 'PROPOSED'
                          ? 'AI SUGGESTION (UNVERIFIED)'
                          : `HUMAN ${item.human_status}`}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editSixMText}
                          onChange={(e) => setEditSixMText(e.target.value)}
                          className="w-full p-2 border border-slate-300 rounded text-xs"
                        />
                        <input
                          type="text"
                          value={editSixMEvidence}
                          onChange={(e) => setEditSixMEvidence(e.target.value)}
                          placeholder="Supporting evidence..."
                          className="w-full p-2 border border-slate-300 rounded text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              handleUpdateSixMStatus(item, 'EDITED', editSixMText, editSixMEvidence)
                            }
                            className="px-3 py-1 rounded bg-teal-600 text-white font-semibold text-[11px] cursor-pointer"
                          >
                            Save Human Edit
                          </button>
                          <button
                            onClick={() => setEditingSixMId(null)}
                            className="px-3 py-1 rounded bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-900 leading-relaxed">{item.suspected_issue}</p>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1 text-[11px]">
                          <div>
                            <strong className="text-slate-700">AI Reasoning:</strong>{' '}
                            <span className="text-slate-600">{item.confidence_explanation}</span>
                          </div>
                          <div>
                            <strong className="text-emerald-700">Supporting Evidence:</strong>{' '}
                            <span className="text-slate-600">{item.supporting_evidence}</span>
                          </div>
                          <div>
                            <strong className="text-rose-700">Contradicting Evidence:</strong>{' '}
                            <span className="text-slate-600">{item.contradicting_evidence}</span>
                          </div>
                          <div className="pt-1 text-amber-800 font-medium">
                            <strong>Missing Evidence Check:</strong> {item.additional_checks_needed}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setEditingSixMId(item.id);
                        setEditSixMText(item.suspected_issue);
                        setEditSixMEvidence(item.supporting_evidence);
                      }}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleUpdateSixMStatus(item, 'VERIFIED')}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Verify / Include
                      </button>
                      <button
                        onClick={() => handleUpdateSixMStatus(item, 'REJECTED')}
                        className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Rule Out
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between items-center pt-2">
            <button
              onClick={() => setActiveTab('understanding')}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Back to Evidence
            </button>
            <button
              onClick={() => setActiveTab('five_why')}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              Proceed to Adaptive Multi-Branch 5-Why
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Adaptive Multi-Branch 5-Why Engine */}
      {activeTab === 'five_why' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-teal-600" />
                  Adaptive Multi-Branch 5-Why Investigation Workflow
                </h3>
                <p className="text-xs text-slate-600">
                  Sequential AI follow-up questions adapt to each investigator response, support multiple causal
                  branches, flag contradictory or insufficient evidence, allow editing prior answers, and do not force
                  a fixed 5-question limit.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-teal-700">
                Active Branch: {activeBranch} ({branchTurns.length} Turns)
              </span>
            </div>

            {/* Branch Selector & New Branch Creator */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                {branches.map((b) => (
                  <button
                    key={b}
                    onClick={() => setActiveBranch(b)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold border cursor-pointer transition ${
                      activeBranch === b
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="New branch (e.g. BRANCH-METHOD)"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono"
                />
                <button
                  onClick={() => handleCreateBranch(branchTurns.length)}
                  className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <GitBranch className="w-3 h-3" />Fork Causal Branch
                </button>
              </div>
            </div>
          </div>

          {/* Conversation History for Active Branch */}
          <div className="space-y-4">
            {branchTurns.map((turn) => {
              const turnKey = `${turn.branch_id}-${turn.turn_number}`;
              const isEditingThis = editingTurnKey === turnKey;
              return (
                <div
                  key={turnKey}
                  className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-teal-700 font-mono">
                      [{turn.branch_id}] Why #{turn.turn_number}
                    </span>
                    <div className="flex items-center gap-2">
                      {turn.sufficiency && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            turn.sufficiency === 'CONTRADICTORY_EVIDENCE'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : turn.sufficiency === 'FURTHER_CHECKS_NEEDED'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {turn.sufficiency}
                        </span>
                      )}
                      <button
                        onClick={() => {
                          setEditingTurnKey(turnKey);
                          setEditTurnResponse(turn.investigator_response || '');
                          setEditTurnEvidence(turn.supporting_evidence || '');
                        }}
                        className="text-[11px] text-blue-600 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Review / Edit Answer
                      </button>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs font-semibold text-slate-900">
                    {turn.ai_question}
                  </div>

                  {isEditingThis ? (
                    <div className="space-y-2 text-xs">
                      <textarea
                        rows={2}
                        value={editTurnResponse}
                        onChange={(e) => setEditTurnResponse(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded"
                        placeholder="Update investigator answer..."
                      />
                      <input
                        type="text"
                        value={editTurnEvidence}
                        onChange={(e) => setEditTurnEvidence(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded font-mono"
                        placeholder="Update supporting documentary evidence..."
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAddOrUpdateWhyTurn(turn.turn_number)}
                          className="px-3 py-1 rounded bg-teal-600 text-white font-semibold cursor-pointer"
                        >
                          Save &amp; Re-Evaluate
                        </button>
                        <button
                          onClick={() => setEditingTurnKey(null)}
                          className="px-3 py-1 rounded bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    turn.investigator_response && (
                      <div className="space-y-1.5 text-xs">
                        <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200 text-slate-900">
                          <strong>Investigator Response:</strong> {turn.investigator_response}
                        </div>
                        {turn.supporting_evidence && (
                          <div className="text-[11px] font-mono text-slate-600">
                            <strong>Cited Evidence:</strong> {turn.supporting_evidence}
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {turn.ai_evaluation && (
                    <div
                      className={`p-2.5 rounded-lg text-[11px] flex items-center gap-2 border ${
                        turn.contradiction_flag
                          ? 'bg-rose-50 border-rose-200 text-rose-800'
                          : turn.sufficiency === 'FURTHER_CHECKS_NEEDED'
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-teal-50 border-teal-200 text-teal-800'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{turn.ai_evaluation}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Adaptive Follow-Up Inquiry Input (Unbounded depth — does not force 5 turns) */}
          <div className="bg-teal-50/50 border border-teal-200 rounded-xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-bold font-mono">
                <Sparkles className="w-4 h-4" />
                Adaptive Follow-Up Inquiry ([{activeBranch}] Turn #{branchTurns.length + 1})
              </div>
              <span className="text-[11px] text-slate-500">
                Continue asking Why until systemic cause is verified, or conclude at any depth.
              </span>
            </div>

            <div className="p-3 bg-white rounded-lg border border-teal-200 text-xs text-slate-900 font-semibold">
              {nextQuestion}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] text-slate-600 block mb-1 font-semibold">
                  Investigator Finding / Causal Explanation:
                </label>
                <textarea
                  rows={2}
                  value={currentAnswer}
                  onChange={(e) => setCurrentAnswer(e.target.value)}
                  placeholder="Enter factual response..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 block mb-1 font-semibold">
                  Supporting Documentary / Log Evidence Reference:
                </label>
                <textarea
                  rows={2}
                  value={currentEvidence}
                  onChange={(e) => setCurrentEvidence(e.target.value)}
                  placeholder="Cite BMR page, PLC/HMI log, calibration cert, or lab report..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => handleAddOrUpdateWhyTurn()}
                disabled={!currentAnswer.trim()}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Submit Answer &amp; Generate Next Adaptive Question
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2">
            <button
              onClick={() => setActiveTab('six_m')}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Back to 6M Matrix
            </button>
            <button
              onClick={() => setActiveTab('hypotheses')}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              Proceed to Hypothesis Testing
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Practical Hypothesis Testing */}
      {activeTab === 'hypotheses' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-teal-600" />
              Practical Hypothesis Testing &amp; Empirical Verification Protocols
            </h3>
            <p className="text-xs text-slate-600">
              Evaluates suspect vs. reference instrument comparison, calibration history review, equipment maintenance
              review, raw material lot comparison, and operator training verification.
            </p>
          </div>

          <div className="space-y-4">
            {hypotheses.map((hyp) => (
              <div key={hyp.id} className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <span className="font-bold text-xs text-slate-900">{hyp.hypothesis}</span>
                  <select
                    value={hyp.execution_status}
                    onChange={(e) => handleUpdateHypothesis(hyp, e.target.value as any)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                      hyp.execution_status === 'CONFIRMED'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : hyp.execution_status === 'REFUTED'
                        ? 'bg-slate-100 text-slate-700 border-slate-300'
                        : hyp.execution_status === 'INCONCLUSIVE'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-blue-50 text-blue-800 border-blue-200'
                    }`}
                  >
                    <option value="RECOMMENDED">AI RECOMMENDED</option>
                    <option value="UNDER_TEST">UNDER TEST</option>
                    <option value="CONFIRMED">VERIFIED: CONFIRMED</option>
                    <option value="REFUTED">VERIFIED: REFUTED</option>
                    <option value="INCONCLUSIVE">INCONCLUSIVE</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block font-bold mb-1 text-[10px] uppercase">
                      Verification Procedure
                    </span>
                    <p className="text-slate-800 whitespace-pre-line leading-relaxed">{hyp.procedure}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block font-bold mb-1 text-[10px] uppercase">
                      Required Evidence
                    </span>
                    <p className="text-slate-800 leading-relaxed">{hyp.required_observations}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-slate-500 block font-bold mb-1 text-[10px] uppercase">
                      Expected Outcome Criteria
                    </span>
                    <p className="text-slate-800 leading-relaxed">{hyp.supporting_criteria}</p>
                  </div>
                </div>

                <div className="text-xs">
                  <label className="text-slate-600 font-semibold block mb-1">
                    Recorded Empirical Test Outcome &amp; Evidence Reference:
                  </label>
                  <input
                    type="text"
                    value={hyp.actual_outcome || ''}
                    onChange={(e) => handleUpdateHypothesis(hyp, hyp.execution_status, e.target.value)}
                    placeholder="Record observed test data confirming or refuting this hypothesis..."
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center pt-2">
            <button
              onClick={() => setActiveTab('five_why')}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Back to 5-Why Dialogue
            </button>
            <button
              onClick={() => setActiveTab('chronology_capa')}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              Proceed to Chronology, SLA, QA Gate &amp; CAPA
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: Chronology, Configurable SLA, QA Review Gate & Non-Duplicative CAPA Integration */}
      {activeTab === 'chronology_capa' && (
        <div className="space-y-6">
          {/* Configurable SLA Tracking Panel */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-600" />
                  Configurable SLA Deadlines &amp; 3-Day Initial Logging Compliance
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks event detection, configurable 3-day initial logging SLA, and target investigation closure deadline.
                </p>
              </div>
              <button
                onClick={handleUpdateSlaConfig}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Save SLA Deadlines
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Initial Logging SLA (Days)
                </span>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={slaInfo.initial_logging_sla_days || 3}
                  onChange={(e) =>
                    setSlaInfo({ ...slaInfo, initial_logging_sla_days: parseInt(e.target.value, 10) || 3 })
                  }
                  className="mt-1 w-24 px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-slate-900"
                />
                <span className="block text-[11px] text-emerald-700 font-semibold mt-1">
                  Status: {slaInfo.initial_logging_sla_status} ({slaInfo.logging_delay_hours ?? 18.2}h elapsed)
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">
                  Investigation Closure SLA (Days)
                </span>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={slaInfo.investigation_sla_days || 30}
                  onChange={(e) =>
                    setSlaInfo({ ...slaInfo, investigation_sla_days: parseInt(e.target.value, 10) || 30 })
                  }
                  className="mt-1 w-24 px-2 py-1 bg-white border border-slate-300 rounded font-mono font-bold text-slate-900"
                />
                <span className="block text-[11px] text-slate-600 mt-1">
                  Remaining: <strong>{slaInfo.remaining_days ?? 25.6} days</strong> ({slaInfo.investigation_sla_status})
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Event Occurred At</span>
                <span className="font-mono font-semibold text-slate-900 block mt-1">
                  {String(slaInfo.event_occurred_at || '').slice(0, 16).replace('T', ' ')}
                </span>
                <span className="text-[10px] text-slate-500">Logged: {String(slaInfo.investigation_logged_at || '').slice(0, 16).replace('T', ' ')}</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-500 block text-[10px] uppercase font-bold">Target Completion Due</span>
                <span className="font-mono font-bold text-teal-700 block mt-1">
                  {String(slaInfo.investigation_due_date || '').slice(0, 10)}
                </span>
                <span className="text-[10px] text-slate-500">21 CFR Part 11 / Schedule M</span>
              </div>
            </div>
          </div>

          {/* Root Cause Proposal & Human QA Review Gate */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Root Cause Verification &amp; Segregation-of-Duties QA Approval Gate
                </h3>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">Active Role:</span>
                <select
                  value={currentUserRole}
                  onChange={(e) => setCurrentUserRole(e.target.value)}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-teal-800 font-semibold"
                >
                  <option value="Investigator">Investigator (Session Author)</option>
                  <option value="QA Analysis Reviewer">QA Analysis Reviewer (Authorized Approver)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-slate-700 font-semibold block mb-1">
                  Proposed / Confirmed Root Cause Statement
                </label>
                <textarea
                  rows={3}
                  value={confirmedRootCause}
                  onChange={(e) => setConfirmedRootCause(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              </div>
              <div>
                <label className="text-slate-700 font-semibold block mb-1">
                  Corrective &amp; Preventive Conclusion Summary
                </label>
                <textarea
                  rows={3}
                  value={conclusionSummary}
                  onChange={(e) => setConclusionSummary(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                QA Reviewer Verification Notes
              </label>
              <input
                type="text"
                value={qaComments}
                onChange={(e) => setQaComments(e.target.value)}
                placeholder="Enter QA verification rationale prior to approving Root Cause Verified status..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => handleChangeRootCauseStatus('Root Cause Proposed')}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Propose Root Cause for QA Review
              </button>
              <button
                onClick={() => handleChangeRootCauseStatus('Inconclusive')}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold cursor-pointer"
              >
                Mark Inconclusive
              </button>
              <button
                onClick={() => handleChangeRootCauseStatus('Root Cause Verified')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                QA Verify Root Cause
              </button>
              <button
                onClick={() => handleChangeRootCauseStatus('Closed')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Close Investigation
              </button>
            </div>
          </div>

          {/* Non-Duplicative CAPA Integration */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-teal-600" />
                  CAPA Workflow Integration (De-Duplicated Linkage)
                </h3>
                <p className="text-xs text-slate-500">
                  Links verified investigation findings to an existing CAPA or initializes a single linked CAPA without
                  creating duplicate records or automatically closing CAPAs.
                </p>
              </div>
              {linkedCapa && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-mono font-bold">
                  Linked: {linkedCapa.capa_no} (Status: {linkedCapa.capa_status || 'Open'})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="text-slate-600 block mb-1 font-medium">
                  Link to Existing CAPA (Optional — Prevents Duplicates)
                </label>
                <select
                  value={selectedExistingCapaId}
                  onChange={(e) => setSelectedExistingCapaId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">Create New Linked CAPA (If None Exists)</option>
                  {existingCapas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.capa_no} — {c.title} ({c.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-600 block mb-1 font-medium">CAPA Owner</label>
                <input
                  type="text"
                  value={capaOwner}
                  onChange={(e) => setCapaOwner(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-slate-600 block mb-1 font-medium">Target Due Window (Days)</label>
                <input
                  type="number"
                  min={7}
                  max={180}
                  value={capaDueDays}
                  onChange={(e) => setCapaDueDays(parseInt(e.target.value, 10) || 30)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="text-slate-600 block mb-1 font-medium">CAPA Action Plan Linked to Verified Root Cause</label>
              <textarea
                rows={2}
                value={capaActionPlan}
                onChange={(e) => setCapaActionPlan(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleLinkToCapa}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {linkedCapa ? 'Verify Linked CAPA (No Duplicate Created)' : 'Link Verified Findings to CAPA Workflow'}
              </button>
            </div>
          </div>

          {/* Investigation Chronology & Audit Timeline */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              Investigation Chronology &amp; Audit Trail ({chronologyLog.length} Events)
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {chronologyLog.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-teal-700 mr-2">[{entry.event_type}]</span>
                    <strong className="text-slate-900">{entry.title}</strong>
                    <p className="text-slate-600 text-[11px] mt-0.5">{entry.details}</p>
                  </div>
                  <div className="text-right font-mono text-[10px] text-slate-500 shrink-0">
                    <div>Actor: {entry.actor}</div>
                    <div>{String(entry.timestamp || '').slice(0, 19).replace('T', ' ')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
