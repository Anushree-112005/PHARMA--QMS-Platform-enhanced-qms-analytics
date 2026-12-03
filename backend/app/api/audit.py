from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.models.audit import AuditLog

router = APIRouter(prefix="/audit", tags=["Part 11 Audit Trail"])

@router.get("")
async def get_audit_trail(
    limit: int = Query(50),
    entity_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """
    Append-only 21 CFR Part 11-aligned Audit Trail log query.
    """
    stmt = select(AuditLog).order_by(desc(AuditLog.timestamp))
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    stmt = stmt.limit(limit)
    res = await db.execute(stmt)
    logs = res.scalars().all()
    return logs
