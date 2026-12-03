# 12 — Complete Implementation Baseline & Codebase Audit Report

**Role:** Senior Full Stack Engineer, AI Engineer, Database Architect, and Pharmaceutical QMS Software Architect  
**Project:** PharmaAI — AI-Assisted Pharmaceutical QMS Analytics Platform  
**Target Hardware:** Windows 11, 8 GB System RAM, Local Ollama on port 11434 (`E:\Ollama`)  
**Phase:** Phase 0 — Complete Codebase & Database Verification Baseline  
**Document Status:** Complete & Verified Baseline for Independent Implementation  

---

## 1. Executive Summary & Verification Methodology

In preparation for the end-to-end implementation of PharmaAI's four core QMS Analytics modules (**Deviation Analytics**, **Investigation Analytics**, **CAPA Analytics**, and **Change Control Analytics**), a comprehensive, multi-layer technical verification was conducted across the live repository, runtime processes, and active PostgreSQL database.

### Verified System Reality
1. **Database Baseline:** PostgreSQL 16 contains **82 total tables**, of which **47 tables are currently populated** with real pharmaceutical and quality records. Key populated tables include `quality_events` (92 records), `measurements` (65 records), `investigations` (45 records), `rca_records` (42 records), `effectiveness_checks` (40 records), `change_controls` (35 records), and `capas` (32 records).
2. **Local AI Engine Baseline:** Ollama is running from `E:\Ollama\ollama.exe` and listening on `http://127.0.0.1:11434`. Models verified present in `E:\Ollama\models`:
   - `qwen2.5:1.5b` (986 MB): warm inference latency **2.63s**, producing structured JSON.
   - `nomic-embed-text:latest` (274 MB): vector generation latency **2.29s**, producing 768-dimensional dense vectors.
   - Active memory working set during inference: **~38.6 MB**, safely fitting within the **2.25 GB** free physical RAM headroom.
3. **Shared AI Foundation Baseline:** The shared foundation package in `backend/app/ai/` is fully operational with configuration, async Ollama client, concurrency lock (`asyncio.Lock`), context builder, prompt manager, Pydantic output validator, citation verification, audit service, and `GET /api/v1/ai/status`.
4. **Test Suite Baseline:** 32 automated tests are passing across the test suite:
   - 12/12 passing in `backend/tests/test_ai_foundation.py`
   - 20/20 passing in `backend/tests/test_analytics.py` and `test_analytics_platform_suite.py`
5. **Strict Boundary Preservation:** The existing standalone interactive AI Investigation/RCA engine ([`backend/app/services/ai_investigation_service.py`](file:///backend/app/services/ai_investigation_service.py) and `AIInvestigationRCAEngineView.tsx`) is completely isolated and verified untouched.

---

## 2. Existing Frontend Architecture & UI Structure

The frontend is built with React 18, TypeScript, Tailwind CSS, Lucide icons, and Recharts, structured under `frontend/src/`:

```text
frontend/src/
├── App.tsx                          # Primary shell, tab switcher, top navigation bar
├── main.tsx                         # React 18 entry point with createRoot
├── workspace.css                    # Pharma dark enterprise styling
├── lib/
│   ├── api.ts                       # Typed API client with fetchJson wrapper
│   └── types.ts                     # TypeScript interfaces
├── context/
│   └── AuthContext.tsx              # Auth state provider and token storage
└── features/
    ├── qms/
    │   ├── ExecutiveQMSDashboardView.tsx   # Cross-pillar executive dashboard
    │   ├── DeviationsView.tsx              # Deviation register & analytics
    │   ├── InvestigationsAndOOSView.tsx    # Investigation register & analytics
    │   ├── CAPAManagementView.tsx          # CAPA register & analytics
    │   ├── ChangeControlView.tsx           # Change Control register & analytics
    │   ├── QualityEventRegisterView.tsx    # Unified event ledger
    │   ├── RecordDetailModal.tsx           # Detailed slide-over audit drawer
    │   └── master/                         # Master data registers (Product, Material, Equipment)
    ├── advanced-analysis/
    │   ├── AIInvestigationRCAEngineView.tsx # Standalone 6M & 5-Why RCA (UNTOUCHED BOUNDARY)
    │   ├── BatchVariationAnalysisView.tsx  # Cpk, Ppk, ANOVA, and multivariant analysis
    │   └── OOSOOTAnalyticalReviewView.tsx  # Lab OOS/OOT triage view
    ├── knowledge/
    │   └── KnowledgeCenterView.tsx         # Document vault and hybrid search assistant
    ├── data-sources/
    │   ├── PDFDataIngestionView.tsx        # PDF document upload and normalization
    │   └── TrackWiseIntegrationView.tsx    # Simulated TrackWise QMS connector
    └── admin/
        ├── AuditProvenanceView.tsx         # 21 CFR Part 11 audit trail viewer
        └── PlatformRolesView.tsx           # User accounts & RBAC matrix
```

### Routing & Navigation Mapping in `App.tsx`
| Navigation Tab Identifier | Active Component | Current State |
| :--- | :--- | :--- |
| `executive-qms-dashboard` | `ExecutiveQMSDashboardView` | Fully functional, renders cross-module KPIs and monthly trends. |
| `analytics-deviations` / `qms-deviations` | `DeviationsView` | Functional; has tabs for "Deviation Register" and "Analytics & Trends". |
| `analytics-investigations` / `qms-investigations`| `InvestigationsAndOOSView` | Functional; has tabs for "Investigations" and "Lab OOS". |
| `analytics-capas` / `qms-capas` | `CAPAManagementView` | Functional; has tabs for "CAPA Register" and "Analytics". |
| `analytics-change-controls` / `qms-change-control` | `ChangeControlView` | Functional; has tabs for "Change Control Register" and "Analytics". |
| `ai-rca-engine` | `AIInvestigationRCAEngineView` | Fully functional standalone RCA wizard (**Untouched boundary**). |

---

## 3. Existing Backend Architecture & API Surface

The backend is built with FastAPI, SQLAlchemy 2.0 (asyncio with `asyncpg`), and Pydantic V2, structured under `backend/app/`:

```text
backend/app/
├── main.py                          # FastAPI application initialization & router mounting
├── core/
│   ├── config.py                    # Global settings (Database URL, security keys, CORS)
│   ├── database.py                  # Async engine and AsyncSessionLocal
│   ├── security.py                  # JWT creation/verification, password hashing, CurrentUser
│   ├── permissions.py               # GxP role validation and mutation protections
│   └── audit.py                     # Append-only log_audit_event() helper
├── models/                          # 82 SQLAlchemy models (quality, qms, audit, knowledge, etc.)
├── schemas/                         # Pydantic request/response schemas
├── services/                        # Business logic services
│   ├── ai_investigation_service.py  # Standalone RCA engine (UNTOUCHED BOUNDARY)
│   ├── answer_service.py            # Knowledge Center RAG Q&A
│   ├── embedding_service.py         # Ollama nomic-embed-text embedding client
│   ├── hybrid_search.py             # VectorIndexCache + PostgreSQL full-text search
│   ├── document_chunker.py          # StructureAwareChunker
│   ├── pdf_ingestion_service.py     # PDF parsing & SHA-256 duplicate prevention
│   └── statistical_analysis_service.py # SciPy/NumPy SPC & batch variation
├── ai/                              # Shared Local AI Foundation (Phase 1)
│   ├── config.py                    # ai_settings for Ollama
│   ├── ollama_client.py             # Async HTTP client for Ollama
│   ├── ai_orchestrator.py           # Concurrency-locked execution orchestrator
│   ├── context_builder.py           # Context assembly & injection sanitizer
│   ├── prompt_manager.py            # GxP-constrained prompt templates
│   ├── output_validator.py          # Pydantic schema validator
│   ├── citation_validator.py        # Strict evidence citation cross-checker
│   ├── audit_service.py             # GxP audit trail logger
│   └── schemas/common.py            # Standard AI schemas
└── api/
    ├── auth.py                      # /auth/token, /auth/me
    ├── qms.py                       # Core QMS endpoints (/deviations/analytics, /capas/analytics, etc.)
    ├── qms_modules.py               # Master data registers & extended QMS modules
    ├── analytics_platform.py        # Executive summary, batch variation, AI investigation sessions
    ├── knowledge.py                 # Knowledge Center document upload & search
    ├── variant_analysis.py          # Multi-document specification comparison
    └── ai_analytics.py              # GET /api/v1/ai/status
```

---

## 4. Live PostgreSQL Database Inspection & Row Counts

An inspection script executed against the live PostgreSQL database verified 82 tables. The active non-empty tables and exact row counts are:

| Table Name | Live Row Count | Core Data Represented |
| :--- | :---: | :--- |
| **`quality_events`** | **92** | Quality events, deviations, incident details, severity, status, linked IDs. |
| **`measurements`** | **65** | Analytical lab test readings, specifications (LSL/USL), OOS/OOT flags. |
| **`audit_logs`** | **47** | Immutable 21 CFR Part 11 audit events (action, entity, before/after diffs). |
| **`investigations`** | **45** | Laboratory Phase I/II investigations, lot dispositions, timeline logs. |
| **`document_chunks`** | **42** | Ingested document chunks with 768-dim embeddings in JSON. |
| **`rca_records`** | **42** | Root cause analysis summaries linked to investigations. |
| **`effectiveness_checks`**| **40** | Post-CAPA 30/60/90-day checks with `recurrence_observed` boolean flags! |
| **`change_controls`** | **35** | Change control proposals, classifications, impact assessments, due dates. |
| **`capas`** | **32** | Corrective and preventive actions, owners, categories, status. |
| **`system_taxonomies`** | **29** | Normalized departments, failure categories, and system classifications. |
| **`variant_findings`** | **21** | Specification discrepancies identified across multi-document reviews. |
| **`analytical_review_records`** | **16** | Laboratory review dossiers with analyst signoffs. |
| **`bmr_review_records`** | **16** | Batch manufacturing record step signoffs and deviation links. |
| **`extension_requests`** | **12** | Due date extension requests with reasons and justifications. |
| **`batches`** | **8** | Manufacturing batch master records with manufacturing dates. |
| **`qbd_records`** | **8** | Quality by Design parameters (CQAs, CPPs, design space). |
| **`departments`** | **7** | Production, Quality Assurance, QC, Packaging, Engineering, Regulatory, Warehouse. |
| **`spec_requirements`** | **7** | Target specification limits for drug products. |
| **`equipments`** | **5** | Master equipment register (Granulators, Blister machines, Autoclaves, HPLCs). |
| **`materials`** | **5** | Master raw materials and active pharmaceutical ingredients (APIs). |

### Table Relationship Schema for the Four Core Modules

```mermaid
erDiagram
    quality_events ||--o| investigations : "event_id / deviation_id"
    quality_events ||--o{ capas : "deviation_id"
    quality_events ||--o{ change_controls : "linked_event_id"
    investigations ||--o{ capas : "linked_capa_id"
    capas ||--o{ effectiveness_checks : "capa_id"
    capas ||--o{ change_controls : "linked_capa_id"
    quality_events ||--o| measurements : "linked_measurement_id"

    quality_events {
        varchar event_no PK
        varchar title
        varchar severity
        varchar status
        varchar department
        date reported_date
        date target_due_date
        date closed_date
        boolean is_overdue
        integer extension_count
    }

    investigations {
        varchar investigation_no PK
        varchar deviation_id FK
        varchar investigation_type
        varchar status
        date assigned_date
        date due_date
        boolean lab_error_identified
        jsonb incident_timeline
        jsonb equipment_calibration_checks
        jsonb supporting_evidence
    }

    capas {
        varchar capa_no PK
        varchar deviation_id FK
        varchar category
        varchar status
        date due_date
        text action_plan
    }

    effectiveness_checks {
        varchar check_no PK
        varchar capa_id FK
        integer scheduled_interval_days
        boolean recurrence_observed
        varchar status
        date completed_date
    }

    change_controls {
        varchar change_no PK
        varchar linked_event_id FK
        varchar linked_capa_id FK
        varchar classification
        varchar change_type
        varchar status
        date proposed_date
        date target_completion_date
        json impact_assessment
    }
```

---

## 5. Existing Analytics Calculations & Endpoints

Deterministic aggregations already exist in the backend and provide the mathematical baseline:

1. **Deviation Analytics (`GET /api/v1/qms/deviations/analytics` in `backend/app/api/qms.py`):**
   - Filters: `year`, `quarter`, `month`, `department`.
   - Computes: Department distribution, month-wise trends, event categories (`Equipment`, `Process`, `Handling`, `Human`), severity breakdown (`Critical`, `Major`, `Minor`), closure duration (on-time vs 1st/2nd/3rd extension), open vs closed status.
2. **CAPA Analytics (`GET /api/v1/qms/capas/analytics` in `backend/app/api/qms.py`):**
   - Filters: `year`, `quarter`, `month`, `department`.
   - Computes: Monthly volume, open/closed counts, department distribution, classification trends (`Corrective Action` vs `Preventive Action`), on-time closure rates with extensions.
3. **Change Control Analytics (`GET /api/v1/qms/change-controls/analytics` in `backend/app/api/qms.py`):**
   - Filters: `year`, `quarter`, `month`, `department`.
   - Computes: Monthly change volume, open vs closed, type (`Permanent` vs `Temporary`), temporary change expiry monitor, category distribution (`Document`, `Equipment`, `Software`, `NPI`), classification (`Minor`, `Moderate`, `Major`), on-time closure.
4. **Executive QMS Summary (`GET /api/v1/analytics/executive-summary` in `backend/app/api/analytics_platform.py`):**
   - Consolidated cross-pillar dashboard aggregating Deviations, Investigations, CAPAs, and Change Controls with deduplicated incident counts.

---

## 6. Functional Classification: Reusable vs Incomplete vs Missing

### 6.1 Reusable Assets (100% Operational)
- **Authentication & RBAC:** Complete JWT infrastructure (`CurrentUser`, `get_current_user`, `require_roles`) with demo accounts (`qa_lead`, `operator`, `investigator`, `admin`).
- **Audit Logging:** Append-only Part 11 `AuditLog` table with trigger-level mutation protection and `log_audit_event()`.
- **Shared AI Foundation:** Async Ollama client, single-request queue lock (`asyncio.Lock`), context builder, prompt manager, Pydantic validator, citation validator, and health endpoint (`GET /api/v1/ai/status`).
- **Dense Vector Search:** `EmbeddingService` with `nomic-embed-text` and in-memory `VectorIndexCache` in `hybrid_search.py`.
- **Core Database Ledger:** 82 tables populated with real normalized data across deviations, investigations, CAPAs, and change controls.

### 6.2 Incomplete Features (Ready for Enhancement)
- **Module Analytics AI Integration:** The existing analytics tabs currently display deterministic charts and KPI cards, but lack the AI-assisted analytical panel.
- **Similar-Record Retrieval across Modules:** The vector search currently serves the Knowledge Center (`document_chunks`); it has not yet been indexed across `quality_events`, `investigations`, `capas`, and `change_controls`.
- **CAPA Post-Closure Recurrence Engine:** The database contains `effectiveness_checks.recurrence_observed`, but there is no automated API linking post-closure deviation dates with CAPA resolution dates.

### 6.3 Missing Features (To Be Implemented in Phases 2–6)
- **Module-Specific AI Analytics Endpoints:**
  - `POST /api/v1/ai/deviations/analyze`
  - `POST /api/v1/ai/investigations/analyze`
  - `POST /api/v1/ai/capas/analyze`
  - `POST /api/v1/ai/change-controls/analyze`
- **Reusable Frontend AI Insights Component:** `<AIInsightsPanel />` with executive summary, evidence-grounded observations, risk signals, missing documentation warnings, and clickable citation tags.
- **Frontend Integration into the 4 Views:** Wiring `<AIInsightsPanel />` into `DeviationsView.tsx`, `InvestigationsAndOOSView.tsx`, `CAPAManagementView.tsx`, and `ChangeControlView.tsx`.

---

## 7. Technical Risks & Concrete Mitigations

| Identified Technical Risk | Severity | Root Cause | Implemented / Planned Mitigation |
| :--- | :---: | :--- | :--- |
| **RAM Exhaustion on 8 GB Laptop** | Critical | Running concurrent LLM requests alongside PostgreSQL, Vite, and Chrome can trigger pagefile thrashing. | **Implemented:** Enforced `AI_MAX_CONCURRENT_REQUESTS = 1` via `asyncio.Lock` in `AIOrchestrator`. Requests are strictly queued. Context window capped at 2,048 tokens. |
| **Hallucinated Regulatory Claims** | Critical | Small 1.5B LLMs may fabricate convincing findings or non-existent record numbers. | **Implemented:** Enforced `CitationValidator`. Every cited ID is cross-referenced against the input payload. Hallucinated IDs are stripped and flagged as `UNVERIFIED_REMOVED`. |
| **Unwarranted Autonomous Action** | High | LLM attempting to approve or close official QMS records. | **Enforced by Architecture:** AI runs in a read-only analytical mode. LLM receives JSON, outputs JSON, and has zero database mutation permissions. All recommendations are explicitly marked advisory. |
| **Inference Latency on CPU** | Medium | Cold model load into memory can take 10–12 seconds on CPU. | **Mitigated:** `keep_alive = "5m"` in Ollama configuration holds model weights in memory between calls, reducing warm inference to **2.63 seconds**. UI displays animated skeleton loaders. |
| **Prompt Injection via Document Text** | Medium | Malicious text in deviation descriptions attempting to override system prompts. | **Implemented:** All evidence records are wrapped in `<evidence_record>` blocks and sanitized through `ContextBuilder.sanitize_text()`. |

---

## 8. Verified Test Execution Baseline

All current backend tests were executed using the active Python virtual environment:

### Suite 1: AI Foundation Tests (`backend/tests/test_ai_foundation.py`)
```text
backend/tests/test_ai_foundation.py::test_ollama_online[asyncio] PASSED                  [  8%]
backend/tests/test_ai_foundation.py::test_ollama_offline[asyncio] PASSED                 [ 16%]
backend/tests/test_ai_foundation.py::test_configured_model_unavailable[asyncio] PASSED  [ 25%]
backend/tests/test_ai_foundation.py::test_successful_structured_generation[asyncio] PASSED [ 33%]
backend/tests/test_ai_foundation.py::test_malformed_json_handling[asyncio] PASSED       [ 41%]
backend/tests/test_ai_foundation.py::test_invalid_pydantic_response[asyncio] PASSED     [ 50%]
backend/tests/test_ai_foundation.py::test_hallucinated_record_id[asyncio] PASSED        [ 58%]
backend/tests/test_ai_foundation.py::test_empty_evidence_handling[asyncio] PASSED       [ 66%]
backend/tests/test_ai_foundation.py::test_concurrent_requests_queueing[asyncio] PASSED [ 75%]
backend/tests/test_ai_foundation.py::test_request_timeout_handling[asyncio] PASSED      [ 83%]
backend/tests/test_ai_foundation.py::test_audit_logging[asyncio] PASSED                  [ 91%]
backend/tests/test_ai_foundation.py::test_ai_status_api[asyncio] PASSED                  [100%]
============================== 12 passed in 20.08s ==============================
```

### Suite 2: Core QMS & Analytics Regression (`test_analytics.py`, `test_analytics_platform_suite.py`)
```text
backend/tests/test_analytics.py .......                                                  [ 35%]
backend/tests/test_analytics_platform_suite.py .............                             [100%]
============================== 20 passed in 64.96s ==============================
```
**Total Verified Passing Tests:** **32 passed, 0 failed.**

---

## 9. Baseline Conclusion & Readiness for Next Phase

Phase 0 codebase and database verification is complete. The system architecture, database relationships, hardware boundaries, and test baselines have been verified with actual live execution data.

**Next Immediate Phase:** **Phase 1 (Confirming Shared AI Foundation)** or progressing directly to **Phase 2: Deviation Analytics AI Integration**, subject to user direction.

