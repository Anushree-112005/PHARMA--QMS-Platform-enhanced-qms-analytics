from datetime import date, datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.quality import CAPA
from backend.app.models.qms import EffectivenessCheck
from backend.app.ai.ai_orchestrator import ai_orchestrator
from backend.app.ai.schemas.common import AIAnalysisRequest, AIAnalysisResult

class CAPAAIService:
    """
    Evidence-grounded analytical service for CAPA Management Analytics.
    Calculates deterministic recurrence indicators and effectiveness evidence availability.
    """

    @classmethod
    async def analyze_capas(
        cls,
        db: AsyncSession,
        capa_id: Optional[str] = None,
        year: Optional[int] = None,
        department: Optional[str] = None,
        user_id: str = "system",
        user_role: str = "CAPA Owner"
    ) -> AIAnalysisResult:
        today = date.today()

        # 1. Query CAPAs
        query = select(CAPA).where(CAPA.is_deleted == False)
        if capa_id:
            query = query.where(or_(CAPA.id == capa_id, CAPA.capa_no == capa_id))
        res = await db.execute(query)
        all_capas = res.scalars().all()

        # 2. Query Effectiveness Checks to compute deterministic recurrence
        eff_res = await db.execute(select(EffectivenessCheck).where(EffectivenessCheck.is_deleted == False))
        all_eff_checks = eff_res.scalars().all()
        eff_by_capa_id: Dict[str, List[EffectivenessCheck]] = {}
        for ec in all_eff_checks:
            eff_by_capa_id.setdefault(ec.capa_id, []).append(ec)
            eff_by_capa_id.setdefault(ec.capa_no, []).append(ec)

        # 3. Filter CAPAs
        filtered = []
        for c in all_capas:
            if year:
                c_date = c.due_date or (c.created_at.date() if c.created_at else None)
                if c_date and c_date.year != year:
                    continue
            filtered.append(c)

        # 4. Deterministic Calculations
        total = len(filtered)
        open_count = sum(1 for c in filtered if c.status not in ("Closed", "Completed"))
        closed_count = sum(1 for c in filtered if c.status in ("Closed", "Completed"))
        overdue_count = sum(1 for c in filtered if c.status not in ("Closed", "Completed") and c.due_date and c.due_date < today)
        corrective_count = sum(1 for c in filtered if "corr" in (c.category or "").lower())
        preventive_count = sum(1 for c in filtered if "prev" in (c.category or "").lower())

        # Recurrence and Evidence completeness indicators
        recurrence_count = 0
        lacking_evidence_count = 0
        for c in filtered:
            checks = eff_by_capa_id.get(c.id, []) or eff_by_capa_id.get(c.capa_no, [])
            if any(chk.recurrence_observed for chk in checks):
                recurrence_count += 1
            if not checks and not c.effectiveness_check:
                lacking_evidence_count += 1

        metrics = {
            "total_capas": total,
            "open_capas": open_count,
            "closed_capas": closed_count,
            "overdue_capas": overdue_count,
            "corrective_actions": corrective_count,
            "preventive_actions": preventive_count,
            "capas_with_recurrence_observed": recurrence_count,
            "capas_lacking_effectiveness_evidence": lacking_evidence_count
        }

        # 5. Build Evidence Records (Optimized for 8 GB RAM / Low-latency CPU inference)
        evidence_records: List[Dict[str, Any]] = []
        for c in filtered[:6]:
            checks = eff_by_capa_id.get(c.id, []) or eff_by_capa_id.get(c.capa_no, [])
            recurrence_str = "RECURRENCE_OBSERVED" if any(chk.recurrence_observed for chk in checks) else "NO_RECURRENCE_LOGGED"
            desc = (
                f"Action Plan: {c.action_plan or 'Unspecified'}. "
                f"Effectiveness Criteria: {c.effectiveness_check or 'Pending'}. "
                f"Check Status: {recurrence_str}."
            )
            evidence_records.append({
                "record_no": c.capa_no or f"CAPA-{c.id}",
                "title": c.title or "Corrective & Preventive Action",
                "description": desc[:300],
                "department": "Quality Assurance",
                "severity": c.category or "Corrective",
                "status": c.status or "Open",
                "date": c.due_date.isoformat() if c.due_date else None,
                "owner": c.owner or "QA"
            })

        req = AIAnalysisRequest(
            module_name="capa",
            analysis_type="recurrence_and_effectiveness",
            filters={
                "capa_id": capa_id,
                "year": year,
                "department": department
            },
            evidence_records=evidence_records,
            deterministic_metrics=metrics,
            user_id=user_id,
            user_role=user_role
        )

        return await ai_orchestrator.analyze(req, db=db)

capa_ai_service = CAPAAIService()

