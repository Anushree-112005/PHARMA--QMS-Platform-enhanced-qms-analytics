from datetime import datetime, date
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Float, Integer, Date, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class DemandHistory(BaseModel):
    __tablename__ = "demand_history"
    sku: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False)
    week_num: Mapped[int] = mapped_column(Integer, nullable=False)
    record_date: Mapped[date] = mapped_column(Date, nullable=False)
    quantity_actual: Mapped[float] = mapped_column(Float, nullable=False)

class Forecast(BaseModel):
    __tablename__ = "forecasts"
    sku: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False)
    week_num: Mapped[int] = mapped_column(Integer, nullable=False)
    forecast_date: Mapped[date] = mapped_column(Date, nullable=False)
    quantity_predicted: Mapped[float] = mapped_column(Float, nullable=False)
    lower_bound: Mapped[float] = mapped_column(Float, nullable=False)
    upper_bound: Mapped[float] = mapped_column(Float, nullable=False)
    wape: Mapped[float] = mapped_column(Float, default=4.8)  # Weighted Absolute Percentage Error

class Inventory(BaseModel):
    __tablename__ = "inventories"
    sku: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    product_id: Mapped[str] = mapped_column(String(64), nullable=False)
    current_stock_units: Mapped[float] = mapped_column(Float, nullable=False)
    safety_stock_units: Mapped[float] = mapped_column(Float, nullable=False)
    reorder_point_units: Mapped[float] = mapped_column(Float, nullable=False)
    days_of_cover: Mapped[float] = mapped_column(Float, nullable=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, default=30)
    status: Mapped[str] = mapped_column(String(50), default="HEALTHY")  # HEALTHY, WATCH, STOCKOUT_RISK

class CapacityPlan(BaseModel):
    __tablename__ = "capacity_plans"
    line_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    week_num: Mapped[int] = mapped_column(Integer, nullable=False)
    capacity_hours: Mapped[float] = mapped_column(Float, default=120.0)
    scheduled_hours: Mapped[float] = mapped_column(Float, nullable=False)
    utilization_pct: Mapped[float] = mapped_column(Float, nullable=False)
    overload_flag: Mapped[bool] = mapped_column(Boolean, default=False)

class PurchaseOrder(BaseModel):
    __tablename__ = "purchase_orders"
    po_no: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    supplier_id: Mapped[str] = mapped_column(String(64), nullable=False)
    material_id: Mapped[str] = mapped_column(String(64), nullable=False)
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    expected_delivery: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="ON_TIME")  # ON_TIME, DELAYED, RECEIVED
