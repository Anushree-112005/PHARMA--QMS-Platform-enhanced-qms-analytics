"""Additive workflow tables. Existing QMS record identifiers remain unchanged."""

from typing import Optional
from datetime import datetime
from sqlalchemy import (
    String,
    Integer,
    JSON,
    Text,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel


class RecordContext(BaseModel):
    __tablename__ = "qms_record_contexts"
    __table_args__ = (UniqueConstraint("module", "record_id"),)
    module: Mapped[str] = mapped_column(String(40), index=True)
    record_id: Mapped[str] = mapped_column(String(64), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    details: Mapped[dict] = mapped_column(JSON, default=dict)


class RecordReview(BaseModel):
    __tablename__ = "qms_record_reviews"
    module: Mapped[str] = mapped_column(String(40), index=True)
    record_id: Mapped[str] = mapped_column(String(64), index=True)
    record_no: Mapped[str] = mapped_column(String(70))
    record_version: Mapped[int] = mapped_column(Integer)
    content_hash: Mapped[str] = mapped_column(String(64))
    snapshot: Mapped[dict] = mapped_column(JSON)
    requested_by: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(30), default="PENDING", index=True)
    reviewed_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    meaning: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class RecordEvidence(BaseModel):
    __tablename__ = "qms_record_evidence"
    module: Mapped[str] = mapped_column(String(40), index=True)
    record_id: Mapped[str] = mapped_column(String(64), index=True)
    filename: Mapped[str] = mapped_column(String(255))
    sha256: Mapped[str] = mapped_column(String(64))
    storage_path: Mapped[str] = mapped_column(Text)
    size_bytes: Mapped[int] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(Text)
