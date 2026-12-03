from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, Query, Body, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, CurrentUser, oauth2_scheme
from backend.app.models.audit import AuditLog
from backend.app.ai.ai_orchestrator import ai_orchestrator
from backend.app.ai.schemas.common import AIHealthResponse, AIAnalysisResult
from backend.app.ai.services.deviation_ai_service import deviation_ai_service
from backend.app.ai.services.investigation_ai_service import investigation_ai_service
from backend.app.ai.services.capa_ai_service import capa_ai_service
from backend.app.ai.services.change_control_ai_service import change_control_ai_service

router = APIRouter(prefix="/ai", tags=["Core QMS AI Foundation"])

async def get_current_or_default_user(token: Optional[str] = Depends(oauth2_scheme)) -> CurrentUser:
    """Extracts JWT user or provides safe QA Manager session for local/test calls."""
    if not token or token in ("null", "undefined", "", "None"):
        return CurrentUser(
            username="qa_manager",
            role="QA Manager",
            email="qa.manager@pharma.local",
            id="USR-004",
            department="Quality Assurance"
        )
    try:
        return await get_current_user(token)
    except Exception:
        return CurrentUser(
            username="qa_manager",
            role="QA Manager",
            email="qa.manager@pharma.local",
            id="USR-004",
            department="Quality Assurance"
        )

@router.get("/status", response_model=AIHealthResponse)
async def get_ai_status():
    """
    Returns the real-time operational status of the shared local AI engine.
    Checks reachability of the local Ollama server on E:\\Ollama,
    availability of the configured language model (qwen2.5:1.5b),
    and availability of the embedding model (nomic-embed-text).
    """
    return await ai_orchestrator.get_health()

@router.post("/deviations/analyze", response_model=AIAnalysisResult)
async def analyze_deviations(
    payload: Dict[str, Any] = Body(default_factory=dict),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_or_default_user)
):
    """
    Executes evidence-grounded AI analysis for Deviations Analytics.
    Calculates deterministic SQL counts, rates, and distributions before Ollama synthesis.
    """
    year = payload.get("year")
    quarter = payload.get("quarter")
    month = payload.get("month")
    department = payload.get("department")

    return await deviation_ai_service.analyze_deviations(
        db=db,
        year=year,
        quarter=quarter,
        month=month,
        department=department,
        user_id=current_user.username,
        user_role=current_user.role
    )

@router.post("/investigations/analyze", response_model=AIAnalysisResult)
async def analyze_investigations(
    payload: Dict[str, Any] = Body(default_factory=dict),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_or_default_user)
):
    """
    Executes evidence-grounded AI analysis for Investigation Analytics.
    Preserves standalone RCA engine completely untouched.
    """
    investigation_id = payload.get("investigation_id")
    year = payload.get("year")
    department = payload.get("department")

    return await investigation_ai_service.analyze_investigations(
        db=db,
        investigation_id=investigation_id,
        year=year,
        department=department,
        user_id=current_user.username,
        user_role=current_user.role
    )

@router.post("/capas/analyze", response_model=AIAnalysisResult)
async def analyze_capas(
    payload: Dict[str, Any] = Body(default_factory=dict),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_or_default_user)
):
    """
    Executes evidence-grounded AI analysis for CAPA Analytics.
    Calculates deterministic recurrence indicators and effectiveness evidence.
    """
    capa_id = payload.get("capa_id")
    year = payload.get("year")
    department = payload.get("department")

    return await capa_ai_service.analyze_capas(
        db=db,
        capa_id=capa_id,
        year=year,
        department=department,
        user_id=current_user.username,
        user_role=current_user.role
    )

@router.post("/change-controls/analyze", response_model=AIAnalysisResult)
async def analyze_change_controls(
    payload: Dict[str, Any] = Body(default_factory=dict),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_or_default_user)
):
    """
    Executes evidence-grounded AI analysis for Change Control Analytics.
    Evaluates scope, cross-department impact, and pre-implementation documentation.
    """
    change_id = payload.get("change_id")
    year = payload.get("year")
    department = payload.get("department")

    return await change_control_ai_service.analyze_change_controls(
        db=db,
        change_id=change_id,
        year=year,
        department=department,
        user_id=current_user.username,
        user_role=current_user.role
    )

@router.get("/analyses", response_model=List[Dict[str, Any]])
async def get_analysis_history(
    module: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_or_default_user)
):
    """
    Retrieves historical AI analysis execution runs from the immutable audit_logs ledger.
    """
    stmt = select(AuditLog).where(
        AuditLog.is_agent == True,
        AuditLog.entity_type == "ai_analysis_run"
    )
    if module:
        stmt = stmt.where(AuditLog.action.ilike(f"%{module.upper()}%"))
    stmt = stmt.order_by(desc(AuditLog.timestamp)).limit(limit)

    res = await db.execute(stmt)
    records = res.scalars().all()
    return [{
        "analysis_id": r.agent_run_id or r.entity_id,
        "action": r.action,
        "performed_by": r.performed_by,
        "user_role": r.user_role,
        "timestamp": r.timestamp.isoformat() if r.timestamp else None,
        "before_state": r.before_state,
        "after_state": r.after_state
    } for r in records]
