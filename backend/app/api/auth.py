from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Body
from fastapi.security import OAuth2PasswordRequestForm
from backend.app.core.security import create_access_token, get_current_user, CurrentUser
from backend.app.schemas.common import TokenResponse, UserProfile
from backend.app.core.permissions import (
    ROLE_SYSTEM_ADMIN,
    ROLE_MASTER_DATA_ADMIN,
    ROLE_BATCH_COORDINATOR,
    ROLE_QC_ANALYST,
    ROLE_QA_OFFICER,
    ROLE_INVESTIGATOR,
    ROLE_CAPA_OWNER,
    ROLE_QA_MANAGER,
    ROLE_DOC_CONTROLLER,
    ROLE_AUDITOR,
    ROLE_QC_REVIEWER,
    ROLE_PERMISSIONS_MATRIX,
    ALL_ROLES,
    normalize_role
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Pre-seeded test accounts representing the 10 Core GxP Roles + QC Reviewer
DEMO_USERS = {
    # 1. System Administrator
    "admin": {
        "password": "adminpassword",
        "role": ROLE_SYSTEM_ADMIN,
        "id": "usr_01",
        "email": "admin@pharma.ai",
        "full_name": "Marcus Vance",
        "department": "IT & Systems Infrastructure",
        "status": "ACTIVE"
    },
    "sys_admin": {
        "password": "adminpassword",
        "role": ROLE_SYSTEM_ADMIN,
        "id": "usr_01_alt",
        "email": "sysadmin@pharma.ai",
        "full_name": "Marcus Vance (SysAdmin)",
        "department": "IT & Systems Infrastructure",
        "status": "ACTIVE"
    },
    # 2. QMS Master Data Administrator
    "md_admin": {
        "password": "adminpassword",
        "role": ROLE_MASTER_DATA_ADMIN,
        "id": "usr_08",
        "email": "masterdata@pharma.ai",
        "full_name": "Elena Rostova",
        "department": "Quality Assurance",
        "status": "ACTIVE"
    },
    # 3. Production / Batch Coordinator
    "batch_coord": {
        "password": "batchpassword",
        "role": ROLE_BATCH_COORDINATOR,
        "id": "usr_03",
        "email": "batch.coordinator@pharma.ai",
        "full_name": "Rajesh Verma",
        "department": "Manufacturing / Production",
        "status": "ACTIVE"
    },
    "mfg_user": {
        "password": "mfgpassword",
        "role": ROLE_BATCH_COORDINATOR,
        "id": "usr_03_legacy",
        "email": "process.engineer@pharma.ai",
        "full_name": "Rajesh Verma (Batch Coord)",
        "department": "Manufacturing / Production",
        "status": "ACTIVE"
    },
    # 4. QC Analyst / Lab Analyst
    "qc_analyst": {
        "password": "qcpassword",
        "role": ROLE_QC_ANALYST,
        "id": "usr_06",
        "email": "qc.analyst@pharma.ai",
        "full_name": "Sneha Roy",
        "department": "Quality Control",
        "status": "ACTIVE"
    },
    # 5. QA Officer / QMS Coordinator
    "qa_officer": {
        "password": "qapassword",
        "role": ROLE_QA_OFFICER,
        "id": "usr_02",
        "email": "qa.officer@pharma.ai",
        "full_name": "Ananya Sharma",
        "department": "Quality Assurance",
        "status": "ACTIVE"
    },
    "quality_user": {
        "password": "qualitypassword",
        "role": ROLE_QA_OFFICER,
        "id": "usr_02_legacy",
        "email": "qa.investigator@pharma.ai",
        "full_name": "Ananya Sharma (QA Officer)",
        "department": "Quality Assurance",
        "status": "ACTIVE"
    },
    # 6. Investigator
    "investigator": {
        "password": "invpassword",
        "role": ROLE_INVESTIGATOR,
        "id": "usr_09",
        "email": "investigator@pharma.ai",
        "full_name": "Dr. Sarah Jenkins",
        "department": "Quality Assurance",
        "status": "ACTIVE"
    },
    # 7. Department / CAPA Action Owner
    "capa_owner": {
        "password": "capapassword",
        "role": ROLE_CAPA_OWNER,
        "id": "usr_05",
        "email": "capa.owner@pharma.ai",
        "full_name": "David Miller",
        "department": "Manufacturing / Engineering",
        "status": "ACTIVE"
    },
    "supply_user": {
        "password": "supplypassword",
        "role": ROLE_CAPA_OWNER,
        "id": "usr_05_legacy",
        "email": "supply.planner@pharma.ai",
        "full_name": "David Miller (Action Owner)",
        "department": "Manufacturing / Engineering",
        "status": "ACTIVE"
    },
    # 8. QA Manager / Authorized Approver
    "qa_manager": {
        "password": "mgrpassword",
        "role": ROLE_QA_MANAGER,
        "id": "usr_10",
        "email": "qa.manager@pharma.ai",
        "full_name": "Dr. Rajiv Sharma (QA Approver)",
        "department": "Quality Assurance",
        "status": "ACTIVE"
    },
    # 9. Document Controller
    "doc_ctrl": {
        "password": "docpassword",
        "role": ROLE_DOC_CONTROLLER,
        "id": "usr_04",
        "email": "doc.control@pharma.ai",
        "full_name": "Linda Chen",
        "department": "Document Control & Regulatory",
        "status": "ACTIVE"
    },
    "reg_user": {
        "password": "regpassword",
        "role": ROLE_DOC_CONTROLLER,
        "id": "usr_04_legacy",
        "email": "reg.affairs@pharma.ai",
        "full_name": "Linda Chen (Doc Controller)",
        "department": "Document Control & Regulatory",
        "status": "ACTIVE"
    },
    # 10. Auditor / Read-Only User
    "compliance_auditor": {
        "password": "auditorpassword",
        "role": ROLE_AUDITOR,
        "id": "usr_07",
        "email": "audit@pharma.ai",
        "full_name": "Robert O'Connor (Lead Auditor)",
        "department": "Regulatory Compliance & Audit",
        "status": "ACTIVE"
    },
    "auditor": {
        "password": "auditorpassword",
        "role": ROLE_AUDITOR,
        "id": "usr_07_alt",
        "email": "auditor@pharma.ai",
        "full_name": "Robert O'Connor (Auditor)",
        "department": "Regulatory Compliance & Audit",
        "status": "ACTIVE"
    },
    # Optional 11. QC Reviewer
    "qc_reviewer": {
        "password": "qcpassword",
        "role": ROLE_QC_REVIEWER,
        "id": "usr_11",
        "email": "qc.reviewer@pharma.ai",
        "full_name": "Dr. Vikram Malhotra",
        "department": "Quality Control",
        "status": "ACTIVE"
    }
}

@router.post("/token", response_model=TokenResponse)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    username = form_data.username.strip().lower()
    user_info = DEMO_USERS.get(username)
    if not user_info or user_info["password"] != form_data.password:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token({
        "sub": username,
        "role": user_info["role"],
        "id": user_info["id"],
        "email": user_info["email"],
        "department": user_info.get("department", "Quality Assurance"),
        "full_name": user_info.get("full_name", username)
    })
    return TokenResponse(access_token=token, user_role=user_info["role"], username=username)

@router.get("/me", response_model=UserProfile)
async def get_my_profile(current_user: CurrentUser = Depends(get_current_user)):
    user_info = DEMO_USERS.get(current_user.username, {})
    return UserProfile(
        id=current_user.id,
        username=current_user.username,
        email=current_user.email,
        role=current_user.role,
        department=current_user.department,
        full_name=current_user.full_name,
        account_status=user_info.get("status", "ACTIVE")
    )

@router.get("/users")
async def list_all_users(current_user: CurrentUser = Depends(get_current_user)):
    """List all registered user accounts with roles, departments and account statuses."""
    result = []
    seen_ids = set()
    for username, info in DEMO_USERS.items():
        if info["id"] in seen_ids:
            continue
        seen_ids.add(info["id"])
        result.append({
            "id": info["id"],
            "username": username,
            "full_name": info.get("full_name", username),
            "email": info["email"],
            "role": info["role"],
            "department": info.get("department", "Quality Assurance"),
            "status": info.get("status", "ACTIVE")
        })
    return result

@router.post("/users")
async def update_user_account(
    payload: Dict[str, Any] = Body(...),
    current_user: CurrentUser = Depends(get_current_user)
):
    """
    Manage user account, role and department assignments.
    Only System Administrator can manage accounts and roles.
    """
    norm_role = normalize_role(current_user.role)
    if norm_role not in (ROLE_SYSTEM_ADMIN, "Admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Only {ROLE_SYSTEM_ADMIN} can assign roles, departments, or account statuses."
        )

    username = payload.get("username", "").strip().lower()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required.")

    if username in DEMO_USERS:
        if "role" in payload:
            DEMO_USERS[username]["role"] = normalize_role(payload["role"])
        if "department" in payload:
            DEMO_USERS[username]["department"] = payload["department"]
        if "status" in payload:
            DEMO_USERS[username]["status"] = payload["status"]
        if "full_name" in payload:
            DEMO_USERS[username]["full_name"] = payload["full_name"]
    else:
        # Create new user
        new_id = f"usr_{len(DEMO_USERS) + 1:02d}"
        DEMO_USERS[username] = {
            "password": payload.get("password", "password123"),
            "role": normalize_role(payload.get("role", ROLE_QC_ANALYST)),
            "id": new_id,
            "email": payload.get("email", f"{username}@pharma.ai"),
            "full_name": payload.get("full_name", username),
            "department": payload.get("department", "Quality Control"),
            "status": payload.get("status", "ACTIVE")
        }

    return {"status": "SUCCESS", "user": DEMO_USERS[username]}

@router.get("/roles/matrix")
async def get_roles_permissions_matrix():
    """Returns the official 10-Role GxP Permission Matrix."""
    return {
        "roles": ALL_ROLES,
        "matrix": ROLE_PERMISSIONS_MATRIX
    }
