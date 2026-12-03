import uuid
from datetime import datetime, date, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import String, Integer, Float, Text, Boolean, DateTime, Date, JSON, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.app.models.base import BaseModel

def generate_ingestion_code(prefix: str = "ING") -> str:
    now = datetime.now(timezone.utc)
    return f"{prefix}-{now.year}-{uuid.uuid4().hex[:6].upper()}"

class SourceSystemConnection(BaseModel):
    """
    Configuration for external read-only QMS integrations (e.g. TrackWise, Veeva).
    PharmaAI connects in read-only mode to extract quality events and investigations.
    Write-back is strictly prohibited by architectural mandate.
    """
    __tablename__ = "source_system_connections"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    system_type: Mapped[str] = mapped_column(String(50), default="TrackWise", index=True)  # TrackWise, Veeva, Generic QMS
    base_url: Mapped[str] = mapped_column(String(255), nullable=False)
    auth_type: Mapped[str] = mapped_column(String(50), default="API_KEY")  # API_KEY, OAUTH2, BASIC
    auth_credentials: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)  # Encrypted/masked token info
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    last_sync_timestamp: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_status: Mapped[str] = mapped_column(String(50), default="IDLE")  # IDLE, SYNCING, SUCCESS, FAILED
    error_logs: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    field_mappings: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class SourceIngestionDocument(BaseModel):
    """
    Uploaded QMS PDF or external report ingested for analytical evaluation.
    Preserves original file content, SHA-256 hash, and extraction status.
    """
    __tablename__ = "source_ingestion_documents"

    doc_code: Mapped[str] = mapped_column(String(64), default=lambda: generate_ingestion_code("DOC"), index=True, unique=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(20), default="pdf", nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Document category: Deviation, QualityEvent, Investigation, RCA, CAPA, ChangeControl, BMR, AnalyticalReport
    doc_category: Mapped[str] = mapped_column(String(100), default="Deviation", index=True)
    source_system: Mapped[str] = mapped_column(String(100), default="PDF Upload", index=True)  # PDF Upload, TrackWise, etc.
    
    # Ingestion workflow status: Uploaded -> Processing -> Extraction Completed -> Validation Required / Validated -> Imported / Rejected
    ingestion_status: Mapped[str] = mapped_column(String(50), default="Uploaded", index=True)
    extracted_record_count: Mapped[int] = mapped_column(Integer, default=0)
    validation_warnings: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    duplicate_warnings: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    extracted_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    extracted_payload: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    verified_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

class ImportedRecordProvenance(BaseModel):
    """
    Traceable metadata linking any analytical quality record back to its source document or API record.
    Preserves source record ID, page/clause numbers, human correction notes, and validation status.
    """
    __tablename__ = "imported_record_provenances"

    source_doc_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("source_ingestion_documents.id", ondelete="SET NULL"), nullable=True, index=True)
    external_system: Mapped[str] = mapped_column(String(100), default="PDF Report", index=True)
    external_record_id: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    record_type: Mapped[str] = mapped_column(String(50), index=True, nullable=False)  # Deviation, CAPA, ChangeControl, Investigation, BMR, LabTest
    internal_record_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    
    source_page_reference: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    extraction_confidence: Mapped[float] = mapped_column(Float, default=1.0)
    validation_status: Mapped[str] = mapped_column(String(50), default="Validated", index=True)  # Validated, Review Required, Rejected
    validation_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_extracted_data: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    human_correction_history: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)

class BatchVariationDataset(BaseModel):
    """
    A multi-batch dataset grouping ~15–20 production batches for simultaneous variation analysis.
    Evaluates CPPs (Thickness, Hardness, Force, Length, Diameter, Film Thickness)
    and CQAs (Assay, Dissolution, Weight Uniformity) across batches.
    """
    __tablename__ = "batch_variation_datasets"

    dataset_code: Mapped[str] = mapped_column(String(64), default=lambda: generate_ingestion_code("BVD"), index=True, unique=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    product_name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    product_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    batch_count: Mapped[int] = mapped_column(Integer, default=0)
    batch_ids: Mapped[List[str]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(50), default="READY", index=True)  # READY, ANALYZED, ARCHIVED
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_by: Mapped[str] = mapped_column(String(100), default="QMS Analyst")

class BatchVariationObservation(BaseModel):
    """
    Granular CPP or CQA measurement extracted from a Batch Manufacturing Record (BMR) or Lab Report.
    Retains original observation, unit, applicable limits, batch ID, and OOL/OOS classification.
    """
    __tablename__ = "batch_variation_observations"

    dataset_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("batch_variation_datasets.id", ondelete="CASCADE"), nullable=True, index=True)
    batch_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    parameter_type: Mapped[str] = mapped_column(String(20), default="CPP", index=True)  # CPP or CQA
    parameter_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    process_step: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    observed_value: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="mm")
    target_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    lower_limit: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    upper_limit: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    
    # Process exception flag: OOL (Out of Limit) for process; OOS/OOT for analytical
    is_ool: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    is_oos: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    is_oot: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    deviation_amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    
    source_doc_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    source_page_ref: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    time_point: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # e.g. T0, T3M, T6M for stability
    manufacturing_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    replicate_no: Mapped[int] = mapped_column(Integer, default=1)
    source_doc_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("source_ingestion_documents.id", ondelete="SET NULL"), nullable=True, index=True)
    source_file_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    product_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    equipment_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    recorded_timestamp: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    extraction_confidence: Mapped[float] = mapped_column(Float, default=0.95)
    verification_status: Mapped[str] = mapped_column(String(40), default="AUTO_VERIFIED", index=True)
    verified_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

class StatisticalRunRecord(BaseModel):
    """
    Persisted results of a multi-batch statistical analysis run.
    Stores RSD calculations, t-tests, confidence intervals, outlier alerts, and method notes.
    """
    __tablename__ = "statistical_run_records"

    run_code: Mapped[str] = mapped_column(String(64), default=lambda: generate_ingestion_code("STAT"), index=True, unique=True)
    dataset_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("batch_variation_datasets.id", ondelete="CASCADE"), nullable=True, index=True)
    parameter_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    parameter_type: Mapped[str] = mapped_column(String(20), default="CPP")
    
    sample_size: Mapped[int] = mapped_column(Integer, default=0)
    batch_count: Mapped[int] = mapped_column(Integer, default=0)
    group_mean: Mapped[float] = mapped_column(Float, default=0.0)
    group_std_dev: Mapped[float] = mapped_column(Float, default=0.0)
    group_rsd_pct: Mapped[float] = mapped_column(Float, default=0.0)
    
    confidence_interval_low: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    confidence_interval_high: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    confidence_level: Mapped[float] = mapped_column(Float, default=95.0)
    
    # Statistical comparison results (e.g. Welch's t-test, Tukey IQR outlier analysis)
    statistical_method: Mapped[str] = mapped_column(String(100), default="Welch's Two-Sample T-Test & Tukey IQR")
    t_test_results: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    outlier_findings: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    inter_batch_rsd_table: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    time_point_shift_results: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    method_interpretation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    executed_by: Mapped[str] = mapped_column(String(100), default="QMS Analyst")
    product_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True, index=True)
    dataset_ids: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    current_batch_ids: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    baseline_batch_ids: Mapped[Optional[List[str]]] = mapped_column(JSON, default=list)
    run_config: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    input_data_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    results_payload: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    alert_count: Mapped[int] = mapped_column(Integer, default=0)


class BatchVariabilityConfig(BaseModel):
    """
    Versioned, configurable statistical thresholds and comparison criteria for
    Batch-to-Batch Process Variability Analysis (global or per-product scope).
    """
    __tablename__ = "batch_variability_configs"

    config_code: Mapped[str] = mapped_column(String(64), default=lambda: generate_ingestion_code("BVC"), index=True, unique=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True, index=True)  # None = global default
    version: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    config_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    change_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_by: Mapped[str] = mapped_column(String(100), default="QMS Analyst")

class AIInvestigationSession(BaseModel):
    """
    Standalone interactive AI Investigation and Root Cause Analysis session.
    Investigators interact with AI across 6M categorization, dynamic 5-Whys,
    and hypothesis testing, followed by human-in-the-loop QA Review.
    """
    __tablename__ = "ai_investigation_sessions"

    session_no: Mapped[str] = mapped_column(String(64), default=lambda: generate_ingestion_code("AIRCA"), index=True, unique=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Source context link
    source_type: Mapped[str] = mapped_column(String(50), default="Deviation", index=True)  # Deviation, OOS, OOT, OOL, Batch Outlier
    source_record_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    source_reference_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    batch_no: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    parameter_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    observed_issue: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Lifecycle status: Draft -> In Progress -> Submitted for QA Review -> Returned / QA Validated
    lifecycle_status: Mapped[str] = mapped_column(String(50), default="Draft", index=True)
    investigator: Mapped[str] = mapped_column(String(100), default="Investigator")
    qa_reviewer: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # 6M and Analysis summaries
    source_based_understanding: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    confirmed_root_cause: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    conclusion_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Human QA review result
    qa_review_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # QA Validated, Returned
    qa_review_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    qa_reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Root cause status: Suspected, Under Investigation, Hypothesis Tested, Root Cause Proposed, Root Cause Verified, Inconclusive, Closed
    root_cause_status: Mapped[str] = mapped_column(String(60), default="Suspected", index=True)
    event_occurred_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    initial_logging_sla_days: Mapped[int] = mapped_column(Integer, default=3)
    investigation_sla_days: Mapped[int] = mapped_column(Integer, default=30)
    sla_due_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    linked_capa_no: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    chronology_log: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)
    evidence_items: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, default=list)

class SixMClassification(BaseModel):
    """
    6M Categorization element within an AI Investigation session.
    Categories: Man, Machine, Material, Method, Measurement, Milieu.
    """
    __tablename__ = "six_m_classifications"

    session_id: Mapped[str] = mapped_column(String(64), ForeignKey("ai_investigation_sessions.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # Man, Machine, Material, Method, Measurement, Milieu
    suspected_issue: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    contradicting_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    confidence_explanation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    additional_checks_needed: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    human_status: Mapped[str] = mapped_column(String(20), default="PROPOSED")  # PROPOSED, ACCEPTED, REJECTED, EDITED

class InvestigationWhyTurn(BaseModel):
    """
    Dynamic multi-turn 5-Why analysis step generated interactively by the AI.
    Supports multiple investigation branches and AI contradiction / sufficiency evaluation.
    """
    __tablename__ = "investigation_why_turns"

    session_id: Mapped[str] = mapped_column(String(64), ForeignKey("ai_investigation_sessions.id", ondelete="CASCADE"), index=True)
    turn_number: Mapped[int] = mapped_column(Integer, nullable=False)  # 1, 2, 3, 4, 5+ (not restricted to 5)
    branch_id: Mapped[str] = mapped_column(String(50), default="MAIN", index=True)
    parent_turn_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    ai_question: Mapped[str] = mapped_column(Text, nullable=False)
    investigator_response: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    supporting_evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    sufficiency_assessment: Mapped[Optional[str]] = mapped_column(String(50), default="SUFFICIENT")  # SUFFICIENT, FURTHER_CHECKS_NEEDED, CONTRADICTORY_EVIDENCE
    ai_evaluation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    contradiction_flag: Mapped[bool] = mapped_column(Boolean, default=False)

class HypothesisTestSuggestion(BaseModel):
    """
    Hypothesis testing recommendations generated by the AI RCA engine.
    Investigator records whether the test was performed and its outcome.
    """
    __tablename__ = "hypothesis_test_suggestions"

    session_id: Mapped[str] = mapped_column(String(64), ForeignKey("ai_investigation_sessions.id", ondelete="CASCADE"), index=True)
    hypothesis_statement: Mapped[str] = mapped_column(Text, nullable=False)
    recommended_procedure: Mapped[Text] = mapped_column(Text, nullable=False)
    required_observations: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    supporting_criteria: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    execution_status: Mapped[str] = mapped_column(String(50), default="RECOMMENDED")  # RECOMMENDED, PERFORMED, SKIPPED
    actual_outcome: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recorded_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    recorded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
