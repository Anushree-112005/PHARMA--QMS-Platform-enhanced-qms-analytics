import uuid
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import String, Integer, Float, Text, Boolean, DateTime, JSON, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.app.models.base import BaseModel

def generate_session_code() -> str:
    now = datetime.now(timezone.utc)
    return f"ANL-{now.year}-{uuid.uuid4().hex[:6].upper()}"

class AnalysisSession(BaseModel):
    """
    Specification-Based Multi-Document Variant Analysis Session.
    Maintains baseline specification reference, input document relationships,
    and cumulative cross-document metrics.
    """
    __tablename__ = "analysis_sessions"

    session_code: Mapped[str] = mapped_column(String(64), default=generate_session_code, index=True, unique=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(
        String(50),
        default="CREATED",
        index=True
    )  # CREATED, EXTRACTING_SPEC, SPEC_READY, PROCESSING_INPUTS, COMPLETED, FAILED, ARCHIVED
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    spec_document_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    summary_metrics: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    spec_documents = relationship("SpecDocument", back_populates="session", cascade="all, delete-orphan", foreign_keys="SpecDocument.session_id")
    input_documents = relationship("InputDocument", back_populates="session", cascade="all, delete-orphan")
    findings = relationship("VariantFinding", back_populates="session", cascade="all, delete-orphan")


class SpecDocument(BaseModel):
    """
    Reference Specification Document.
    Can be stored in the standalone Specification Document Library or linked to an analysis session.
    Only PDF (.pdf) and Word (.docx, .doc) formats allowed.
    """
    __tablename__ = "spec_documents"

    session_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("analysis_sessions.id", ondelete="SET NULL"), nullable=True, index=True)
    document_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), default="Finished Product Specification", nullable=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(20), nullable=False)  # pdf, docx, doc
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    extraction_status: Mapped[str] = mapped_column(
        String(50),
        default="PENDING",
        index=True
    )  # PENDING, PROCESSING, SUCCESS, UNREADABLE, FAILED, EMPTY, ENCRYPTED
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    total_pages: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    total_requirements: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    extracted_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    extracted_metadata: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    session = relationship("AnalysisSession", back_populates="spec_documents", foreign_keys=[session_id])
    requirements = relationship("SpecRequirement", back_populates="spec_document", cascade="all, delete-orphan")


class SpecRequirement(BaseModel):
    """
    Granular, traceable requirement extracted from the reference specification.
    Includes numbered clause references, acceptance thresholds, operators, and uncertainty flags.
    """
    __tablename__ = "spec_requirements"

    spec_id: Mapped[str] = mapped_column(String(64), ForeignKey("spec_documents.id", ondelete="CASCADE"), index=True)
    req_code: Mapped[str] = mapped_column(String(64), index=True, nullable=False)  # REQ-001, REQ-002, etc.
    clause_ref: Mapped[str] = mapped_column(String(100), index=True, nullable=False)  # e.g. Section 3.2, Clause 4.1
    parameter: Mapped[str] = mapped_column(String(200), nullable=False)  # e.g. Dissolution Q(45), Assay, Water Content
    spec_text: Mapped[str] = mapped_column(Text, nullable=False)  # Full exact original wording
    expected_value: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)  # e.g. NLT 80%, 98.0 - 102.0%
    unit: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # %, min, °C, ppm, mg
    operator: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # NLT, NMT, RANGE, EQUAL, TEXT_MATCH
    location: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # Page 2, Table 1
    uncertainty_flag: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    uncertainty_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    spec_document = relationship("SpecDocument", back_populates="requirements")
    findings = relationship("VariantFinding", back_populates="spec_requirement")


class InputDocument(BaseModel):
    """
    Input Document evaluated against the baseline reference specification.
    Only PDF (.pdf) and Word (.docx, .doc) formats allowed.
    """
    __tablename__ = "input_documents"

    session_id: Mapped[str] = mapped_column(String(64), ForeignKey("analysis_sessions.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(20), nullable=False)  # pdf, docx, doc
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    processing_status: Mapped[str] = mapped_column(
        String(50),
        default="PENDING",
        index=True
    )  # PENDING, PROCESSING, SUCCESS, FAILED, UNREADABLE, EMPTY
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    total_pages: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    extracted_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    extracted_sections: Mapped[Optional[List[Dict[str, Any]]]] = mapped_column(JSON, nullable=True)
    document_metrics: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    session = relationship("AnalysisSession", back_populates="input_documents")
    findings = relationship("VariantFinding", back_populates="input_document", cascade="all, delete-orphan")


class VariantFinding(BaseModel):
    """
    Traceable comparison finding for a specific requirement against a specific input document.
    Categorized into:
    - Match
    - Variation
    - Missing requirement
    - Additional content
    - Conflicting statement
    - Partial match
    - Unable to determine
    """
    __tablename__ = "variant_findings"

    session_id: Mapped[str] = mapped_column(String(64), ForeignKey("analysis_sessions.id", ondelete="CASCADE"), index=True)
    spec_requirement_id: Mapped[Optional[str]] = mapped_column(String(64), ForeignKey("spec_requirements.id", ondelete="SET NULL"), nullable=True, index=True)
    req_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    input_document_id: Mapped[str] = mapped_column(String(64), ForeignKey("input_documents.id", ondelete="CASCADE"), index=True)
    input_doc_name: Mapped[str] = mapped_column(String(255), nullable=False)

    clause_ref: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    spec_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    input_location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    observed_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expected_value: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    observed_value: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    finding_category: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True
    )  # Match, Variation, Missing requirement, Additional content, Conflicting statement, Partial match, Unable to determine
    evaluation_status: Mapped[Optional[str]] = mapped_column(
        String(20),
        nullable=True,
        default="PASS",
        index=True
    )  # PASS, FAIL, REVIEW, MISSING, INCONCLUSIVE, ADDITIONAL

    difference_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_evidence: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    # Human Review & Governance
    review_status: Mapped[str] = mapped_column(
        String(50),
        default="Pending Review",
        index=True
    )  # Pending Review, Confirmed, Rejected, Under Review
    reviewer_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewed_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Optional Link to QMS (Deviation, Investigation, CAPA)
    linked_qms_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    linked_qms_event_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    session = relationship("AnalysisSession", back_populates="findings")
    spec_requirement = relationship("SpecRequirement", back_populates="findings")
    input_document = relationship("InputDocument", back_populates="findings")
