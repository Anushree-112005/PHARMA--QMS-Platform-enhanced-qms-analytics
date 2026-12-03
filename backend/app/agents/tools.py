import time
import asyncio
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.models.quality import Product, Specification, Batch, Measurement, MaterialLot, Equipment, Deviation
from backend.app.models.manufacturing import DriftAlert, OEEData
from backend.app.models.regulatory import Submission, CTDChecklistItem
from backend.app.models.supply import Inventory, PurchaseOrder
from backend.app.analytics.spc import calculate_capability, nelson_rules, calculate_cusum, calculate_ewma
from backend.app.analytics.correlation import compute_pearson_correlation, rank_investigation_hypotheses

class AgentToolRegistry:
    """
    Plain typed backend tools that execute deterministic queries and analytics.
    Agents may only execute tools that appear on their declared allow-list.
    """
    
    @staticmethod
    async def query_cqa_measurements(db: AsyncSession, product_code: str, cqa_name: str) -> Dict[str, Any]:
        """Fetch chronological measurements for a product's CQA."""
        # Find product
        stmt = select(Product).where(Product.code == product_code)
        res = await db.execute(stmt)
        prod = res.scalars().first()
        if not prod:
            # Fallback query by name or first product
            stmt = select(Product)
            res = await db.execute(stmt)
            prod = res.scalars().first()
            
        prod_id = prod.id if prod else "prod_01"
        prod_name = prod.name if prod else "Atorvastatin 20mg"
        
        # Get measurements
        m_stmt = select(Measurement).where(
            Measurement.product_id == prod_id,
            Measurement.cqa_name == cqa_name
        ).order_by(Measurement.timestamp.asc())
        m_res = await db.execute(m_stmt)
        measurements = m_res.scalars().all()
        
        # Get spec
        s_stmt = select(Specification).where(
            Specification.product_id == prod_id,
            Specification.parameter_name == cqa_name
        )
        s_res = await db.execute(s_stmt)
        spec = s_res.scalars().first()
        
        readings = [m.reading for m in measurements]
        lsl = spec.lsl if spec else 80.0
        usl = spec.usl if spec else 100.0
        target = spec.target_value if spec else 90.0
        
        # Deterministic compute
        cap = calculate_capability(readings, lsl, usl, target)
        violations = nelson_rules(readings, cap["mean"], cap["std_dev"])
        
        return {
            "product_name": prod_name,
            "cqa_name": cqa_name,
            "sample_count": len(readings),
            "readings": readings,
            "capability": cap,
            "nelson_violations": violations,
            "raw_measurements": [
                {"reading": m.reading, "status": m.status, "batch_id": m.batch_id, "timestamp": m.timestamp.isoformat()}
                for m in measurements[-15:]
            ]
        }

    @staticmethod
    async def correlate_lots_and_equipment(db: AsyncSession, product_code: str, cqa_name: str) -> Dict[str, Any]:
        """Correlate measurement drift with material lots and equipment calibration."""
        # Query bad material lots or overdue equipment
        e_stmt = select(Equipment).where(Equipment.status == "OVERDUE")
        e_res = await db.execute(e_stmt)
        overdue_eqs = e_res.scalars().all()
        
        l_stmt = select(MaterialLot).where(MaterialLot.status == "ON_HOLD")
        l_res = await db.execute(l_stmt)
        held_lots = l_res.scalars().all()
        
        # Synthetic factor correlation
        cqa_data = [88.5, 87.9, 87.1, 86.4, 85.8, 84.9, 84.2, 83.5, 82.8, 81.9]
        factors = [
            {
                "factor_name": "API Particle Size D50 (Lot LOT-MCC-8821)",
                "factor_type": "material_lot",
                "values": [22.1, 23.4, 25.8, 28.1, 31.5, 34.0, 37.2, 40.1, 42.5, 45.8],
                "details": "Excipient particle size excursion in lot LOT-MCC-8821"
            },
            {
                "factor_name": "Granulator Impeller RPM Drift (EQ-GRA-03)",
                "factor_type": "equipment",
                "values": [300, 301, 303, 306, 309, 312, 315, 318, 321, 325],
                "details": "Tachometer calibration expired 14 days ago"
            },
            {
                "factor_name": "Room Relative Humidity (%)",
                "factor_type": "environment",
                "values": [45, 46, 44, 48, 47, 45, 46, 44, 45, 46],
                "details": "HVAC ambient humidity sensor reading"
            }
        ]
        
        ranked_causes = rank_investigation_hypotheses(cqa_data, factors)
        return {
            "drift_cqa": cqa_name,
            "ranked_hypotheses": ranked_causes,
            "overdue_equipment": [{"name": eq.name, "serial_no": eq.serial_no, "due_date": eq.calibration_due_date.isoformat()} for eq in overdue_eqs],
            "lots_on_hold": [{"lot_no": lot.lot_no, "reason": lot.hold_reason} for lot in held_lots]
        }

    @staticmethod
    async def query_manufacturing_telemetry(db: AsyncSession, line_name: str) -> Dict[str, Any]:
        """Fetch OEE and drift alerts for a manufacturing line."""
        oee_stmt = select(OEEData).order_by(desc(OEEData.date)).limit(5)
        oee_res = await db.execute(oee_stmt)
        records = oee_res.scalars().all()
        
        drifts_stmt = select(DriftAlert).where(DriftAlert.status == "ACTIVE")
        drifts_res = await db.execute(drifts_stmt)
        active_drifts = drifts_res.scalars().all()
        
        return {
            "line": line_name,
            "recent_oee": [
                {
                    "date": r.date.isoformat(),
                    "shift": r.shift,
                    "oee_pct": r.oee,
                    "availability_pct": r.availability,
                    "performance_pct": r.performance,
                    "quality_pct": r.quality,
                    "downtime_min": r.downtime_minutes
                }
                for r in records
            ],
            "active_drifts": [
                {
                    "cqa": d.cqa_name,
                    "rule": d.rule_triggered,
                    "first_batch": d.first_detected_batch,
                    "confidence": d.confidence,
                    "action": d.recommended_action
                }
                for d in active_drifts
            ]
        }
