from datetime import datetime, timezone
from typing import Optional, Any, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.models.audit import AuditLog

async def log_audit_event(
    db: AsyncSession,
    action: str,
    entity_type: str,
    entity_id: str,
    performed_by: str,
    user_role: str,
    reason: Optional[str] = None,
    before_state: Optional[Dict[str, Any]] = None,
    after_state: Optional[Dict[str, Any]] = None,
    is_agent: bool = False,
    agent_run_id: Optional[str] = None
) -> AuditLog:
    """
    Append-only 21 CFR Part 11-aligned audit trail logger.
    Records who, what, when, why, before/after snapshot, and human/agent origin.
    """
    log_entry = AuditLog(
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        performed_by=performed_by,
        user_role=user_role,
        reason=reason or "System transaction",
        before_state=before_state,
        after_state=after_state,
        is_agent=is_agent,
        agent_run_id=agent_run_id,
        timestamp=datetime.now(timezone.utc)
    )
    db.add(log_entry)
    await db.flush()
    return log_entry
