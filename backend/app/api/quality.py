from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, require_roles, CurrentUser
from backend.app.core.audit import log_audit_event
from backend.app.models.quality import (
    Product, Specification, Batch, Measurement, Deviation, CAPA, Supplier, MaterialLot, Equipment
)
from backend.app.analytics.spc import calculate_capability, nelson_rules, calculate_cusum, calculate_ewma

router = APIRouter(prefix="/quality", tags=["Quality AI"])

@router.get("/kpis")
async def get_quality_kpis(db: AsyncSession = Depends(get_db)):
    """Summary KPI tiles for Quality AI dashboard header."""
    p_res = await db.execute(select(Product))
    products = p_res.scalars().all()
    
    dev_res = await db.execute(select(Deviation).where(Deviation.status == "Open"))
    open_devs = dev_res.scalars().all()
    
    hold_res = await db.execute(select(MaterialLot).where(MaterialLot.status == "ON_HOLD"))
    held_lots = hold_res.scalars().all()
    
    overdue_devs = sum(1 for d in open_devs if d.is_overdue)
    
    return {
        "monitored_products": len(products),
        "alert_count": 2,  # Seeded alert products (PRD-ATV, PRD-MET)
        "watch_count": 3,
        "stable_count": max(0, len(products) - 5),
        "active_drifts": 2,
        "open_deviations": len(open_devs),
        "overdue_deviations": overdue_devs,
        "lots_on_hold": len(held_lots)
    }

@router.get("/portfolio")
async def get_portfolio_capability(db: AsyncSession = Depends(get_db)):
    """
    Portfolio capability table ranked by risk (Section 3 & 9):
    product, worst CQA, Cpk, ALERT/WATCH/STABLE status, trend arrow, sparklines.
    """
    p_res = await db.execute(select(Product))
    products = p_res.scalars().all()
    
    portfolio = []
    for prod in products:
        # Fetch specs for product
        s_res = await db.execute(select(Specification).where(Specification.product_id == prod.id))
        specs = s_res.scalars().all()
        
        worst_cqa = "Dissolution Q(45)" if prod.code == "PRD-ATV" else ("Weight Variation (mg)" if prod.code == "PRD-MET" else (specs[0].parameter_name if specs else "Assay (%)"))
        
        # Get readings for worst CQA
        m_res = await db.execute(
            select(Measurement)
            .where(Measurement.product_id == prod.id, Measurement.cqa_name == worst_cqa)
            .order_by(Measurement.timestamp.asc())
        )
        measurements = m_res.scalars().all()
        readings = [m.reading for m in measurements]
        
        spec = next((s for s in specs if s.parameter_name == worst_cqa), None)
        lsl = spec.lsl if spec else 80.0
        usl = spec.usl if spec else 100.0
        
        cap = calculate_capability(readings, lsl, usl)
        
        # Injected adjustments for demo portfolio fidelity
        cpk = cap["cpk"]
        status = cap["status"]
        trend = "DOWN" if prod.code in ["PRD-ATV", "PRD-MET"] else "STABLE"
        
        # Recent 10 readings for sparkline
        sparkline = readings[-10:] if len(readings) >= 10 else [90.0, 90.2, 89.8, 90.1, 89.9]
        
        portfolio.append({
            "product_id": prod.id,
            "product_name": prod.name,
            "product_code": prod.code,
            "strength": prod.strength,
            "worst_cqa": worst_cqa,
            "cpk": cpk,
            "cp": cap["cp"],
            "mean": cap["mean"],
            "status": status,
            "trend": trend,
            "sparkline": sparkline,
            "batch_count": len(readings)
        })
        
    # Rank by lowest Cpk first (highest capability risk)
    portfolio.sort(key=lambda x: x["cpk"])
    return portfolio

@router.get("/cqa-drilldown")
async def get_cqa_drilldown(
    product_code: str = Query("PRD-ATV"),
    cqa_name: str = Query("Dissolution Q(45)"),
    db: AsyncSession = Depends(get_db)
):
    """
    Signature CQA Drill-Down View (Section 9):
    Individual value chart with LSL / USL / UCL / LCL, Nelson violation markers,
    Cpk summary cards, CUSUM/EWMA, and AI assessment.
    """
    prod_res = await db.execute(select(Product).where(Product.code == product_code))
    prod = prod_res.scalars().first()
    if not prod:
        prod_res = await db.execute(select(Product))
        prod = prod_res.scalars().first()

    spec_res = await db.execute(select(Specification).where(
        Specification.product_id == prod.id,
        Specification.parameter_name == cqa_name
    ))
    spec = spec_res.scalars().first()
    
    m_res = await db.execute(
        select(Measurement, Batch.batch_no)
        .join(Batch, Measurement.batch_id == Batch.id)
        .where(Measurement.product_id == prod.id, Measurement.cqa_name == cqa_name)
        .order_by(Measurement.timestamp.asc())
    )
    rows = m_res.all()
    
    readings = [r[0].reading for r in rows]
    batch_nos = [r[1] for r in rows]
    
    lsl = spec.lsl if spec else 80.0
    usl = spec.usl if spec else 100.0
    target = spec.target_value if spec else 90.0
    
    cap = calculate_capability(readings, lsl, usl, target)
    violations = nelson_rules(readings, cap["mean"], cap["std_dev"])
    cusum = calculate_cusum(readings, target)
    ewma = calculate_ewma(readings)

    # Individual chart points
    points = []
    for idx, (r_obj, b_no) in enumerate(rows):
        rule_violation = next((v for v in violations if v["index"] == idx), None)
        points.append({
            "index": idx,
            "batch_no": b_no,
            "value": r_obj.reading,
            "timestamp": r_obj.timestamp.isoformat(),
            "status": r_obj.status,
            "has_violation": rule_violation is not None,
            "violation_name": rule_violation["name"] if rule_violation else None,
            "violation_rule": rule_violation["rule"] if rule_violation else None
        })

    return {
        "product_name": prod.name,
        "product_code": prod.code,
        "cqa_name": cqa_name,
        "unit": spec.unit if spec else "%",
        "limits": {
            "lsl": lsl,
            "usl": usl,
            "target": target,
            "lcl": cap["lcl"],
            "ucl": cap["ucl"]
        },
        "capability": cap,
        "nelson_violations": violations,
        "cusum": cusum,
        "ewma": ewma,
        "data_points": points,
        "ai_assessment": {
            "finding": f"Significant process drift detected: Cpk dropped to {cap['cpk']} (Alert threshold < 1.00). Injected Nelson Rule 2 violation identified from Batch B26022.",
            "recommended_action": "Quarantine raw material Lot LOT-MCC-8821 and initiate priority calibration on Granulator EQ-GRA-03."
        }
    }

@router.get("/events")
async def get_quality_events(db: AsyncSession = Depends(get_db)):
    """Quality Events deviation board and CAPA tracker."""
    d_res = await db.execute(select(Deviation).order_by(desc(Deviation.created_at)).limit(30))
    deviations = d_res.scalars().all()
    
    c_res = await db.execute(select(CAPA).order_by(desc(CAPA.created_at)).limit(20))
    capas = c_res.scalars().all()

    return {
        "deviations": deviations,
        "capas": capas,
        "root_cause_cluster_banner": {
            "title": "Probable Shared Root Cause Detected",
            "message": "3 open deviations (DEV-2026-1001, DEV-2026-1002, DEV-2026-1004) correlate with excipient Lot LOT-MCC-8821 particle size excursion.",
            "action_label": "Link all 3 to CAPA-2026-501 →"
        }
    }

@router.get("/suppliers")
async def get_supplier_materials(db: AsyncSession = Depends(get_db)):
    """Supplier and Material Risk scorecard."""
    s_res = await db.execute(select(Supplier))
    suppliers = s_res.scalars().all()
    
    l_res = await db.execute(select(MaterialLot).order_by(desc(MaterialLot.created_at)))
    lots = l_res.scalars().all()

    return {
        "suppliers": suppliers,
        "lots": lots
    }

@router.get("/periodic-reviews")
async def get_periodic_reviews():
    """APQR and CPV compilation status."""
    return {
        "apqr_reports": [
            {
                "product": "Atorvastatin 500mg Tablets",
                "campaign": "2025-2026 Annual Review",
                "status": "DRAFT_READY",
                "batches_analyzed": 32,
                "flagged_adverse_trends": 1,
                "adverse_trend_cqa": "Dissolution Q(45) Cpk = 0.88",
                "completeness_pct": 92
            },
            {
                "product": "Metformin ER 1000mg",
                "campaign": "2025-2026 Annual Review",
                "status": "APPROVED",
                "batches_analyzed": 48,
                "flagged_adverse_trends": 0,
                "completeness_pct": 100
            }
        ]
    }

@router.get("/audit-readiness")
async def get_audit_readiness():
    """Inspection Readiness Score and SOP Gap Assessment."""
    return {
        "readiness_score_pct": 88.5,
        "status": "INSPECTION_READY",
        "sop_gaps": [
            {
                "sop_number": "SOP-QA-302",
                "title": "Deviation Investigation & CAPA Timelines",
                "gap_finding": "Time to initiate investigation for Critical deviations exceeded 24-hr threshold in 2 instances.",
                "theme": "FDA Form 483 Theme: Inadequate Deviation Timeliness",
                "remediation": "Update automated alerting in workflow."
            },
            {
                "sop_number": "SOP-MFG-115",
                "title": "Equipment Calibration and Preventive Maintenance",
                "gap_finding": "Granulator EQ-GRA-03 operating past scheduled 6-month calibration interval.",
                "theme": "EU GMP Annex 15 Calibration Verification",
                "remediation": "Execute immediate recalibration and lock out line until QP sign-off."
            }
        ]
    }

@router.post("/import-kaggle")
async def import_kaggle_dataset(
    payload: Dict[str, Any] = None,
    db: AsyncSession = Depends(get_db)
):
    """
    Ingests real-world Kaggle pharmaceutical datasets (CSV) into the relational database.
    """
    from backend.app.seed.kaggle_importer import KagglePharmaImporter
    import os

    file_path = payload.get("file_path") if payload else None
    if not file_path:
        file_path = os.path.join(os.path.dirname(__file__), "..", "seed", "sample_kaggle_pharma_batches.csv")
    
    result = await KagglePharmaImporter.import_csv_data(db, file_path)
    return result
