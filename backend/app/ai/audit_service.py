import logging
from typing import Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.audit import log_audit_event

logger = logging.getLogger("pharma_ai.ai_audit_service")

class AIAuditService:
    """
    Persists AI analytical execution runs, model versions, and validation results
    into the immutable 21 CFR Part 11-aligned audit_logs ledger.
    """

    @classmethod
    async def log_run(
        cls,
        db: Optional[AsyncSession],
        analysis_id: str,
        module_name: str,
        analysis_type: str,
        user_id: str,
        user_role: str,
        filters: Dict[str, Any],
        model_name: str,
        prompt_version: str,
        status: str,
        validation_status: str,
        verified_evidence_ids: list[str],
        duration_ms: Optional[int],
        error_message: Optional[str] = None
    ) -> None:
        """Records an immutable audit event for an AI inference run."""
        if not db:
            logger.info("Audit log skipped (no active DB session passed): Run %s", analysis_id)
            return

        try:
            before_state = {
                "module": module_name,
                "analysis_type": analysis_type,
                "filters": filters,
                "prompt_version": prompt_version
            }
            after_state = {
                "status": status,
                "validation_status": validation_status,
                "verified_evidence_count": len(verified_evidence_ids),
                "verified_evidence_ids": verified_evidence_ids[:10],
                "model_name": model_name,
                "duration_ms": duration_ms,
                "error_message": error_message
            }

            await log_audit_event(
                db=db,
                action=f"AI_{module_name.upper()}_ANALYZE",
                entity_type="ai_analysis_run",
                entity_id=analysis_id,
                performed_by=user_id or "system",
                user_role=user_role or "Quality Auditor",
                reason=f"AI-assisted analytical evaluation of {module_name} records",
                before_state=before_state,
                after_state=after_state,
                is_agent=True,
                agent_run_id=analysis_id
            )
            await db.commit()
        except Exception as e:
            logger.error("Failed to write AI audit event for run %s: %s", analysis_id, str(e))

ai_audit_service = AIAuditService()

