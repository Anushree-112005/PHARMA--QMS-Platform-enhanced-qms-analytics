from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.models.job import SystemEvent

router = APIRouter(prefix="/events", tags=["Cross-Module Events"])

@router.get("")
async def get_system_events(
    limit: int = Query(25),
    module: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """
    Unified Cross-Module Event Timeline (Section 12):
    Lot on hold, drift detected, commitment due, stockout risk.
    """
    stmt = select(SystemEvent).order_by(desc(SystemEvent.timestamp))
    if module:
        stmt = stmt.where(SystemEvent.module == module)
    stmt = stmt.limit(limit)
    res = await db.execute(stmt)
    events = res.scalars().all()
    return events
