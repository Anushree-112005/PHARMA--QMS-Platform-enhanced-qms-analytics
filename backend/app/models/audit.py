from datetime import datetime, timezone
from typing import Optional, Any, Dict
from sqlalchemy import String, DateTime, Boolean, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import event, DDL
from backend.app.models.base import BaseModel

class AuditLog(BaseModel):
    """
    Append-only 21 CFR Part 11-aligned audit trail.
    Tracks who, what, when, why, before/after snapshot, and agent/human flag.
    """
    __tablename__ = "audit_logs"
    
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    performed_by: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    user_role: Mapped[str] = mapped_column(String(50), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="Operational entry")
    before_state: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    after_state: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    is_agent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    agent_run_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

# Audit entries are append-only at the database layer (via init_db trigger) and application layer
@event.listens_for(AuditLog, 'before_update')
@event.listens_for(AuditLog, 'before_delete')
def prevent_audit_mutation(mapper, connection, target):
    raise ValueError('Audit entries are append-only')
