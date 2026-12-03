from datetime import datetime, date
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class Submission(BaseModel):
    __tablename__ = "submissions"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    dossier_name: Mapped[str] = mapped_column(String(200), nullable=False)
    submission_type: Mapped[str] = mapped_column(String(50), default="New Filing")  # New Filing, Type II Variation, Renewal
    market: Mapped[str] = mapped_column(String(50), nullable=False)  # US, EU, UK, JP, WHO
    authority: Mapped[str] = mapped_column(String(50), nullable=False)  # FDA, EMA, MHRA, PMDA
    status: Mapped[str] = mapped_column(String(50), default="In Preparation")  # In Preparation, Submitted, Under Review, Approved
    readiness_score: Mapped[float] = mapped_column(Float, default=74.5)  # 0 - 100%
    target_date: Mapped[date] = mapped_column(Date, nullable=False)
    lead_owner: Mapped[str] = mapped_column(String(100), default="Regulatory Affairs Lead")

class CTDChecklistItem(BaseModel):
    __tablename__ = "ctd_checklist_items"
    submission_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    ctd_module: Mapped[str] = mapped_column(String(20), nullable=False)  # Module 1, Module 2, Module 3, Module 4, Module 5
    section_number: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g. 3.2.P.5.1
    section_title: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="MISSING")  # COMPLETE, PARTIAL, MISSING
    owner: Mapped[str] = mapped_column(String(100), default="CMC Specialist")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class Registration(BaseModel):
    __tablename__ = "registrations"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    market: Mapped[str] = mapped_column(String(50), nullable=False)
    authority: Mapped[str] = mapped_column(String(50), nullable=False)
    registration_no: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="ACTIVE")  # ACTIVE, EXPIRING_SOON, EXPIRED, PENDING_APPROVAL
    approval_date: Mapped[date] = mapped_column(Date, nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    renewal_window_days: Mapped[int] = mapped_column(Integer, default=180)

class Commitment(BaseModel):
    __tablename__ = "commitments"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    source_doc: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "FDA Approval Letter", "Inspection Form 483 Response"
    commitment_text: Mapped[str] = mapped_column(Text, nullable=False)
    owner: Mapped[str] = mapped_column(String(100), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="OPEN")  # OPEN, AT_RISK, FULFILLED, OVERDUE
    missing_risk: Mapped[bool] = mapped_column(Boolean, default=False)
