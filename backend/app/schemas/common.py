from typing import Optional, List, Dict, Any, Literal
from pydantic import BaseModel, Field

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_role: str
    username: str

class UserProfile(BaseModel):
    id: str
    username: str
    email: str
    role: str
    department: Optional[str] = "Quality Assurance"
    full_name: Optional[str] = None
    account_status: Optional[str] = "ACTIVE"
    permissions: Optional[List[str]] = []

class ActionApprovalRequest(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    password: str
    reason: str = Field(..., min_length=10, description="Required electronic signature reason")

class WhatIfRequest(BaseModel):
    demand_surge_pct: float = 0.0
    supplier_delay_days: int = 0
    line_downtime_days: int = 0

class JobCreateRequest(BaseModel):
    name: str
    profile: str = "batch_record_review"
    document_count: int = 100
