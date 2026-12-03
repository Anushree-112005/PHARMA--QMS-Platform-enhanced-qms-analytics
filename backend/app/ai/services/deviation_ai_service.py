from datetime import date, datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import select, or_, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.qms import QualityEvent
from backend.app.ai.ai_orchestrator import ai_orchestrator
from backend.app.ai.schemas.common import AIAnalysisRequest, AIAnalysisResult
from backend.app.services.embedding_service import embedding_service
from backend.app.services.hybrid_search import vector_cache

class DeviationAIService:
    """
    Evidence-grounded analytical service for Deviations Management.
    Calculates deterministic SQL metrics and feeds sanitized evidence to AI Orchestrator.
    """

    @classmethod
    async def analyze_deviations(
        cls,
        db: AsyncSession,
        year: Optional[int] = None,
        quarter: Optional[str] = None,
        month: Optional[int] = None,
        department: Optional[str] = None,
        user_id: str = "system",
        user_role: str = "Quality Lead"
    ) -> AIAnalysisResult:
        """
        Executes complete deterministic metrics calculation and AI synthesis for Deviations.
        """
        # 1. Base Query from PostgreSQL
        query = select(QualityEvent).where(QualityEvent.is_deleted == False)
        res = await db.execute(query)
        all_events = res.scalars().all()

        # 2. Date and Department Filtering
        today = date.today()
        filtered = []
        for e in all_events:
            d = e.reported_date
            if not d and (year or quarter or month):
                continue
            if d:
                if year and d.year != year:
                    continue
                if month and d.month != month:
                    continue
                if quarter:
                    q_map = {"Q1": (1, 3), "Q2": (4, 6), "Q3": (7, 9), "Q4": (10, 12)}
                    if quarter in q_map:
                        s_m, e_m = q_map[quarter]
                        if not (s_m <= d.month <= e_m):
                            continue
            if department and department != "ALL":
                dept_norm = (e.department or "").strip().lower()
                target_norm = department.strip().lower()
                if target_norm not in dept_norm and dept_norm not in target_norm:
                    continue
            filtered.append(e)

        # 3. Deterministic Metrics
        total_count = len(filtered)
        open_count = sum(1 for e in filtered if (e.status or "").upper() != "CLOSED")
        closed_count = sum(1 for e in filtered if (e.status or "").upper() == "CLOSED")
        overdue_count = sum(
            1 for e in filtered 
            if (e.status or "").upper() != "CLOSED" and e.target_due_date and e.target_due_date < today
        )
        critical_count = sum(1 for e in filtered if (e.severity or "").lower() == "critical")
        major_count = sum(1 for e in filtered if (e.severity or "").lower() == "major")
        minor_count = sum(1 for e in filtered if (e.severity or "").lower() == "minor")

        # Department breakdown
        dept_counts: Dict[str, int] = {}
        for e in filtered:
            d_name = e.department or "Unassigned"
            dept_counts[d_name] = dept_counts.get(d_name, 0) + 1

        # Equipment frequency breakdown
        eq_counts: Dict[str, int] = {}
        for e in filtered:
            if e.equipment_name:
                eq_counts[e.equipment_name] = eq_counts.get(e.equipment_name, 0) + 1

        metrics = {
            "total_deviations": total_count,
            "open_deviations": open_count,
            "closed_deviations": closed_count,
            "overdue_deviations": overdue_count,
            "critical_severity": critical_count,
            "major_severity": major_count,
            "minor_severity": minor_count,
            "top_departments": dict(sorted(dept_counts.items(), key=lambda x: -x[1])[:5]),
            "repeated_equipment": dict(sorted(eq_counts.items(), key=lambda x: -x[1])[:5])
        }

        # 4. Extract Authorized Evidence Records (Capped for Token Economy)
        evidence_records: List[Dict[str, Any]] = []
        for e in filtered[:15]:
            evidence_records.append({
                "record_no": e.event_no or f"EV-{e.id}",
                "title": e.title or "Quality Deviation",
                "description": f"{e.triage_assessment or ''} {e.immediate_containment or ''}".strip() or e.title,
                "department": e.department or "Quality",
                "severity": e.severity or "Major",
                "status": e.status or "Active",
                "date": e.reported_date.isoformat() if e.reported_date else None,
                "equipment_name": e.equipment_name or "N/A",
                "product_name": e.product_name or "N/A",
                "batch_no": e.batch_no or "N/A"
            })

        # 5. Build AI Request & Call Shared Orchestrator
        req = AIAnalysisRequest(
            module_name="deviation",
            analysis_type="trend_and_recurrence",
            filters={
                "year": year,
                "quarter": quarter,
                "month": month,
                "department": department
            },
            evidence_records=evidence_records,
            deterministic_metrics=metrics,
            user_id=user_id,
            user_role=user_role
        )

        return await ai_orchestrator.analyze(req, db=db)

deviation_ai_service = DeviationAIService()

