from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class AgentRun(BaseModel):
    __tablename__ = "agent_runs"
    agent_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    task_type: Mapped[str] = mapped_column(String(100), nullable=False)
    model_used: Mapped[str] = mapped_column(String(100), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(20), default="v1.0")
    status: Mapped[str] = mapped_column(String(50), default="RUNNING")  # RUNNING, COMPLETED, FAILED, NEEDS_REVIEW
    trigger: Mapped[str] = mapped_column(String(100), default="USER_QUERY")
    query_text: Mapped[str] = mapped_column(Text, nullable=False)
    plan: Mapped[Optional[List[str]]] = mapped_column(JSON, nullable=True)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    latency_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

class AgentStep(BaseModel):
    __tablename__ = "agent_steps"
    run_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    step_index: Mapped[int] = mapped_column(Integer, nullable=False)
    step_name: Mapped[str] = mapped_column(String(100), nullable=False)
    source_label: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "Querying batch records... 1.2 s"
    duration_s: Mapped[float] = mapped_column(Float, default=0.0)
    tool_name: Mapped[str] = mapped_column(String(100), nullable=False)
    tool_input: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    tool_output: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

class Evidence(BaseModel):
    __tablename__ = "evidence_records"
    run_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    evidence_type: Mapped[str] = mapped_column(String(100), nullable=False)  # batch_trend, equipment_performance, lot_correlation
    description: Mapped[str] = mapped_column(Text, nullable=False)
    raw_data: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    record_ids: Mapped[List[str]] = mapped_column(JSON, default=list)

class Recommendation(BaseModel):
    __tablename__ = "recommendations"
    run_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    agent_name: Mapped[str] = mapped_column(String(100), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="CAPA")  # CAPA, HOLD_LOT, CALIBRATION, NOTIFY_QA, REORDER
    proposed_action: Mapped[str] = mapped_column(Text, nullable=False)
    hypothesis_rank: Mapped[int] = mapped_column(Integer, default=1)
    confidence: Mapped[float] = mapped_column(Float, default=0.95)
    cited_evidence_ids: Mapped[List[str]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(50), default="PENDING")  # PENDING, APPROVED, REJECTED
    human_decision_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    human_decision_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    decided_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
