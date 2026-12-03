from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.core.database import get_db
from backend.app.models.regulatory import Submission, CTDChecklistItem, Registration, Commitment
from backend.app.models.quality import Product

router = APIRouter(prefix="/regulatory", tags=["Regulatory AI"])

@router.get("/submissions")
async def get_submissions(db: AsyncSession = Depends(get_db)):
    """Submissions readiness overview and dossier status."""
    s_res = await db.execute(select(Submission))
    subs = s_res.scalars().all()
    
    result = []
    for s in subs:
        c_res = await db.execute(select(CTDChecklistItem).where(CTDChecklistItem.submission_id == s.id))
        items = c_res.scalars().all()
        
        complete = sum(1 for i in items if i.status == "COMPLETE")
        partial = sum(1 for i in items if i.status == "PARTIAL")
        missing = sum(1 for i in items if i.status == "MISSING")
        
        result.append({
            "id": s.id,
            "dossier_name": s.dossier_name,
            "type": s.submission_type,
            "market": s.market,
            "authority": s.authority,
            "status": s.status,
            "readiness_score": s.readiness_score,
            "target_date": s.target_date.isoformat(),
            "checklist": {
                "total": len(items),
                "complete": complete,
                "partial": partial,
                "missing": missing,
                "items": items
            }
        })
    return result

@router.get("/registrations")
async def get_registrations(db: AsyncSession = Depends(get_db)):
    """Product x Market registration matrix and upcoming renewals."""
    r_res = await db.execute(select(Registration))
    regs = r_res.scalars().all()
    return regs

@router.get("/commitments")
async def get_commitments(db: AsyncSession = Depends(get_db)):
    """Post-approval commitments and inspection response tracking."""
    c_res = await db.execute(select(Commitment))
    commitments = c_res.scalars().all()
    return commitments

@router.get("/signals")
async def get_regulatory_signals():
    """Global health authority observation and warning letter themes."""
    return [
        {
            "authority": "FDA",
            "theme": "Data Integrity & Audit Trail Review in Automated Systems",
            "citation": "21 CFR 211.68(b)",
            "impact_rating": "HIGH",
            "relevance": "Applies directly to Line 2 & 3 SCADA event logs. Recommend quarterly audit trail reviews."
        },
        {
            "authority": "EMA",
            "theme": "Cross-Contamination Controls for Shared Granulation Equipment",
            "citation": "EudraLex Volume 4 Chapter 5",
            "impact_rating": "MEDIUM",
            "relevance": "Cleaning validation protocol for Diosna granulator EQ-GRA-03 must reflect multi-product matrix."
        }
    ]
