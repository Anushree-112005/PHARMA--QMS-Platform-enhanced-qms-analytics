"""
PharmaAI Analytics Platform Role-Based Access Control (RBAC) and Permission Governance.
Supports the 7 Confirmed Analytics Platform Roles:
1. Platform Administrator
2. Data Ingestion Operator
3. QMS Analyst
4. Investigator
5. QA Analysis Reviewer
6. Management Viewer
7. Read-Only Auditor

Preserves legacy role constants for regression compatibility.
Guarantees backend-level authority checks, self-review prohibition on AI investigations,
and explicitly prevents manual transactional creation of external QMS records.
"""

from typing import List, Dict, Any, Optional
from fastapi import HTTPException, status
from backend.app.core.security import CurrentUser

# 7 Confirmed Analytics Platform Roles
ROLE_PLATFORM_ADMIN = "Platform Administrator"
ROLE_INGESTION_OPERATOR = "Data Ingestion Operator"
ROLE_QMS_ANALYST = "QMS Analyst"
ROLE_INVESTIGATOR = "Investigator"
ROLE_QA_ANALYSIS_REVIEWER = "QA Analysis Reviewer"
ROLE_MANAGEMENT_VIEWER = "Management Viewer"
ROLE_AUDITOR = "Auditor / Read-Only User"

# Legacy GxP Roles preserved for backward test compatibility
ROLE_SYSTEM_ADMIN = "System Administrator"
ROLE_MASTER_DATA_ADMIN = "QMS Master Data Administrator"
ROLE_BATCH_COORDINATOR = "Production / Batch Coordinator"
ROLE_QC_ANALYST = "QC Analyst / Lab Analyst"
ROLE_QA_OFFICER = "QA Officer / QMS Coordinator"
ROLE_CAPA_OWNER = "Department / CAPA Action Owner"
ROLE_QA_MANAGER = "QA Manager / Authorized Approver"
ROLE_DOC_CONTROLLER = "Document Controller"
ROLE_QC_REVIEWER = "QC Reviewer"

ALL_ROLES = [
    ROLE_PLATFORM_ADMIN,
    ROLE_INGESTION_OPERATOR,
    ROLE_QMS_ANALYST,
    ROLE_INVESTIGATOR,
    ROLE_QA_ANALYSIS_REVIEWER,
    ROLE_MANAGEMENT_VIEWER,
    ROLE_AUDITOR,
    ROLE_SYSTEM_ADMIN,
    ROLE_MASTER_DATA_ADMIN,
    ROLE_BATCH_COORDINATOR,
    ROLE_QC_ANALYST,
    ROLE_QA_OFFICER,
    ROLE_CAPA_OWNER,
    ROLE_QA_MANAGER,
    ROLE_DOC_CONTROLLER,
    ROLE_QC_REVIEWER
]

ROLE_ALIASES = {
    "admin": ROLE_SYSTEM_ADMIN,
    "platform administrator": ROLE_PLATFORM_ADMIN,
    "system administrator": ROLE_SYSTEM_ADMIN,
    "data ingestion operator": ROLE_INGESTION_OPERATOR,
    "ingestion operator": ROLE_INGESTION_OPERATOR,
    "ingestion": ROLE_INGESTION_OPERATOR,
    "qms analyst": ROLE_QMS_ANALYST,
    "analyst": ROLE_QMS_ANALYST,
    "qc": ROLE_QC_ANALYST,
    "qc analyst": ROLE_QC_ANALYST,
    "qc analyst / lab analyst": ROLE_QC_ANALYST,
    "qc reviewer": ROLE_QC_REVIEWER,
    "manufacturing": ROLE_BATCH_COORDINATOR,
    "batch coordinator": ROLE_BATCH_COORDINATOR,
    "production / batch coordinator": ROLE_BATCH_COORDINATOR,
    "qa officer": ROLE_QA_OFFICER,
    "qa officer / qms coordinator": ROLE_QA_OFFICER,
    "investigator": ROLE_INVESTIGATOR,
    "qa manager": ROLE_QA_MANAGER,
    "qa manager / authorized approver": ROLE_QA_MANAGER,
    "quality manager": ROLE_QA_MANAGER,
    "qa analysis reviewer": ROLE_QA_ANALYSIS_REVIEWER,
    "management viewer": ROLE_MANAGEMENT_VIEWER,
    "management": ROLE_MANAGEMENT_VIEWER,
    "capa owner": ROLE_CAPA_OWNER,
    "department / capa action owner": ROLE_CAPA_OWNER,
    "read-only auditor": ROLE_AUDITOR,
    "auditor": ROLE_AUDITOR,
    "auditor / read-only user": ROLE_AUDITOR,
    "qms master data administrator": ROLE_MASTER_DATA_ADMIN,
    "master data admin": ROLE_MASTER_DATA_ADMIN,
    "document controller": ROLE_DOC_CONTROLLER
}

def normalize_role(role_name: str) -> str:
    """Normalize role string to standardized role."""
    if not role_name:
        return ROLE_AUDITOR
    key = role_name.strip().lower()
    return ROLE_ALIASES.get(key, role_name)

ROLE_PERMISSIONS_MATRIX: Dict[str, Dict[str, str]] = {
    role: {r: "Read" for r in ALL_ROLES} for role in ALL_ROLES
}

def verify_not_auditor(user: CurrentUser):
    """Auditors have strictly read-only access to all platform views and reports."""
    norm = normalize_role(user.role)
    if norm in (ROLE_AUDITOR, "Read-Only Auditor"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Auditor / Read-Only User cannot upload documents, execute analyses, or modify configuration."
        )

def verify_can_upload_source(user: CurrentUser):
    """Only Data Ingestion Operator, QMS Analyst, and Platform Admin can ingest source documents."""
    verify_not_auditor(user)
    norm = normalize_role(user.role)
    allowed = (
        ROLE_INGESTION_OPERATOR, ROLE_QMS_ANALYST, ROLE_PLATFORM_ADMIN,
        ROLE_SYSTEM_ADMIN, ROLE_QA_OFFICER, ROLE_QA_MANAGER
    )
    if norm not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized to ingest source documents."
        )

def verify_can_validate_import(user: CurrentUser):
    """Only QMS Analyst or QA Analysis Reviewer can validate imported records."""
    verify_not_auditor(user)
    norm = normalize_role(user.role)
    allowed = (
        ROLE_QMS_ANALYST, ROLE_QA_ANALYSIS_REVIEWER,
        ROLE_QA_OFFICER, ROLE_QA_MANAGER, ROLE_SYSTEM_ADMIN
    )
    if norm not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized to validate imported records."
        )

def verify_can_execute_batch_analysis(user: CurrentUser):
    """QMS Analyst, Investigator, and QA Reviewer can execute Batch Variation Analysis."""
    verify_not_auditor(user)
    norm = normalize_role(user.role)
    allowed = (
        ROLE_QMS_ANALYST, ROLE_INVESTIGATOR, ROLE_QA_ANALYSIS_REVIEWER, ROLE_PLATFORM_ADMIN,
        ROLE_SYSTEM_ADMIN, ROLE_QC_ANALYST, ROLE_BATCH_COORDINATOR, ROLE_QA_OFFICER, ROLE_QA_MANAGER
    )
    if norm not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized to execute Batch Variation Analysis."
        )

def verify_can_execute_ai_investigation(user: CurrentUser):
    """Investigators and QMS Analysts can conduct interactive AI RCA sessions."""
    verify_not_auditor(user)
    norm = normalize_role(user.role)
    allowed = (
        ROLE_INVESTIGATOR, ROLE_QMS_ANALYST, ROLE_QA_ANALYSIS_REVIEWER,
        ROLE_SYSTEM_ADMIN, ROLE_QA_OFFICER, ROLE_QA_MANAGER
    )
    if norm not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized to run interactive AI RCA sessions."
        )

def verify_can_review_ai_investigation(user: CurrentUser, investigator_username: Optional[str] = None):
    """
    Only QA Analysis Reviewer / QA Manager can review and sign off AI RCA artifacts.
    Enforces strict separation of duties: the investigator cannot QA review their own analysis.
    Platform Administrator cannot bypass this quality review check.
    """
    verify_not_auditor(user)
    norm = normalize_role(user.role)
    
    if norm in (ROLE_PLATFORM_ADMIN, ROLE_SYSTEM_ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="System Administrator technical access does not confer quality approval rights. Only authorized QA Approvers can sign."
        )
        
    if norm not in (ROLE_QA_ANALYSIS_REVIEWER, ROLE_QA_MANAGER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized to review AI RCA artifacts. Requires: {ROLE_QA_ANALYSIS_REVIEWER} or {ROLE_QA_MANAGER}."
        )
        
    if investigator_username and user.username:
        if user.username.strip().lower() == investigator_username.strip().lower():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Self-validation prohibited: You cannot QA-validate an investigation session that you conducted."
            )

def verify_can_manage_platform_admin(user: CurrentUser):
    """Only Platform Administrator can configure external system connections and security settings."""
    norm = normalize_role(user.role)
    if norm not in (ROLE_PLATFORM_ADMIN, ROLE_SYSTEM_ADMIN, ROLE_MASTER_DATA_ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Administrative authority required. Role '{user.role}' cannot modify platform configuration."
        )

def verify_transactional_creation_prohibited(action_description: str):
    """
    Architectural Mandate:
    External systems (e.g. TrackWise, external QMS) manage official QMS transactions.
    PharmaAI is an analytical intelligence platform and does not create official external records.
    """
    raise HTTPException(
        status_code=status.HTTP_405_METHOD_NOT_ALLOWED,
        detail=(
            f"Manual transactional creation of '{action_description}' is disabled. "
            "PharmaAI is an AI-driven QMS data analytics and investigation platform. "
            "Quality events, CAPAs, and Change Controls must be created in your primary QMS (e.g., TrackWise) "
            "and imported via PDF ingestion or the read-only integration connector."
        )
    )

def verify_self_approval_prohibited(creator_or_owner: Optional[str], current_user: CurrentUser, action_desc: str):
    if not creator_or_owner:
        return
    if creator_or_owner.strip().lower() == current_user.username.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Self-approval prohibited: You cannot approve or close '{action_desc}' because you created or own this record. An independent QA review is required."
        )

def verify_quality_approval_authority(user: CurrentUser, action_desc: str):
    verify_can_review_ai_investigation(user)

def verify_master_data_authority(user: CurrentUser, action_desc: str):
    verify_can_manage_platform_admin(user)

def verify_batch_management_authority(user: CurrentUser):
    verify_can_execute_batch_analysis(user)

def verify_lab_testing_authority(user: CurrentUser):
    verify_can_execute_batch_analysis(user)
