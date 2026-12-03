from datetime import datetime, date
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.app.models.base import BaseModel

class Site(BaseModel):
    __tablename__ = "sites"
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    location: Mapped[str] = mapped_column(String(100), nullable=False)
    regulatory_status: Mapped[str] = mapped_column(String(50), default="VALIDATED")

class Line(BaseModel):
    __tablename__ = "lines"
    site_id: Mapped[str] = mapped_column(String(64), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    line_type: Mapped[str] = mapped_column(String(50), default="Packaging")
    status: Mapped[str] = mapped_column(String(50), default="OPERATIONAL")

class Equipment(BaseModel):
    __tablename__ = "equipments"
    line_id: Mapped[str] = mapped_column(String(64), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    equipment_type: Mapped[str] = mapped_column(String(100), nullable=False)
    serial_no: Mapped[str] = mapped_column(String(100), nullable=False)
    calibration_due_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="CALIBRATED")  # CALIBRATED, OVERDUE, MAINTENANCE
    last_calibration_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

class Department(BaseModel):
    __tablename__ = "departments"
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    site_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="Baddi Plant 1 (CDSCO Scope)")
    head: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class Product(BaseModel):
    __tablename__ = "products"
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    dosage_form: Mapped[str] = mapped_column(String(50), default="Tablet")
    strength: Mapped[str] = mapped_column(String(50), default="500 mg")
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    storage_conditions: Mapped[Optional[str]] = mapped_column(String(200), default="Store below 25°C in a dry place")
    shelf_life_months: Mapped[int] = mapped_column(Integer, default=24)

class Formulation(BaseModel):
    __tablename__ = "formulations"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    product_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    version: Mapped[str] = mapped_column(String(20), default="v1.0")
    batch_size: Mapped[float] = mapped_column(Float, default=100000.0)
    unit: Mapped[str] = mapped_column(String(20), default="Tablets")
    status: Mapped[str] = mapped_column(String(50), default="Approved")  # Draft, Under Review, Approved, Obsolete
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    approved_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    ingredients: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    storage_conditions: Mapped[Optional[str]] = mapped_column(String(200), default="Store below 25°C in a dry place")
    shelf_life_months: Mapped[int] = mapped_column(Integer, default=24)
    change_history: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)

class Specification(BaseModel):
    __tablename__ = "specifications"
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    parameter_name: Mapped[str] = mapped_column(String(100), nullable=False)
    target_value: Mapped[float] = mapped_column(Float, nullable=False)
    lsl: Mapped[float] = mapped_column(Float, nullable=False)  # Lower Spec Limit
    usl: Mapped[float] = mapped_column(Float, nullable=False)  # Upper Spec Limit
    lcl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # Lower Control Limit
    ucl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)  # Upper Control Limit
    unit: Mapped[str] = mapped_column(String(20), default="%")
    test_method: Mapped[str] = mapped_column(String(100), default="HPLC")
    is_cqa: Mapped[bool] = mapped_column(Boolean, default=True)
    version: Mapped[str] = mapped_column(String(20), default="v1.0")
    status: Mapped[str] = mapped_column(String(50), default="Approved")  # Draft, Under Review, Approved, Superseded, Obsolete
    effective_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    approved_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sop_document_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    sop_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="SOP-QC-701")

class Batch(BaseModel):
    __tablename__ = "batches"
    batch_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    formulation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    department_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    department_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="Manufacturing / Production")
    line_id: Mapped[str] = mapped_column(String(64), nullable=False)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    manufacturing_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="RELEASED")  # IN_PROCESS, RELEASED, ON_HOLD, REJECTED
    batch_size: Mapped[float] = mapped_column(Float, default=100000.0)
    campaign: Mapped[str] = mapped_column(String(50), default="2026-Q1")
    released_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    release_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    release_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class BatchStep(BaseModel):
    __tablename__ = "batch_steps"
    batch_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    step_sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    step_name: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="COMPLETED")  # COMPLETED, IN_PROGRESS, PENDING
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    operator: Mapped[str] = mapped_column(String(100), default="Operator A")

class Measurement(BaseModel):
    __tablename__ = "measurements"
    batch_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    cqa_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    reading: Mapped[float] = mapped_column(Float, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="PASS")  # PASS, REVIEW, OOS, OOT
    violation_rule: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    step_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    lot_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    # Detailed lab testing attributes
    sample_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    sample_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="Finished Product")
    specification_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    unit: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, default="%")
    lsl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    usl: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    target_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    test_method: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="HPLC")
    sop_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    sop_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="SOP-QC-701")
    sop_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, default="v3.0")
    analyst: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, default="qc_analyst")
    equipment_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    equipment_calibration_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, default="CALIBRATED")
    raw_data_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_data_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    review_status: Mapped[str] = mapped_column(String(50), default="DRAFT", index=True)
    reviewed_by: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    review_comments: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_event_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    linked_event_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

class Supplier(BaseModel):
    __tablename__ = "suppliers"
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    risk_score: Mapped[float] = mapped_column(Float, default=15.0)  # 0 - 100
    status: Mapped[str] = mapped_column(String(50), default="APPROVED")
    on_time_delivery_pct: Mapped[float] = mapped_column(Float, default=96.5)

class Material(BaseModel):
    __tablename__ = "materials"
    code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="API")  # API, Excipient, Packaging

class MaterialLot(BaseModel):
    __tablename__ = "material_lots"
    lot_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    material_id: Mapped[str] = mapped_column(String(64), nullable=False)
    supplier_id: Mapped[str] = mapped_column(String(64), nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    attributes: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)  # e.g. particle size d50, moisture
    coa_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    status: Mapped[str] = mapped_column(String(50), default="RELEASED")  # RELEASED, ON_HOLD, QUARANTINE
    hold_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

class Deviation(BaseModel):
    __tablename__ = "deviations"
    deviation_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="Major")  # Critical, Major, Minor
    status: Mapped[str] = mapped_column(String(50), default="Open")  # Open, Under Investigation, CAPA Pending, Closed
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    product_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    batch_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    lot_no: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    equipment_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    probable_root_cause: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_capa_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    is_overdue: Mapped[bool] = mapped_column(Boolean, default=False)

class CAPA(BaseModel):
    __tablename__ = "capas"
    capa_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    deviation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    category: Mapped[str] = mapped_column(String(50), default="Corrective")  # Corrective, Preventive
    status: Mapped[str] = mapped_column(String(50), default="Open")  # Draft, Open, In Progress, Effectiveness Verification, Closed
    action_plan: Mapped[str] = mapped_column(Text, nullable=False)
    owner: Mapped[str] = mapped_column(String(100), default="QA Manager")
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    effectiveness_check: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
