from datetime import date, datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.qms import ChangeControl
from backend.app.ai.ai_orchestrator import ai_orchestrator
from backend.app.ai.schemas.common import AIAnalysisRequest, AIAnalysisResult

class ChangeControlAIService:
    """
    Evidence-grounded analytical service for Change Control Analytics.
    Evaluates change scope, cross-department impact, risk signals, and pre-implementation gaps.
    """

    @classmethod
    async def analyze_change_controls(
        cls,
        db: AsyncSession,
        change_id: Optional[str] = None,
        year: Optional[int] = None,
        department: Optional[str] = None,
        user_id: str = "system",
        user_role: str = "Change Lead"
    ) -> AIAnalysisResult:
        today = date.today()

        query = select(ChangeControl).where(ChangeControl.is_deleted == False)
        if change_id:
            query = query.where(or_(ChangeControl.id == change_id, ChangeControl.change_no == change_id))
        res = await db.execute(query)
        all_changes = res.scalars().all()

        filtered = []
        for cc in all_changes:
            if department and department != "ALL":
                dept_norm = (cc.department or "").strip().lower()
                target_norm = department.strip().lower()
                if target_norm not in dept_norm and dept_norm not in target_norm:
                    continue
            if year and cc.proposed_date and cc.proposed_date.year != year:
                continue
            filtered.append(cc)

        # Deterministic metrics
        total = len(filtered)
        open_count = sum(1 for cc in filtered if cc.status not in ("Closed", "Approved", "Rejected"))
        completed_count = sum(1 for cc in filtered if cc.status in ("Closed", "Approved"))
        overdue_count = sum(1 for cc in filtered if cc.status not in ("Closed", "Approved", "Rejected") and cc.target_completion_date and cc.target_completion_date < today)
        permanent_count = sum(1 for cc in filtered if "perm" in (cc.change_type or "").lower())
        temporary_count = sum(1 for cc in filtered if "temp" in (cc.change_type or "").lower())
        major_count = sum(1 for cc in filtered if (cc.classification or "").lower() == "major")
        moderate_count = sum(1 for cc in filtered if (cc.classification or "").lower() == "moderate")
        minor_count = sum(1 for cc in filtered if (cc.classification or "").lower() == "minor")

        # Missing impact assessment
        lacking_impact = sum(1 for cc in filtered if not cc.impact_assessment)

        metrics = {
            "total_changes": total,
            "open_changes": open_count,
            "completed_changes": completed_count,
            "overdue_changes": overdue_count,
            "permanent_changes": permanent_count,
            "temporary_changes": temporary_count,
            "major_classification": major_count,
            "moderate_classification": moderate_count,
            "minor_classification": minor_count,
            "records_lacking_formal_impact_assessment": lacking_impact
        }

        evidence_records: List[Dict[str, Any]] = []
        for cc in filtered[:12]:
            desc = (
                f"{cc.description_of_change or ''} "
                f"Justification: {cc.justification or 'None'}."
            ).strip()
            evidence_records.append({
                "record_no": cc.change_no or f"CC-{cc.id}",
                "title": cc.title or "Change Control",
                "description": desc[:300],
                "department": cc.department or "Quality",
                "severity": cc.classification or "Moderate",
                "status": cc.status or "Proposed",
                "date": cc.proposed_date.isoformat() if cc.proposed_date else None,
                "due_date": cc.target_completion_date.isoformat() if cc.target_completion_date else None,
                "initiator": cc.initiator or "User"
            })

        req = AIAnalysisRequest(
            module_name="change_control",
            analysis_type="impact_and_dependency_review",
            filters={
                "change_id": change_id,
                "year": year,
                "department": department
            },
            evidence_records=evidence_records,
            deterministic_metrics=metrics,
            user_id=user_id,
            user_role=user_role
        )

        return await ai_orchestrator.analyze(req, db=db)

change_control_ai_service = ChangeControlAIService()

