# 07 — User Roles, Permissions & GxP Access Governance

## 1. Authentication Architecture

The application uses an **OAuth2 Password Bearer** workflow generating signed JSON Web Tokens (JWT) using the `HS256` cryptographic algorithm:

- **Token Endpoint:** `POST /api/v1/auth/token`
- **Request Format:** `application/x-www-form-urlencoded` (`username`, `password`)
- **Token Payload:**
  ```json
  {
    "sub": "admin",
    "role": "System Administrator",
    "id": "usr_01",
    "email": "admin@pharma.ai",
    "department": "IT & Systems Infrastructure",
    "full_name": "Marcus Vance",
    "exp": 1793970720
  }
  ```
- **Session Duration:** 7-day expiration (`ACCESS_TOKEN_EXPIRE_MINUTES = 10080`), configured in `backend/app/core/config.py`.

---

## 2. 10 Core GxP Roles & Responsibilities

Defined in `backend/app/core/permissions.py` and `backend/app/api/auth.py`:

| Role Name | Scope & Authority | Primary Responsibilities |
| :--- | :--- | :--- |
| **System Administrator** | Full platform administration | User account provisioning, database maintenance, system configuration, audit review |
| **QA Manager / Authorized Approver** | Quality leadership | Final approval of deviations, investigations, CAPAs, change controls, and regulatory exports |
| **QA Officer / Specialist** | QA operational oversight | Triage incoming events, assign investigators, review CAPA implementation evidence |
| **QC Analyst / Lab Analyst** | Laboratory data entry | Enter analytical test results, review OOS/OOT flags, record instrument calibrations |
| **Lead Investigator** | Root cause analysis | Conduct 6M Ishikawa causality, lead dynamic 5-Why dialogues, execute hypothesis tests |
| **Production / Batch Coordinator** | Manufacturing operations | Coordinate batch variation reviews, log process departures, monitor yield trends |
| **CAPA Action Owner** | Corrective action execution | Implement preventive measures, upload verification evidence, document root cause mitigation |
| **Document Controller** | Document lifecycle | Manage controlled documents, upload approved finished product specifications, archive SOPs |
| **Compliance Auditor / Read-Only** | Regulatory inspection | Read-only inspection of immutable audit trails, historical records, and analytical reports |
| **QMS Master Data Administrator** | Master records setup | Configure equipment masters, product codes, formulation records, and department aliases |

---

## 3. Regulatory Segregation of Duties (21 CFR Part 11)

The platform strictly enforces GxP segregation of duties at the API dependency layer:

1. **Self-Approval Prohibition:**
   - The user who drafts, authors, or investigates a quality deviation or investigation session is cryptographically prohibited from acting as the validating QA approver.
2. **Auditor Read-Only Lockout:**
   - Any API request attempting state mutation (`POST`, `PUT`, `DELETE`, `PATCH`) by a user bearing the `Auditor` role is blocked with `403 Forbidden` (`verify_not_auditor`).
3. **Ingestion Segregation:**
   - Document Ingestion operators can upload and validate raw source PDFs, but cannot approve change controls or sign off on root cause determinations.

---

## 4. GxP Access & Permissions Matrix

| Platform Module / Function | System Admin | QA Manager | QA Officer | QC Analyst | Lead Investigator | Batch Coord | CAPA Owner | Auditor |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Executive QMS Dashboard** | Read / Filter | Read / Filter | Read / Filter | Read / Filter | Read / Filter | Read / Filter | Read / Filter | Read Only |
| **Core QMS Deviations** | Manage | Approve | Review | Work | Work | Coordinate | Work | Read Only |
| **Investigations & RCA** | Admin | Approve | Review | Work | Execute | Review | Work | Read Only |
| **CAPA Management** | Manage | Approve | Review | Read | Work | Work | Execute | Read Only |
| **Change Control** | Manage | Approve | Review | Read | Work | Review | Work | Read Only |
| **Document Ingestion** | Full Access | Read | Read | Read | Read | Read | Read | Read Only |
| **Variant Analysis** | Full Access | Sign-off | Review | Execute | Review | Review | Read | Read Only |
| **Batch Variation Analysis** | Full Access | Review | Review | Execute | Execute | Execute | Read | Read Only |
| **OOS / OOT Triage Review** | Full Access | Approve | Review | Execute | Work | Review | Read | Read Only |
| **Knowledge Center Vault** | Admin / Upload| Read / Search| Read / Search| Read / Search| Read / Search| Read / Search| Read / Search| Read Only |
| **User Provisioning & Roles**| Full Control | Read | Denied | Denied | Denied | Denied | Denied | Denied |
| **ALCOA+ Audit Ledger** | Read / Export | Read / Export | Read / Export | Denied | Denied | Denied | Denied | Read / Export |
| **Source System Config** | Full Control | Denied | Denied | Denied | Denied | Denied | Denied | Denied |

---

## 5. User Account Provisioning Workflow

1. Administrator navigates to **Platform Users & Roles** (`admin-users-roles`).
2. Clicks **"+ Create New User"**.
3. Modal captures: `Full Name`, `Username`, `Password`, `GxP Core Role`, `Department`, `Email`, and `Status`.
4. API call executed: `POST /api/v1/auth/users`.
5. Backend verifies caller holds `System Administrator` authority, creates the record with unique user ID (`usr_XX`), normalizes the role, and appends to the active directory.
6. The user list auto-refreshes and the new user can immediately authenticate.

