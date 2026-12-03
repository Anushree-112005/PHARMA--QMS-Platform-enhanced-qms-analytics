from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.models.supply import Inventory, PurchaseOrder, DemandHistory, CapacityPlan
from backend.app.models.quality import Supplier, MaterialLot
from backend.app.schemas.common import WhatIfRequest
from backend.app.analytics.forecast import (
    calculate_wape, generate_sku_forecast, calculate_inventory_metrics, run_what_if_scenario
)

router = APIRouter(prefix="/supply", tags=["Supply Chain AI"])

@router.get("/sop-overview")
async def get_sop_overview(db: AsyncSession = Depends(get_db)):
    """S&OP weekly forecast vs actual, WAPE error rate, and stockout risk SKUs."""
    inv_res = await db.execute(select(Inventory).order_by(Inventory.days_of_cover.asc()))
    inventories = inv_res.scalars().all()
    
    # 8-week trend for hero SKU
    history = [1200.0, 1250.0, 1180.0, 1310.0, 1290.0, 1420.0, 1380.0, 1550.0]
    forecast_data = generate_sku_forecast(history, horizon_weeks=8)
    
    stockout_skus = [inv for inv in inventories if inv.status == "STOCKOUT_RISK"]
    
    return {
        "hero_sku": "SKU-ATV-500mg",
        "average_wape_pct": forecast_data["wape_pct"],
        "historical_demand": history,
        "forecast": forecast_data["weekly_forecasts"],
        "stockout_risk_skus_count": len(stockout_skus),
        "total_monitored_skus": len(inventories)
    }

@router.get("/stockout-risks")
async def get_stockout_risks(db: AsyncSession = Depends(get_db)):
    """SKUs ranked by Days of Cover vs Lead Time."""
    res = await db.execute(select(Inventory).order_by(Inventory.days_of_cover.asc()))
    inventories = res.scalars().all()
    return inventories

@router.get("/supplier-scorecards")
async def get_supplier_scorecards(db: AsyncSession = Depends(get_db)):
    """
    Supplier risk scorecards: lead-time variability, on-time delivery,
    and automatic propagation of Quality lot-on-hold events (Section 12).
    """
    s_res = await db.execute(select(Supplier))
    suppliers = s_res.scalars().all()
    
    # Check if any held lot exists
    l_res = await db.execute(select(MaterialLot).where(MaterialLot.status == "ON_HOLD"))
    held_lots = l_res.scalars().all()
    held_supplier_ids = {lot.supplier_id for lot in held_lots}
    
    scorecards = []
    for sup in suppliers:
        has_qa_hold = sup.id in held_supplier_ids
        score = sup.risk_score + (30.0 if has_qa_hold else 0.0)
        scorecards.append({
            "id": sup.id,
            "name": sup.name,
            "code": sup.code,
            "base_risk_score": sup.risk_score,
            "effective_risk_score": min(100.0, score),
            "on_time_delivery_pct": sup.on_time_delivery_pct,
            "quality_hold_active": has_qa_hold,
            "risk_level": "HIGH" if score >= 40.0 else ("MEDIUM" if score >= 20.0 else "LOW")
        })
    return scorecards

@router.get("/capacity-heatmap")
async def get_capacity_heatmap():
    """Utilization heatmap by line and week (4 weeks)."""
    return [
        {"line": "Line 1 - Packaging", "weeks": [82.5, 88.0, 94.2, 85.0], "is_overloaded": False},
        {"line": "Line 2 - Granulation", "weeks": [96.4, 102.8, 104.5, 91.2], "is_overloaded": True},
        {"line": "Line 3 - Compression", "weeks": [89.0, 92.5, 95.0, 88.4], "is_overloaded": False}
    ]

@router.post("/what-if")
async def calculate_what_if_impact(req: WhatIfRequest = Body(...)):
    """
    What-if interactive simulation:
    Demand up X%, supplier delayed Y days, line down Z days.
    Calculates within seconds.
    """
    base_plan = [
        {"sku": "SKU-ATV-500mg", "current_stock": 2500.0, "weekly_demand": 1400.0, "lead_time_days": 30},
        {"sku": "SKU-MET-1000mg", "current_stock": 1800.0, "weekly_demand": 1100.0, "lead_time_days": 25},
        {"sku": "SKU-AML-10mg", "current_stock": 8500.0, "weekly_demand": 950.0, "lead_time_days": 35},
        {"sku": "SKU-OME-40mg", "current_stock": 6200.0, "weekly_demand": 800.0, "lead_time_days": 20},
        {"sku": "SKU-LOS-100mg", "current_stock": 4100.0, "weekly_demand": 750.0, "lead_time_days": 28}
    ]
    
    impact = run_what_if_scenario(
        base_demand_plan=base_plan,
        demand_surge_pct=req.demand_surge_pct,
        supplier_delay_days=req.supplier_delay_days,
        line_downtime_days=req.line_downtime_days
    )
    return impact
