from datetime import datetime, date, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class BMRReviewRecord(BaseModel):
    """
    Executed Batch Manufacturing Record (BMR) & Process Review.
    Captures executed batch checklist, process parameters (pH, DO, OD, on-column load/density),
    discrepancies, and reviewer-to-department comments and signoff.
    """
    __tablename__ = "bmr_review_records"

    review_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    batch_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False)
    reviewer: Mapped[str] = mapped_column(String(100), default="QA Process Reviewer")
    status: Mapped[str] = mapped_column(String(50), default="PENDING", index=True)  # PENDING, IN_REVIEW, QUERIES_RAISED, APPROVED, REJECTED
    review_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    process_parameters: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    discrepancies: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    department_responses: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    qa_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    signoff_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    signed_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class AnalyticalReviewRecord(BaseModel):
    """
    Analytical Raw Data Sheet (RDS) and STP Review.
    Verifies STP adherence, raw data sheets, system suitability, and out-of-trend statistical checks.
    """
    __tablename__ = "analytical_review_records"

    review_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    measurement_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    sample_id: Mapped[str] = mapped_column(String(100), nullable=False)
    test_parameter: Mapped[str] = mapped_column(String(100), nullable=False)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    stp_number: Mapped[str] = mapped_column(String(100), default="STP-PCM-001")
    analyst: Mapped[str] = mapped_column(String(100), default="qc_analyst")
    reviewer: Mapped[str] = mapped_column(String(100), default="qc_reviewer")
    status: Mapped[str] = mapped_column(String(50), default="PENDING", index=True)  # PENDING, VERIFIED, OOT_FLAGGED, APPROVED, REJECTED
    
    raw_data_sheet_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    system_suitability_pass: Mapped[bool] = mapped_column(Boolean, default=True)
    oot_rule_triggered: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    review_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class ControlledDocument(BaseModel):
    """
    Document Control Lifecycle Management (Draft -> Review -> Effective -> Superseded -> Obsolete).
    """
    __tablename__ = "controlled_documents"

    doc_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(50), default="SOP", index=True)  # SOP, STP, BMR, Protocol, Policy, Specification
    department: Mapped[str] = mapped_column(String(100), default="Quality Assurance")
    version: Mapped[str] = mapped_column(String(20), default="v1.0")
    status: Mapped[str] = mapped_column(String(50), default="Effective", index=True)  # Draft, Under Review, Approved, Effective, Superseded, Obsolete
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    periodic_review_due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    author: Mapped[str] = mapped_column(String(100), default="Document Controller")
    approver: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    file_path: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class TrainingRecord(BaseModel):
    """
    Employee & Role-Based Training Matrix and Document Training Records.
    """
    __tablename__ = "training_records"

    training_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    trainee_name: Mapped[str] = mapped_column(String(100), nullable=False)
    user_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(100), default="Production")
    role: Mapped[str] = mapped_column(String(100), default="Operator")
    doc_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    doc_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    doc_version: Mapped[str] = mapped_column(String(20), default="v1.0")
    training_type: Mapped[str] = mapped_column(String(50), default="Read & Understand")  # Read & Understand, Classroom, Practical Hands-On, SOP Refresher
    assigned_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    completion_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="PENDING", index=True)  # PENDING, COMPLETED, OVERDUE, WAIVED
    assessment_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    verified_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class AuditRecord(BaseModel):
    """
    Internal, Supplier, and Regulatory Audits / Inspections.
    """
    __tablename__ = "audit_records"

    audit_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    audit_type: Mapped[str] = mapped_column(String(50), default="Internal QMS", index=True)  # Internal QMS, Supplier / Vendor, Regulatory Inspection (CDSCO / USFDA / WHO)
    scope: Mapped[str] = mapped_column(Text, nullable=False)
    lead_auditor: Mapped[str] = mapped_column(String(100), default="Lead Quality Auditor")
    auditee_department: Mapped[str] = mapped_column(String(100), default="Quality Assurance")
    scheduled_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    scheduled_end_date: Mapped[date] = mapped_column(Date, nullable=False)
    actual_end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Scheduled", index=True)  # Scheduled, In Progress, Audit Completed, Report Issued, Closed
    observations_summary: Mapped[Dict[str, Any]] = mapped_column(JSON, default=lambda: {"critical": 0, "major": 0, "minor": 0})
    observations: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    linked_capa_ids: Mapped[List[str]] = mapped_column(JSON, default=list)


class SupplierEvaluation(BaseModel):
    """
    Supplier Qualification, Quality Agreements, and Scorecards.
    """
    __tablename__ = "supplier_evaluations"

    supplier_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(50), default="API Manufacturer")  # API Manufacturer, Excipient Supplier, Primary Packaging, Secondary Packaging, Testing Lab
    qualification_status: Mapped[str] = mapped_column(String(50), default="QUALIFIED", index=True)  # QUALIFIED, CONDITIONAL, DISQUALIFIED, UNDER_EVALUATION
    quality_agreement_status: Mapped[str] = mapped_column(String(50), default="Active")  # Active, Expired, Under Revision, Missing
    risk_score: Mapped[float] = mapped_column(Float, default=15.0)
    quality_rating: Mapped[str] = mapped_column(String(50), default="Grade A")  # Grade A, Grade B, Grade C, Grade D
    audit_frequency_months: Mapped[int] = mapped_column(Integer, default=24)
    last_audit_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    next_audit_due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class MarketComplaint(BaseModel):
    """
    Customer & Market Quality Complaints and Health Hazard Evaluation.
    """
    __tablename__ = "market_complaints"

    complaint_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    batch_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    complainant: Mapped[str] = mapped_column(String(100), nullable=False)
    complainant_type: Mapped[str] = mapped_column(String(50), default="Hospital / Pharmacy")  # Hospital / Pharmacy, Patient, Distributor, Regulatory Authority
    defect_category: Mapped[str] = mapped_column(String(50), default="Physical Defect")  # Physical Defect, Packaging/Labeling, Efficacy/Potency, Foreign Matter, Adverse Drug Reaction
    severity: Mapped[str] = mapped_column(String(20), default="Major", index=True)  # Critical, Major, Minor
    received_date: Mapped[date] = mapped_column(Date, nullable=False)
    investigation_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="Open", index=True)  # Open, Under Investigation, Root Cause Identified, CAPA In Progress, Closed
    health_hazard_risk: Mapped[str] = mapped_column(String(50), default="Low")  # Class I, Class II, Class III, Low
    recall_recommended: Mapped[bool] = mapped_column(Boolean, default=False)
    linked_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_investigation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class RecallRecord(BaseModel):
    """
    Product Recall / Mock Recall Execution and Reconciliation.
    """
    __tablename__ = "recall_records"

    recall_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    complaint_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    batch_numbers: Mapped[List[str]] = mapped_column(JSON, default=list)
    recall_classification: Mapped[str] = mapped_column(String(50), default="Class II")  # Class I, Class II, Class III, Mock Recall
    initiated_date: Mapped[date] = mapped_column(Date, nullable=False)
    target_completion_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="Initiated", index=True)  # Initiated, Consignee Notified, Quarantine in Progress, Reconciliation, Regulatory Closed
    units_distributed: Mapped[float] = mapped_column(Float, default=100000.0)
    units_recovered: Mapped[float] = mapped_column(Float, default=0.0)
    recovery_percentage: Mapped[float] = mapped_column(Float, default=0.0)
    closure_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class RiskAssessmentFMEA(BaseModel):
    """
    Quality Risk Management (ICH Q9 / FMEA).
    Tracks failure modes, severity, occurrence, detectability, initial RPN vs residual RPN.
    """
    __tablename__ = "risk_assessments_fmea"

    risk_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    process_or_system: Mapped[str] = mapped_column(String(100), nullable=False)
    methodology: Mapped[str] = mapped_column(String(50), default="ICH Q9 / FMEA", index=True)  # ICH Q9 / FMEA, HACCP, HAZOP, Risk Matrix
    failure_mode: Mapped[str] = mapped_column(String(255), nullable=False)
    potential_effect: Mapped[str] = mapped_column(Text, nullable=False)
    initial_severity: Mapped[int] = mapped_column(Integer, default=8)  # 1 - 10
    initial_occurrence: Mapped[int] = mapped_column(Integer, default=5)  # 1 - 10
    initial_detection: Mapped[int] = mapped_column(Integer, default=4)  # 1 - 10
    initial_rpn: Mapped[int] = mapped_column(Integer, default=160)  # S * O * D
    risk_mitigation_plan: Mapped[str] = mapped_column(Text, nullable=False)
    residual_severity: Mapped[int] = mapped_column(Integer, default=4)
    residual_occurrence: Mapped[int] = mapped_column(Integer, default=2)
    residual_detection: Mapped[int] = mapped_column(Integer, default=2)
    residual_rpn: Mapped[int] = mapped_column(Integer, default=16)
    status: Mapped[str] = mapped_column(String(50), default="APPROVED", index=True)  # DRAFT, UNDER_REVIEW, APPROVED, MITIGATION_IN_PROGRESS
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    assessed_by: Mapped[str] = mapped_column(String(100), default="Risk Facilitator")
    approved_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class ValidationRecord(BaseModel):
    """
    Validation Master Plan (VMP), IQ/OQ/PQ, Process Validation, and CSV.
    """
    __tablename__ = "validation_records"

    val_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    validation_type: Mapped[str] = mapped_column(String(50), default="PQ", index=True)  # VMP, IQ, OQ, PQ, Process Validation, Cleaning Validation, CSV
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    system_or_equipment: Mapped[str] = mapped_column(String(100), nullable=False)
    protocol_number: Mapped[str] = mapped_column(String(100), nullable=False)
    execution_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    target_completion_date: Mapped[date] = mapped_column(Date, nullable=False)
    revalidation_due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Protocol Approved", index=True)  # Protocol Drafting, Protocol Approved, In Execution, Summary Report Approved, Revalidation Due
    lead_validator: Mapped[str] = mapped_column(String(100), default="Validation Lead")
    qa_approver: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    summary_findings: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class CalibrationActivity(BaseModel):
    """
    Calibration and Preventive Maintenance Tracking with OOT Impact Assessment.
    """
    __tablename__ = "calibration_activities"

    cal_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    equipment_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    equipment_name: Mapped[str] = mapped_column(String(100), nullable=False)
    equipment_code: Mapped[str] = mapped_column(String(50), nullable=False)
    calibrated_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    service_provider: Mapped[str] = mapped_column(String(100), default="Internal Metrology Lab")
    standard_traceability: Mapped[str] = mapped_column(String(100), default="NABL / NIST Traceable")
    as_found_status: Mapped[str] = mapped_column(String(50), default="Within Tolerance")  # Within Tolerance, Out of Tolerance (OOT)
    as_left_status: Mapped[str] = mapped_column(String(50), default="Calibrated")  # Calibrated, Adjusted & Calibrated, Out of Service
    oot_impact_assessment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Completed", index=True)  # Scheduled, In Progress, Completed, QA Verified


class StabilityStudy(BaseModel):
    """
    Stability Study Protocols, Storage Chambers, Time Points, and Testing Status.
    """
    __tablename__ = "stability_studies"

    study_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    product_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    study_type: Mapped[str] = mapped_column(String(50), default="Long Term (25°C/60% RH)", index=True)  # Long Term (25°C/60% RH), Intermediate (30°C/65% RH), Accelerated (40°C/75% RH)
    chamber_id: Mapped[str] = mapped_column(String(50), default="Chamber ST-02")
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    planned_duration_months: Mapped[int] = mapped_column(Integer, default=24)
    status: Mapped[str] = mapped_column(String(50), default="ACTIVE", index=True)  # PROTOCOL_APPROVED, ACTIVE, ON_HOLD, COMPLETED, OOS_DISCONTINUED
    protocol_no: Mapped[str] = mapped_column(String(100), default="PROT-STB-01")
    time_points: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    lead_analyst: Mapped[str] = mapped_column(String(100), default="Stability QC Lead")


class APQRReport(BaseModel):
    """
    Annual Product Quality Review (APQR / PQR) compilation.
    """
    __tablename__ = "apqr_reports"

    apqr_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False)
    reporting_year: Mapped[int] = mapped_column(Integer, default=2026, index=True)
    batches_reviewed_count: Mapped[int] = mapped_column(Integer, default=45)
    batches_released_count: Mapped[int] = mapped_column(Integer, default=44)
    batches_rejected_count: Mapped[int] = mapped_column(Integer, default=1)
    deviations_count: Mapped[int] = mapped_column(Integer, default=4)
    oos_count: Mapped[int] = mapped_column(Integer, default=1)
    changes_count: Mapped[int] = mapped_column(Integer, default=2)
    complaints_count: Mapped[int] = mapped_column(Integer, default=1)
    cpk_assay: Mapped[float] = mapped_column(Float, default=1.48)
    trend_evaluation: Mapped[str] = mapped_column(Text, default="Process stable and in statistical control.")
    conclusion: Mapped[str] = mapped_column(Text, default="Product quality standards maintained; validated shelf-life confirmed.")
    status: Mapped[str] = mapped_column(String(50), default="Approved", index=True)  # Draft, Under Review, Approved
    approved_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    approved_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)


class ManagementReviewMeeting(BaseModel):
    """
    Periodic Executive Quality Management Review (ICH Q10).
    """
    __tablename__ = "management_review_meetings"

    meeting_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    scheduled_date: Mapped[date] = mapped_column(Date, nullable=False)
    chairperson: Mapped[str] = mapped_column(String(100), default="Head of Quality Assurance")
    attendees: Mapped[List[str]] = mapped_column(JSON, default=list)
    agenda_items: Mapped[List[str]] = mapped_column(JSON, default=list)
    executive_decisions: Mapped[str] = mapped_column(Text, default="")
    action_items: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(50), default="Completed", index=True)  # Scheduled, In Progress, Completed, Actions Followup


class EnvironmentalReading(BaseModel):
    """
    Cleanroom Environmental and Utility Monitoring Points (Viable, Non-Viable, WFI, Gas).
    """
    __tablename__ = "environmental_readings"

    point_id: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    cleanroom_grade: Mapped[str] = mapped_column(String(50), default="Grade B", index=True)  # Grade A, Grade B, Grade C, Grade D, Utility Loop
    area_name: Mapped[str] = mapped_column(String(100), nullable=False)
    sampling_type: Mapped[str] = mapped_column(String(100), default="Non-Viable Particulate (>=0.5µm)")
    reading_value: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="counts/m3")
    alert_limit: Mapped[float] = mapped_column(Float, nullable=False)
    action_limit: Mapped[float] = mapped_column(Float, nullable=False)
    reading_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    status: Mapped[str] = mapped_column(String(50), default="NORMAL", index=True)  # NORMAL, ALERT_EXCURSION, ACTION_EXCURSION
    excursion_comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)


class DataIntegrityReview(BaseModel):
    """
    Periodic Audit-Trail and Electronic Record Review Governance.
    """
    __tablename__ = "data_integrity_reviews"

    review_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    system_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)  # Empower CDS (HPLC), LIMS, Emerson DeltaV, SCADA
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    frequency: Mapped[str] = mapped_column(String(50), default="Weekly")  # Batch-wise, Weekly, Monthly, Quarterly
    sample_rationale: Mapped[str] = mapped_column(Text, default="100% review of injection sequences, deleted injections, and manual integrations")
    review_period_start: Mapped[date] = mapped_column(Date, nullable=False)
    review_period_end: Mapped[date] = mapped_column(Date, nullable=False)
    anomalies_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    findings_detail: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="Verified", index=True)  # In Progress, Verified, Escalate to QA
    reviewer: Mapped[str] = mapped_column(String(100), default="DI Officer")
    qa_signoff: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class SampleRecord(BaseModel):
    """
    Controlled Sample Management linking samples to Batches, Products, and Tests.
    """
    __tablename__ = "sample_records"

    sample_id: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    batch_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False)
    sample_type: Mapped[str] = mapped_column(String(100), default="Finished Product")
    sampled_by: Mapped[str] = mapped_column(String(100), default="QC Sampler")
    sample_date: Mapped[date] = mapped_column(Date, nullable=False)
    sample_quantity: Mapped[str] = mapped_column(String(50), default="50 Tablets")
    storage_location: Mapped[str] = mapped_column(String(100), default="QC Sample Vault Room 102")
    status: Mapped[str] = mapped_column(String(50), default="Sampled", index=True)  # Sampled, In Testing, Tested, Retained, Discarded


class EBMRBatchExecution(BaseModel):
    """
    Electronic Batch Manufacturing Record (eBMR) execution and step tolerance range validation.
    """
    __tablename__ = "ebmr_executions"

    execution_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False)
    formulation_version: Mapped[str] = mapped_column(String(20), default="v1.0")
    status: Mapped[str] = mapped_column(String(50), default="In Progress", index=True)  # In Progress, Completed, Exception Flagged
    steps: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)


class RegulatoryCommitmentRecord(BaseModel):
    """
    Regulatory Affairs Commitments and Post-Approval Changes (CBE-30, PAS, Annual Report).
    """
    __tablename__ = "regulatory_commitments"

    commitment_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(100), nullable=False)
    market: Mapped[str] = mapped_column(String(50), default="India (CDSCO)")
    authority: Mapped[str] = mapped_column(String(50), default="CDSCO")
    source_document: Mapped[str] = mapped_column(String(255), nullable=False)
    commitment_text: Mapped[str] = mapped_column(Text, nullable=False)
    filing_type: Mapped[str] = mapped_column(String(50), default="None")  # None, Annual Report, CBE-30, PAS
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    owner: Mapped[str] = mapped_column(String(100), default="Regulatory Affairs Officer")
    status: Mapped[str] = mapped_column(String(50), default="OPEN", index=True)  # OPEN, IN_PROGRESS, SUBMITTED, FULFILLED, OVERDUE

