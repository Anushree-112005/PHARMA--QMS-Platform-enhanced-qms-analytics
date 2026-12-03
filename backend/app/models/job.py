from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class ValidationJob(BaseModel):
    __tablename__ = "validation_jobs"
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    profile: Mapped[str] = mapped_column(String(100), default="batch_record_review")  # batch_record_review, coa_check, dossier_completeness
    total_docs: Mapped[int] = mapped_column(Integer, default=0)
    processed_docs: Mapped[int] = mapped_column(Integer, default=0)
    failed_docs: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(50), default="QUEUED")  # QUEUED, RUNNING, PAUSED, COMPLETED, FAILED
    progress_pct: Mapped[float] = mapped_column(Float, default=0.0)
    eta_seconds: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class Document(BaseModel):
    __tablename__ = "documents"
    job_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    file_name: Mapped[str] = mapped_column(String(200), nullable=False)
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    doc_type: Mapped[str] = mapped_column(String(50), default="BatchRecord")
    status: Mapped[str] = mapped_column(String(50), default="QUEUED")  # QUEUED, VALID, EXCEPTION, FAILED
    parse_quality: Mapped[float] = mapped_column(Float, default=0.99)
    extracted_fields: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    ground_check_passed: Mapped[bool] = mapped_column(Boolean, default=True)
    rule_violations: Mapped[List[str]] = mapped_column(JSON, default=list)
    llm_disposition: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_dead_letter: Mapped[bool] = mapped_column(Boolean, default=False)
    retry_count: Mapped[int] = mapped_column(Integer, default=0)

class SystemEvent(BaseModel):
    __tablename__ = "system_events"
    module: Mapped[str] = mapped_column(String(50), nullable=False, index=True)  # Quality, Manufacturing, Regulatory, Supply
    event_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)  # LOT_ON_HOLD, DRIFT_DETECTED, COMMITMENT_DUE, STOCKOUT_RISK
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="MEDIUM")  # HIGH, MEDIUM, LOW
    payload: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
