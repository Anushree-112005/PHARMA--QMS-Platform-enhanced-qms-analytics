from datetime import datetime, date as dt_date
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class OEEData(BaseModel):
    __tablename__ = "oee_records"
    line_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    date: Mapped[dt_date] = mapped_column(Date, nullable=False, index=True)
    shift: Mapped[str] = mapped_column(String(20), default="Shift 1")  # Shift 1, Shift 2, Shift 3
    availability: Mapped[float] = mapped_column(Float, nullable=False)  # 0 - 100%
    performance: Mapped[float] = mapped_column(Float, nullable=False)   # 0 - 100%
    quality: Mapped[float] = mapped_column(Float, nullable=False)       # 0 - 100%
    oee: Mapped[float] = mapped_column(Float, nullable=False)           # A * P * Q
    downtime_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    speed_loss_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    defect_count: Mapped[int] = mapped_column(Integer, default=0)
    planned_production_time_min: Mapped[float] = mapped_column(Float, default=480.0)

class YieldData(BaseModel):
    __tablename__ = "yield_records"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    line_id: Mapped[str] = mapped_column(String(64), nullable=False)
    batch_no: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    step_sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    step_name: Mapped[str] = mapped_column(String(100), nullable=False)
    input_qty_kg: Mapped[float] = mapped_column(Float, nullable=False)
    output_qty_kg: Mapped[float] = mapped_column(Float, nullable=False)
    yield_pct: Mapped[float] = mapped_column(Float, nullable=False)
    target_pct: Mapped[float] = mapped_column(Float, default=98.5)
    loss_factor: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # e.g. "Granulation moisture excursion"

class DriftAlert(BaseModel):
    __tablename__ = "drift_alerts"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    cqa_name: Mapped[str] = mapped_column(String(100), nullable=False)
    line_id: Mapped[str] = mapped_column(String(64), nullable=False)
    rule_triggered: Mapped[str] = mapped_column(String(100), nullable=False)  # Nelson Rule 2 (9 consecutive points on one side), CUSUM, EWMA
    first_detected_batch: Mapped[str] = mapped_column(String(50), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.92)
    status: Mapped[str] = mapped_column(String(50), default="ACTIVE")  # ACTIVE, ACKNOWLEDGED, RESOLVED
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    data_snapshot: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
