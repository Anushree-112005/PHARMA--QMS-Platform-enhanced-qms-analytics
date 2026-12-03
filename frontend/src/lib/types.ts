export interface AgentRecommendation {
  id: string;
  run_id?: string;
  agent_name?: string;
  title: string;
  category: string;
  proposed_action?: string;
  hypothesis_rank?: number;
  confidence: number;
  cited_evidence_ids?: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  human_decision_by?: string;
  human_decision_reason?: string;
  decided_at?: string;
  created_at?: string;
}

export interface SystemEventItem {
  id: string;
  module: string;
  event_type: string;
  title: string;
  description: string;
  severity: string;
  timestamp: string;
  payload: Record<string, any>;
}

export interface QualityEventItem {
  id: string;
  event_no: string;
  title: string;
  event_type: string;
  source: string;
  severity: 'Critical' | 'Major' | 'Minor';
  status: 'Triage' | 'Open' | 'Under Investigation' | 'CAPA In Progress' | 'Pending Effectiveness' | 'Closed';
  department: string;
  site_name: string;
  product_name?: string;
  batch_no?: string;
  lot_no?: string;
  equipment_name?: string;
  reported_date: string;
  target_due_date: string;
  original_due_date: string;
  closed_date?: string;
  triage_assessment?: string;
  immediate_containment?: string;
  owner: string;
  is_overdue: boolean;
  extension_count: number;
  linked_deviation_id?: string;
  linked_investigation_id?: string;
  linked_rca_id?: string;
  linked_capa_id?: string;
  linked_change_id?: string;
  created_at?: string;
}

export interface InvestigationItem {
  id: string;
  investigation_no: string;
  event_id?: string;
  deviation_id?: string;
  title: string;
  investigation_type: string;
  status: string;
  lead_investigator: string;
  department: string;
  assigned_date: string;
  due_date: string;
  original_due_date: string;
  closed_date?: string;
  test_parameter?: string;
  initial_result?: string;
  specification_limits?: string;
  retest_results?: string[];
  lab_error_identified: boolean;
  lab_error_details?: string;
  manufacturing_hypothesis?: string;
  findings_summary?: string;
  lot_disposition: string;
  is_overdue: boolean;
  extension_count: number;
  linked_rca_id?: string;
  linked_capa_id?: string;
  created_at?: string;
}

export interface RCARecordItem {
  id: string;
  rca_no: string;
  investigation_id?: string;
  deviation_id?: string;
  event_id?: string;
  title: string;
  methodology: string;
  status: string;
  primary_category: string;
  root_cause_statement: string;
  contributing_factors: string[];
  five_whys_data: Record<string, string>;
  fishbone_data: Record<string, string[]>;
  lead_analyst: string;
  target_completion_date: string;
  completed_date?: string;
  approved_by?: string;
  linked_capa_id?: string;
  created_at?: string;
}

export interface CAPAItem {
  id: string;
  capa_no: string;
  deviation_id?: string;
  category: string;
  status: string;
  action_plan: string;
  owner: string;
  due_date: string;
  effectiveness_check?: string;
  created_at?: string;
}

export interface ChangeControlItem {
  id: string;
  change_no: string;
  title: string;
  classification: 'Minor' | 'Major' | 'Critical';
  change_type: string;
  status: string;
  department: string;
  initiator: string;
  proposed_date: string;
  target_completion_date: string;
  original_due_date: string;
  actual_completion_date?: string;
  description_of_change: string;
  justification: string;
  impact_assessment: Record<string, any>;
  regulatory_filing_type: string;
  is_overdue: boolean;
  extension_count: number;
  linked_capa_id?: string;
  linked_event_id?: string;
  created_at?: string;
}

export interface EffectivenessCheckItem {
  id: string;
  check_no: string;
  capa_id: string;
  capa_no: string;
  title: string;
  scheduled_interval_days: number;
  scheduled_date: string;
  completed_date?: string;
  criteria: string;
  check_method: string;
  status: 'Scheduled' | 'In Progress' | 'Effective' | 'Ineffective';
  evaluator: string;
  evidence_summary?: string;
  recurrence_observed: boolean;
  failure_reason?: string;
  follow_up_action_triggered: boolean;
  follow_up_capa_id?: string;
  created_at?: string;
}

export interface ExtensionRequestItem {
  id: string;
  extension_no: string;
  record_type: string;
  record_id: string;
  record_no: string;
  original_due_date: string;
  current_due_date: string;
  requested_due_date: string;
  extension_days: number;
  justification_category: string;
  detailed_reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requested_by: string;
  reviewed_by?: string;
  reviewed_at?: string;
  review_comments?: string;
  created_at?: string;
}

export interface QbDRecordItem {
  id: string;
  qbd_no: string;
  product_name: string;
  product_code: string;
  ich_guideline: string;
  guideline_section: string;
  cqa_name: string;
  cpp_name: string;
  proven_acceptable_range: string;
  design_space_limits: string;
  control_strategy: string;
  risk_assessment_method: string;
  severity_score: number;
  occurrence_score: number;
  detection_score: number;
  rpn_score: number;
  status: 'VALIDATED' | 'REVIEW_REQUIRED' | 'UNDER_EVALUATION';
  created_at?: string;
}

export interface AnalysisSessionItem {
  id: string;
  session_code: string;
  title: string;
  status: string;
  version: number;
  spec_document_id?: string;
  summary_metrics?: Record<string, any>;
  notes?: string;
  completed_at?: string;
  created_at?: string;
}

export interface SpecDocumentLibraryItem {
  approval_status?: string;
  approved_by?: string;
  id: string;
  document_name: string;
  filename: string;
  category: string;
  product_name: string;
  version: number;
  file_type: string;
  file_size_bytes: number;
  extraction_status: 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'UNREADABLE' | 'FAILED';
  error_message?: string;
  total_pages: number;
  total_requirements: number;
  uploaded_by: string;
  created_at: string;
  updated_at?: string;
  is_archived: boolean;
  has_file: boolean;
}

export interface SpecRequirementItem {
  id: string;
  req_code: string;
  clause_ref: string;
  parameter: string;
  spec_text: string;
  expected_value?: string;
  unit?: string;
  operator?: string;
  location?: string;
  uncertainty_flag: boolean;
  uncertainty_reason?: string;
}

export interface VariantFindingItem {
  id: string;
  session_id: string;
  input_doc_name: string;
  req_code: string;
  clause_ref: string;
  spec_text: string;
  input_location?: string;
  observed_text?: string;
  expected_value?: string;
  observed_value?: string;
  status?: 'PASS' | 'FAIL' | 'REVIEW' | 'MISSING' | 'INCONCLUSIVE' | 'ADDITIONAL';
  finding_category: 'Match' | 'Variation' | 'Missing requirement' | 'Additional content' | 'Conflicting statement' | 'Partial match' | 'Unable to determine';
  difference_explanation?: string;
  supporting_evidence?: string;
  confidence_score: number;
  review_status: 'Pending Review' | 'Confirmed' | 'Rejected' | 'Under Review';
  review_comments?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  linked_event_id?: string;
  created_at?: string;
}

