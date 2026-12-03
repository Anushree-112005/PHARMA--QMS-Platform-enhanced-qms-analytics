from datetime import datetime, date, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.app.models.base import BaseModel

class QualityEvent(BaseModel):
    """
    Unified Quality Event Register (Module 2).
    Central triage and intake register for Deviations, OOS, Complaints, Audit Findings, and Excursions.
    """
    __tablename__ = "quality_events"

    event_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    event_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # Deviation, OOS, Complaint, Audit Finding, Excursion, Calibration Failure
    source: Mapped[str] = mapped_column(String(100), default="Manufacturing Line")  # Manufacturing Line, QC Lab, Customer Complaint, Regulatory Inspection, Internal Audit
    severity: Mapped[str] = mapped_column(String(20), default="Major", index=True)  # Critical, Major, Minor
    status: Mapped[str] = mapped_column(String(50), default="Triage", index=True)  # Triage, Open, Under Investigation, CAPA In Progress, Pending Effectiveness, Closed
    department: Mapped[str] = mapped_column(String(100), default="Production")  # Production, Quality Control, Quality Assurance, Packaging, Facilities, Supply Chain
    site_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default=None)
    product_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    batch_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    lot_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    equipment_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    reported_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    target_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    original_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    closed_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    triage_assessment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    immediate_containment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    owner: Mapped[str] = mapped_column(String(100), default="Quality Lead")
    
    is_overdue: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    extension_count: Mapped[int] = mapped_column(Integer, default=0)
    
    # Explicit downstream linkage
    linked_measurement_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    sample_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    test_method: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sop_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    initial_result: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    specification_limits: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    linked_deviation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_investigation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_rca_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_change_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class Investigation(BaseModel):
    """
    Investigations and OOS Management (Module 4).
    Supports Phase I Laboratory Investigation and Phase II Manufacturing Investigation.
    """
    __tablename__ = "investigations"

    investigation_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    deviation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    investigation_type: Mapped[str] = mapped_column(String(50), default="Phase II Manufacturing", index=True)  # Phase I Laboratory, Phase II Manufacturing, Comprehensive Cross-Functional
    status: Mapped[str] = mapped_column(String(50), default="In Progress", index=True)  # Assigned, In Progress, Under QA Review, Approved, Closed
    lead_investigator: Mapped[str] = mapped_column(String(100), default="Senior QA Investigator")
    department: Mapped[str] = mapped_column(String(100), default="Quality Assurance")
    assigned_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    original_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    closed_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    measurement_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    product_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    batch_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    batch_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    sample_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sample_details: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    sop_document_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    sop_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sop_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    equipment_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    equipment_calibration_records: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    test_parameter: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    initial_result: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    specification_limits: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    retest_results: Mapped[List[str]] = mapped_column(JSON, default=list)
    lab_error_identified: Mapped[bool] = mapped_column(Boolean, default=False)
    lab_error_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Structured investigation sections
    incident_timeline: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    physical_inspection_status: Mapped[str] = mapped_column(String(50), default="PENDING")  # REQUIRED, PENDING, COMPLETED, NOT_APPLICABLE
    physical_inspection_justification: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    physical_inspection_findings: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    physical_inspection_recorded_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    physical_inspection_recorded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    interviews_and_statements: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    lab_investigation_findings: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict)
    equipment_calibration_checks: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict)
    mfg_batch_record_checks: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict)
    supporting_evidence: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    conclusion_and_reviewer_comments: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict)

    manufacturing_hypothesis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    findings_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    lot_disposition: Mapped[str] = mapped_column(String(50), default="Quarantine")  # Quarantine, Release, Reject, Rework, Not Applicable
    
    is_overdue: Mapped[bool] = mapped_column(Boolean, default=False)
    extension_count: Mapped[int] = mapped_column(Integer, default=0)
    linked_rca_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class RCARecord(BaseModel):
    """
    Root Cause Analysis (Module 5).
    Includes 5-Whys, Fishbone / Ishikawa (6M), Fault Tree, and categorization.
    """
    __tablename__ = "rca_records"

    rca_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    investigation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    deviation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    methodology: Mapped[str] = mapped_column(String(50), default="5-Whys", index=True)  # 5-Whys, Fishbone (6M), Fault Tree, Barrier Analysis
    status: Mapped[str] = mapped_column(String(50), default="Under Review", index=True)  # Draft, Under Review, Completed, Approved
    primary_category: Mapped[str] = mapped_column(String(50), default="Machine / Equipment", index=True)  # Man / Personnel, Machine / Equipment, Material, Method / Procedure, Measurement, Milieu / Environment
    
    root_cause_statement: Mapped[str] = mapped_column(Text, nullable=False)
    contributing_factors: Mapped[List[str]] = mapped_column(JSON, default=list)
    five_whys_data: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)  # {"why_1": "...", "why_2": "...", "why_3": "...", "why_4": "...", "why_5": "..."}
    fishbone_data: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)  # {"man": [...], "machine": [...], "material": [...], "method": [...], "measurement": [...], "milieu": [...]}
    
    lead_analyst: Mapped[str] = mapped_column(String(100), default="RCA Facilitator")
    target_completion_date: Mapped[date] = mapped_column(Date, nullable=False)
    completed_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    approved_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class ChangeControl(BaseModel):
    """
    Change Control Management (Module 7).
    Covers minor, major, critical changes across equipment, process, analytical, facility, and documentation.
    """
    __tablename__ = "change_controls"

    change_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    classification: Mapped[str] = mapped_column(String(20), default="Major", index=True)  # Minor, Major, Critical
    change_type: Mapped[str] = mapped_column(String(50), default="Equipment", index=True)  # Process, Equipment, Analytical Method, Facility, SOP / Documentation, Packaging / Material
    status: Mapped[str] = mapped_column(String(50), default="Impact Assessment", index=True)  # Initiated, Impact Assessment, Approved, In Implementation, Verification, Closed, Rejected
    department: Mapped[str] = mapped_column(String(100), default="Engineering")
    initiator: Mapped[str] = mapped_column(String(100), default="Process Engineer")
    proposed_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    target_completion_date: Mapped[date] = mapped_column(Date, nullable=False)
    original_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    actual_completion_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    description_of_change: Mapped[str] = mapped_column(Text, nullable=False)
    justification: Mapped[str] = mapped_column(Text, nullable=False)
    
    impact_assessment: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)  # {"regulatory_impact": "None|CBE-30|PAS", "validation_required": true, "gmp_risk": "Low"}
    regulatory_filing_type: Mapped[str] = mapped_column(String(50), default="None")  # None, Annual Report, CBE-30, Prior Approval Supplement (PAS)
    
    is_overdue: Mapped[bool] = mapped_column(Boolean, default=False)
    extension_count: Mapped[int] = mapped_column(Integer, default=0)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class EffectivenessCheck(BaseModel):
    """
    SLA, Extensions, and Effectiveness Monitoring (Modules 5 & 11).
    Tracks planned post-closure CAPA verification with robust failure triggers.
    """
    __tablename__ = "effectiveness_checks"

    check_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    capa_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    capa_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    scheduled_interval_days: Mapped[int] = mapped_column(Integer, default=90)  # 30, 60, 90, 180
    scheduled_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    completed_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    criteria: Mapped[str] = mapped_column(Text, nullable=False)
    check_method: Mapped[str] = mapped_column(String(100), default="Zero Recurrence Over 90 Days")  # Statistical Cpk Evaluation, Zero Recurrence Over 90 Days, Documentation Audit, Operator Retraining Assessment
    status: Mapped[str] = mapped_column(String(50), default="Scheduled", index=True)  # Scheduled, In Progress, Effective, Ineffective
    evaluator: Mapped[str] = mapped_column(String(100), default="QA Specialist")
    
    evidence_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recurrence_observed: Mapped[bool] = mapped_column(Boolean, default=False)
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    follow_up_action_triggered: Mapped[bool] = mapped_column(Boolean, default=False)
    follow_up_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class ExtensionRequest(BaseModel):
    """
    Formal Due Date Extension Requests & Approvals (Module 11).
    Audit-trailed SLA extension management with QA review.
    """
    __tablename__ = "extension_requests"

    extension_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    record_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # QualityEvent, Deviation, Investigation, CAPA, ChangeControl
    record_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    record_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    
    original_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    current_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    requested_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    extension_days: Mapped[int] = mapped_column(Integer, default=15)
    
    justification_category: Mapped[str] = mapped_column(String(100), default="Awaiting Third-Party Lab Results")  # Awaiting Third-Party Lab Results, Vendor Component Lead Time, Extended Stability Pulls, Resource Constraints
    detailed_reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="PENDING", index=True)  # PENDING, APPROVED, REJECTED
    
    requested_by: Mapped[str] = mapped_column(String(100), default="Lead Investigator")
    reviewed_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    review_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class QbDRecord(BaseModel):
    """
    Quality by Design (QbD) and ICH Guideline References (Module 8).
    Connects products, CQAs, CPPs, Design Space limits, and ICH Q8–Q12 matrices.
    """
    __tablename__ = "qbd_records"

    qbd_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    product_code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    ich_guideline: Mapped[str] = mapped_column(String(50), default="ICH Q8(R2)", index=True)  # ICH Q8(R2), ICH Q9(R1), ICH Q10, ICH Q11, ICH Q12
    guideline_section: Mapped[str] = mapped_column(String(100), default="2.4 Design Space")
    
    cqa_name: Mapped[str] = mapped_column(String(100), nullable=False)
    cpp_name: Mapped[str] = mapped_column(String(100), nullable=False)
    proven_acceptable_range: Mapped[str] = mapped_column(String(100), nullable=False)
    design_space_limits: Mapped[str] = mapped_column(String(100), nullable=False)
    control_strategy: Mapped[str] = mapped_column(Text, nullable=False)
    
    risk_assessment_method: Mapped[str] = mapped_column(String(50), default="FMEA")  # FMEA, Risk Ranking Matrix, Ishikawa
    severity_score: Mapped[int] = mapped_column(Integer, default=7)  # 1 - 10
    occurrence_score: Mapped[int] = mapped_column(Integer, default=3)  # 1 - 10
    detection_score: Mapped[int] = mapped_column(Integer, default=2)  # 1 - 10
    rpn_score: Mapped[int] = mapped_column(Integer, default=42)  # S * O * D
    status: Mapped[str] = mapped_column(String(50), default="VALIDATED", index=True)  # VALIDATED, REVIEW_REQUIRED, UNDER_EVALUATION


class SystemTaxonomy(BaseModel):
    """
    Controlled Master Taxonomy and System Configuration.
    Supports dynamic departments, event types, regulatory classifications (CDSCO, Revised Schedule M, IP, WHO, USFDA),
    facilities, and products with 21 CFR Part 11 and Schedule M audit governance.
    """
    __tablename__ = "system_taxonomies"

    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # department, event_type, severity, site, product, regulatory_standard
    key: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    regulatory_framework: Mapped[Optional[str]] = mapped_column(String(100), default="CDSCO / Revised Schedule M")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    metadata_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

