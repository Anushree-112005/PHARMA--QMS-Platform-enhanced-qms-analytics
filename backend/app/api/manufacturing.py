from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.models.quality import Line, Batch, BatchStep, Measurement, Product
from backend.app.models.manufacturing import OEEData, YieldData, DriftAlert
from backend.app.analytics.oee import calculate_oee
from backend.app.analytics.yield_calc import calculate_yield_waterfall

router = APIRouter(prefix="/manufacturing", tags=["Manufacturing AI"])

@router.get("/lines")
async def get_lines_overview(db: AsyncSession = Depends(get_db)):
    """OEE and Loss Breakdown per manufacturing line."""
    l_res = await db.execute(select(Line))
    lines = l_res.scalars().all()
    
    line_data = []
    for line in lines:
        oee_res = await db.execute(
            select(OEEData)
            .where(OEEData.line_id == line.id)
            .order_by(desc(OEEData.date))
            .limit(1)
        )
        latest_oee = oee_res.scalars().first()
        
        oee_val = latest_oee.oee if latest_oee else 84.5
        avail = latest_oee.availability if latest_oee else 88.0
        perf = latest_oee.performance if latest_oee else 97.2
        qual = latest_oee.quality if latest_oee else 98.8
        
        line_data.append({
            "line_id": line.id,
            "name": line.name,
            "type": line.line_type,
            "status": line.status,
            "oee": oee_val,
            "target_oee": 85.0,
            "availability": avail,
            "performance": perf,
            "quality": qual,
            "losses": {
                "downtime_min": latest_oee.downtime_minutes if latest_oee else 42.0,
                "speed_loss_min": latest_oee.speed_loss_minutes if latest_oee else 15.0,
                "defect_count": latest_oee.defect_count if latest_oee else 18
            }
        })
    return line_data

@router.get("/yield-intelligence")
async def get_yield_intelligence():
    """
    Yield trend and 4-step process waterfall (Granulation, Compression, Coating, Packaging).
    Includes 'Assist' setpoint recommendation.
    """
    steps = [
        {"step_name": "High-Shear Wet Granulation", "input_kg": 500.0, "output_kg": 492.5, "target_pct": 98.8, "loss_reason": "Fluid-bed wall adhesion"},
        {"step_name": "Fluid-Bed Drying & Milling", "input_kg": 492.5, "output_kg": 486.0, "target_pct": 98.5, "loss_reason": "Fine powder filter bag retention"},
        {"step_name": "Rotary Tablet Compression", "input_kg": 486.0, "output_kg": 479.2, "target_pct": 99.0, "loss_reason": "Start-up core reject and weight tuning"},
        {"step_name": "Film Coating & Blister Packaging", "input_kg": 479.2, "output_kg": 472.5, "target_pct": 98.9, "loss_reason": "Blister seal trimming"}
    ]
    waterfall = calculate_yield_waterfall(steps)
    
    return {
        "product_name": "Atorvastatin 500mg Tablets",
        "batch_no": "B26029",
        "yield_waterfall": waterfall,
        "assist_recommendation": {
            "finding": "Granulation stage yield down -1.3% below target due to inlet air humidity excursion (68% RH).",
            "action": "Assist Recommendation: Adjust fluid-bed inlet air temperature setpoint from 55°C to 58°C for upcoming Batch B26030."
        }
    }

@router.get("/live-batch")
async def get_live_batch_tracker():
    """
    Signature Live Batch Tracker (Section 3 & 10):
    Batch header, step progress, parameter table with PASS/REVIEW status, and AI insight line.
    """
    return {
        "batch_header": {
            "batch_no": "B26030",
            "product": "Atorvastatin 500mg Tablets",
            "campaign": "2026-Q1",
            "line": "Line 3 - Rotary Tablet Compression",
            "operator": "Elena Rostova (Lead Technician)",
            "start_time": "2026-10-12T08:30:00Z",
            "status": "IN_PROCESS"
        },
        "step_progress": {
            "completed_steps": ["Raw Material Dispensing", "High-Shear Wet Granulation", "Fluid-Bed Drying"],
            "current_step": "Tablet Compression (Core)",
            "remaining_steps": ["Film Coating", "Blister Packaging", "Final QC Release"]
        },
        "parameters": [
            {"parameter": "Main Compression Force", "spec": "14.0 - 18.0 kN", "reading": "16.2 kN", "status": "PASS"},
            {"parameter": "Pre-Compression Force", "spec": "2.0 - 4.0 kN", "reading": "3.1 kN", "status": "PASS"},
            {"parameter": "Turret Speed", "spec": "40 - 60 RPM", "reading": "52 RPM", "status": "PASS"},
            {"parameter": "Tablet Individual Weight", "spec": "485 - 515 mg", "reading": "512.8 mg", "status": "REVIEW"},
            {"parameter": "Tablet Hardness", "spec": "8.0 - 14.0 kP", "reading": "11.4 kP", "status": "PASS"},
            {"parameter": "Friability", "spec": "< 0.8%", "reading": "0.22%", "status": "PASS"}
        ],
        "ai_insight_line": "AI Insight: Upward drift detected in tablet weight (4 consecutive readings > 510 mg). Review feeder speed setpoint."
    }

@router.get("/drift-alerts")
async def get_drift_alerts(db: AsyncSession = Depends(get_db)):
    """List of active statistical process drifts."""
    res = await db.execute(select(DriftAlert).where(DriftAlert.status == "ACTIVE"))
    alerts = res.scalars().all()
    return alerts
