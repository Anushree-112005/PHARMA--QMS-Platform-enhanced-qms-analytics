from datetime import date, datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.qms import Investigation
from backend.app.ai.ai_orchestrator import ai_orchestrator
from backend.app.ai.schemas.common import AIAnalysisRequest, AIAnalysisResult

class InvestigationAIService:
    """
    Evidence-grounded analytical service for Investigation Analytics.
    Evaluates investigation dossier completeness, timeline delays, and evidence gaps.
    Preserves standalone RCA engine untouched.
    """

    @classmethod
    async def analyze_investigations(
        cls,
        db: AsyncSession,
        investigation_id: Optional[str] = None,
        year: Optional[int] = None,
        department: Optional[str] = None,
        user_id: str = "system",
        user_role: str = "Lead Investigator"
    ) -> AIAnalysisResult:
        today = date.today()

        if investigation_id:
            # Single investigation dossier deep dive
            query = select(Investigation).where(
                or_(Investigation.id == investigation_id, Investigation.investigation_no == investigation_id),
                Investigation.is_deleted == False
            )
            res = await db.execute(query)
            inv = res.scalars().first()
            if not inv:
                all_invs = []
            else:
                all_invs = [inv]
        else:
            query = select(Investigation).where(Investigation.is_deleted == False)
            res = await db.execute(query)
            all_invs = res.scalars().all()

        # Apply department & year filter
        filtered: List[Investigation] = []
        for i in all_invs:
            if department and department != "ALL":
                dept_norm = (i.department or "").strip().lower()
                target_norm = department.strip().lower()
                if target_norm not in dept_norm and dept_norm not in target_norm:
                    continue
            if year and i.assigned_date and i.assigned_date.year != year:
                continue
            filtered.append(i)

        # Deterministic metrics
        total = len(filtered)
        pending = sum(1 for i in filtered if i.status not in ("Closed", "Approved"))
        completed = sum(1 for i in filtered if i.status in ("Closed", "Approved"))
        overdue = sum(1 for i in filtered if i.status not in ("Closed", "Approved") and i.due_date and i.due_date < today)
        lab_errors = sum(1 for i in filtered if i.lab_error_identified)
        phase2_count = sum(1 for i in filtered if "Phase II" in (i.investigation_type or ""))

        # Completeness checks
        missing_findings = sum(1 for i in filtered if not i.findings_summary)
        missing_evidence = sum(1 for i in filtered if not i.supporting_evidence)

        metrics = {
            "total_investigations": total,
            "pending_investigations": pending,
            "completed_investigations": completed,
            "overdue_investigations": overdue,
            "lab_error_count": lab_errors,
            "phase_2_escalations": phase2_count,
            "records_lacking_formal_findings": missing_findings,
            "records_lacking_attached_evidence": missing_evidence
        }

        # Evidence records payload
        evidence_records: List[Dict[str, Any]] = []
        for i in filtered[:12]:
            desc = (
                f"{i.findings_summary or ''} "
                f"{i.manufacturing_hypothesis or ''} "
                f"{i.lab_error_details or ''}"
            ).strip() or "Standard quality non-conformance investigation."
            evidence_records.append({
                "record_no": i.investigation_no or f"INV-{i.id}",
                "title": i.title or "Quality Investigation",
                "description": desc[:300],
                "department": i.department or "Quality Assurance",
                "severity": i.investigation_type or "Phase I",
                "status": i.status or "In Progress",
                "date": i.assigned_date.isoformat() if i.assigned_date else None,
                "due_date": i.due_date.isoformat() if i.due_date else None,
                "lead_investigator": i.lead_investigator or "Unassigned"
            })

        req = AIAnalysisRequest(
            module_name="investigation",
            analysis_type="dossier_completeness_and_evidence",
            filters={
                "investigation_id": investigation_id,
                "year": year,
                "department": department
            },
            evidence_records=evidence_records,
            deterministic_metrics=metrics,
            user_id=user_id,
            user_role=user_role
        )

        return await ai_orchestrator.analyze(req, db=db)

investigation_ai_service = InvestigationAIService()

