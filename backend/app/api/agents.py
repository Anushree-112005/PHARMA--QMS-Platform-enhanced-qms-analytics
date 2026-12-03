import json
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, CurrentUser
from backend.app.services.qms_workflow import authorize, reauth
from backend.app.core.audit import log_audit_event
from backend.app.models.agent import AgentRun, AgentStep, Evidence, Recommendation
from backend.app.agents.definitions import get_agent_by_name
from backend.app.schemas.common import ActionApprovalRequest

router = APIRouter(prefix="/agents", tags=["Agent Framework"])

@router.get("/list")
async def list_lead_agents():
    """Returns the four lead agents with their roles and allowed tools."""
    return [
        {
            "id": "quality",
            "name": "Quality Investigator",
            "module": "Quality AI",
            "role": "Quality",
            "specialist_skills": ["Batch Record Review", "Deviation Triage & CAPA", "Supplier Risk", "APQR Compiler", "SOP Gap Assessment"]
        },
        {
            "id": "manufacturing",
            "name": "Process Intelligence Agent",
            "module": "Manufacturing AI",
            "role": "Manufacturing",
            "specialist_skills": ["Yield Analyst", "OEE Analyst", "Process Drift Detector"]
        },
        {
            "id": "regulatory",
            "name": "Regulatory Readiness Agent",
            "module": "Regulatory AI",
            "role": "Regulatory",
            "specialist_skills": ["Submission Readiness Checker", "Registration Tracker", "Commitments Tracker"]
        },
        {
            "id": "supply",
            "name": "Supply & Demand Agent",
            "module": "Supply Chain AI",
            "role": "Supply",
            "specialist_skills": ["Demand Forecaster", "Supply Risk Monitor", "Capacity Planner"]
        }
    ]

@router.get("/stream")
async def stream_agent_execution(
    agent_id: str = Query("quality"),
    query: str = Query("Investigate dissolution drift on Atorvastatin Stage II"),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Server-Sent Events (SSE) streaming endpoint for agent step traces and tokens.
    """
    agent = get_agent_by_name(agent_id)
    
    async def event_generator():
        try:
            async for update in agent.run(db, query, current_user.username, current_user.role):
                data_str = json.dumps(update)
                yield f"data: {data_str}\n\n"
        except Exception as e:
            err_json = json.dumps({"type": "error", "message": str(e)})
            yield f"data: {err_json}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

@router.get("/runs")
async def get_agent_runs(db: AsyncSession = Depends(get_db)):
    """Past agent execution traces and latency metrics."""
    res = await db.execute(select(AgentRun).order_by(desc(AgentRun.start_time)).limit(20))
    runs = res.scalars().all()
    return runs

@router.get("/recommendations")
async def get_pending_recommendations(db: AsyncSession = Depends(get_db)):
    """Approval queue: proposals waiting for human approval."""
    res = await db.execute(select(Recommendation).order_by(desc(Recommendation.created_at)))
    recs = res.scalars().all()
    return recs

@router.post("/recommendations/{rec_id}/decision")
async def decide_recommendation(
    rec_id: str,
    req: ActionApprovalRequest = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    21 CFR Part 11-aligned human approval / rejection of AI recommendations.
    Enforces electronic signature with timestamp, user ID, role, and reason.
    """
    res = await db.execute(select(Recommendation).where(Recommendation.id == rec_id))
    rec = res.scalars().first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")

    authorize(current_user, True)
    reauth(current_user, req.password)
    if rec.status != "PENDING":
        raise HTTPException(409, "This recommendation has already been decided.")
    before_state = {"status": rec.status}
    rec.status = req.decision.upper()
    rec.human_decision_by = current_user.username
    rec.human_decision_reason = req.reason
    rec.decided_at = datetime.now(timezone.utc)

    # Append to Part 11 Audit Trail
    await log_audit_event(
        db=db,
        action=f"RECOMMENDATION_{req.decision.upper()}",
        entity_type="Recommendation",
        entity_id=rec.id,
        performed_by=current_user.username,
        user_role=current_user.role,
        reason=req.reason,
        before_state=before_state,
        after_state={"status": rec.status, "reason": req.reason},
        is_agent=False
    )

    await db.commit()
    return {
        "id": rec.id,
        "title": rec.title,
        "status": rec.status,
        "decided_by": rec.human_decision_by,
        "reason": rec.human_decision_reason,
        "decided_at": rec.decided_at.isoformat()
    }
