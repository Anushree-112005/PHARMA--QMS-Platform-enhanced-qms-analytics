# QMS Platform — Enhanced Pharmaceutical QMS & Analytical Intelligence

An enterprise-style Pharmaceutical Quality Management System (QMS) and Analytical Intelligence platform combining core QMS workflows, deterministic statistical analytics, document/system ingestion, evidence-grounded AI investigation support, and 21 CFR Part 11-aligned audit & electronic signature workflows.

> [!NOTE]
> **Demonstration & Development System:** This repository is a development/demonstration platform and is **not** a validated GxP production system. Formal system validation, regulatory assessment, and production security hardening are required before regulated use.

---

## Key Capabilities

### 1. Overview & QMS Executive Analytics
- **Executive QMS Dashboard** (`ExecutiveQMSDashboardView`): Stored-record counts, UTC due-date tracking, date/type/status/product/batch global filtering, event-cohort drill-through, deadline monitoring, and report exports.
- **QMS Trending & SLA Effectiveness**: Monthly creation/closure trends, severity and root-cause distributions, and controlled SLA extension workflows with independent review.

### 2. Data Sources & Provenance
- **PDF Data Ingestion** (`PDFDataIngestionView`): Upload and parse quality/analytical PDF reports with bounded ingestion, department normalization, and preserved original files.
- **TrackWise Integration** (`TrackWiseIntegrationView`): Adapter-based ingestion and synchronization with external QMS records.
- **Imported Records History & Provenance** (`ImportedRecordsHistoryView`, `AuditProvenanceView`): End-to-end record lineage from source system/document to analytical datasets.

### 3. Core QMS Workflows
- **Deviations Management** (`DeviationsView`): Deviation intake, expected vs. actual conditions, impact & containment, and event traceability.
- **Investigations & OOS** (`InvestigationsAndOOSView`): Original result/specification retention, scope, method/instrument tracking, justified retest fields, and independent review.
- **Root Cause Analysis (RCA)** (`RootCauseAnalysisView`): 5 Whys, 6M category classification, fishbone analysis, and supporting/contradicting evidence tracking.
- **CAPA Management** (`CAPAManagementView`): Action plans, owners, due dates, automatic effectiveness checks, and traceable follow-up CAPAs.
- **Change Control** (`ChangeControlView`): Current/proposed state, quality & regulatory risk, validation/training plans, and gated approval before implementation and closure.

### 4. Advanced Statistical & AI Analysis
- **Deterministic Analytics First**: Statistical calculations (SPC / Nelson Rules 1–8, CUSUM, EWMA, Cpk/Cp, OEE, Yield, RSD, Confidence Intervals, Welch's two-sample t-test, OOS/OOT evaluations) are executed deterministically in Python (`backend/app/analytics/` and `backend/app/services/statistical_analysis_service.py`) rather than by an LLM.
- **Batch Variation Analysis** (`BatchVariationAnalysisView`): Multi-batch variability configuration, statistical run records, and capability monitoring.
- **OOS / OOT Analytical Review** (`OOSOOTAnalyticalReviewView`): Specification-limit evaluation and timepoint-based analytical trend review.
- **Variant Analysis** (`VariantAnalysisView`): Specification-based multi-document comparison (PDF/DOCX) with version-approved limits/units/operators and audit history.
- **AI Investigation & RCA Engine** (`AIInvestigationRCAEngineView`): Evidence-grounded AI synthesis via local/cloud Ollama (`backend/app/ai/` and `backend/app/agents/`) supporting 6M classification, iterative 5-Why turns, and hypothesis test suggestions.

### 5. Governance, 21 CFR Part 11 Controls & Administration
- **Electronic Signatures & Approvals** (`ApprovalsView`): Independent reviewer sign-off (submitters cannot approve their own records), password re-authentication, mandatory reason capture, and immutable version/hash binding.
- **Append-Only Audit Trail**: Before/after field capture in the same database transaction with mutation guards.
- **Role-Based Access Control (RBAC)** (`UsersRolesPermissionsView`), **Source System Config** (`SourceSystemConfigView`), **Field Mapping Config** (`FieldMappingConfigView`), and **Knowledge Center** (`KnowledgeCenterView`).

---

## Architecture Overview

```text
QMS-Platform/
├── backend/                        # FastAPI + Pydantic v2 + SQLAlchemy 2 (Async)
│   ├── app/
│   │   ├── ai/                     # AI orchestrator, schemas & domain AI services (Deviations, Investigations, CAPA, Change Control)
│   │   ├── agents/                 # Functional agents (Quality, Manufacturing, Regulatory, Supply)
│   │   ├── analytics/              # Deterministic SPC, OEE, Yield & forecasting engines
│   │   ├── api/                    # REST routers: auth, workspace, qms, qms_modules, analytics_platform, ai_analytics, variant_analysis, knowledge, audit
│   │   ├── core/                   # Config, async database setup, JWT/RBAC permissions, Part 11 audit logger
│   │   ├── jobs/                   # Resumable batch document validation pipeline
│   │   ├── llm/                    # Ollama adapter, model router & quota tracking
│   │   ├── models/                 # SQLAlchemy ORM models (QMS, quality, analytics platform, audit, workflow)
│   │   ├── seed/                   # Demonstration & acceptance-scenario seeders
│   │   └── services/               # PDF ingestion, TrackWise adapter, statistical analysis services
│   ├── tests/                      # Pytest suite
│   ├── .env.example                # Environment variable template
│   └── requirements.txt            # Python dependencies
├── frontend/                       # React 18 + TypeScript + Vite + Tailwind CSS + Recharts + Lucide
│   └── src/
│       ├── components/             # Shared UI primitives, AppShell, charts
│       ├── context/                # GlobalFilterContext
│       ├── features/               # QMS, data-sources, advanced-analysis, variant-analysis, approvals, knowledge, admin, auth
│       └── lib/                    # API client, strict TypeScript types & design tokens
├── docs/                           # Functional specifications & implementation notes
└── README.md
```

---

## Tech Stack

- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (Async), `asyncpg` / `psycopg2-binary`, NumPy, SciPy, Pandas, `pypdf`, `python-docx`, `openpyxl`
- **Frontend:** Node.js 20+, React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Database:** PostgreSQL (default configured target via `DATABASE_URL`)
- **AI / LLM (Optional):** Local or Cloud Ollama (`qwen2.5:1.5b` / configurable model routing); core QMS workflows and deterministic analytics operate without a live LLM service

---

## Quick Start

Run commands from the repository root unless noted otherwise.

### 1. Backend (Windows PowerShell)

```powershell
py -3.12 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
if (!(Test-Path .env)) { Copy-Item backend/.env.example .env }
.\backend\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 1. Backend (macOS / Linux)

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
[ -f .env ] || cp backend/.env.example .env
backend/.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Update `.env` with your `DATABASE_URL` (default expects PostgreSQL at `postgresql+asyncpg://postgres:root@localhost:5432/pharma_intel`), `SECRET_KEY`, and optional `SEED_DEMO_DATA=true` if demonstration records are desired.

### 2. Frontend (second terminal)

```bash
cd frontend
npm ci
npm run dev
```

- **Frontend UI:** `http://localhost:5173` (Vite proxies `/api` requests to port `8000`)
- **Swagger / OpenAPI Docs:** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/health`

### Development Login Accounts

> [!CAUTION]
> These are local development/demonstration accounts only—do not use in production.

| Username | Password | Role / Scope |
| :--- | :--- | :--- |
| `admin` | `adminpassword` | Administration & quality review |
| `quality_user` | `qualitypassword` | Quality workflows & independent review |
| `qc_analyst` | `qcpassword` | Events, deviations, investigations & extensions |
| `mfg_user` | `mfgpassword` | Events, deviations, CAPA & change control |
| `compliance_auditor` | `auditorpassword` | Read-only records & audit history |

To test independent review, submit a record as one user (e.g., `admin`) and approve/review it as another (`quality_user`).

---

## Tests & Verification

```bash
# Backend tests (from repository root)
pytest backend/tests -q

# Frontend production typecheck & build (from frontend/)
npm run build
```

For detailed module coverage, workflow rules, permissions, and remaining production hardening tasks, see [docs/QMS_IMPLEMENTATION.md](docs/QMS_IMPLEMENTATION.md).
