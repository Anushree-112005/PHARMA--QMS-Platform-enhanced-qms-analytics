# 13 — PharmaAI Development Implementation Plan & Four-Member Task Allocation

**Role:** Senior Technical Lead & Software Architect  
**Project:** AI-Driven Pharmaceutical QMS Analytics Platform  
**Target Architecture:** Analytical Intelligence Layer (Non-Transactional, Ingesting & Analyzing Official Records)  
**Document Purpose:** Definitive, engineering-ready implementation roadmap allocating outstanding gaps across four specialized team members without overlapping or duplicate work.

---

## 1. Revalidation & Reconciliation of Audit Discrepancies

### 1.1 Resolution of Subtab Count: 24 vs 21
The variance in reported subtabs between the initial analysis document (`02-navigation-and-tab-hierarchy.md`) and the walkthrough audit (`12-complete-ui-validation-report.md`) is resolved by contrasting **architectural functional states** against **navigable routing endpoints**:

- **Architectural Functional States (24 Subtabs):**
  - Evaluates every nested operational state:
    - *Deviations (3):* Deviation Register, Stage-Wise Aging Chronology, Root Cause Distribution.
    - *Investigations (2):* Active Backlog, Aging & SLA Performance.
    - *CAPA (3):* Action Register, Department Distribution, Effectiveness Checks.
    - *Change Control (3):* Implementation Register, Risk Assessment FMEA, Regulatory Impact.
    - *Variant Analysis (2):* Specification Review, Multi-Doc Comparison Matrix.
    - *Knowledge Center (3):* Document Vault, Chunk Viewer, AI Knowledge Assistant.
    - *Platform Users & Roles (2):* User Accounts, GxP Access Matrix.
    - *AI RCA Engine (5):* Incident Understanding, 6M Ishikawa, 5-Why Dialogue, Hypothesis Testing, QA Gate.
    - *Plus single-view modules (5):* Executive Dashboard, Document Ingestion, Imported Records, TrackWise Sync, Batch Variation, OOS/OOT Review, Audit Provenance, Source Config, Field Mapping.
- **Walkthrough Screens (21 Discrete Views):**
  - Evaluates distinct view containers mounted by `App.tsx` (grouping multi-step wizard views like AI RCA as 1 compound view, and treating standalone subtabs with distinct URL/state switches as independent screens).
- **Audit Conclusion:** Both counts are accurate reflections of the system at different layers of abstraction. The application consists of **17 main navigation tabs** rendering **21 primary viewports** containing **24 discrete operational subtab workflows**.

### 1.2 Five Partially Working Screens vs Four API Integration Gaps
The validation walkthrough identified 5 partially working screens, but listed 4 API integration gaps:
1. **Screen 1 — `OOSOOTAnalyticalReviewView.tsx`:** (API Integration Gap #1) Displays 3 hardcoded client records; must be connected to live backend `GET /api/v1/analytical-review/records` (which already has 16 real rows in PostgreSQL).
2. **Screen 2 — `AuditProvenanceView.tsx`:** (API Integration Gap #2) Populates demonstration audit entries in `useEffect`; must be connected to live backend `GET /api/v1/audit/logs` (which contains real immutable audit events).
3. **Screen 3 — `SourceSystemConfigView.tsx`:** (API Integration Gap #3) Form inputs update local React state; must be wired to persist connector parameters into `source_system_connections`.
4. **Screen 4 — `FieldMappingConfigView.tsx`:** (API Integration Gap #4) Department aliases update local React state; must be wired to persist mappings into `system_taxonomies` (which already has 29 rows in PostgreSQL).
5. **Screen 5 — `BatchVariationAnalysisView.tsx`:** (Not a missing API gap) The backend endpoint `POST /api/v1/batch-variation/datasets/{id}/analyze` is fully implemented and tested with SciPy. The partial status is due to the lack of pre-uploaded datasets in `batch_variation_datasets`, causing the frontend to fall back to a demonstration cohort (Batch B260801–B260810) for demo readiness.
6. *AI RCA Engine State:* `AIInvestigationRCAEngineView.tsx` maintains active 5-Why dialogue turns in component memory during the interactive interview before formal submission. This is a deliberate UX state-management pattern rather than a broken API gap.

---

## 2. In-Depth Technical Analysis of the Four Development Gaps

### Gap A: OOS/OOT Analytical Review Integration
- **Existing Database Reality:** PostgreSQL table `analytical_review_records` currently contains **16 actual historical laboratory review records** (e.g. `RDS-REV-2026-092`, `SMP-PCM-2026-101-FIN`, `Assay by HPLC (Paracetamol API Content)`, `PCM-2026-101`, `OOT_FLAGGED`).
- **Existing Backend API:** `GET /api/v1/analytical-review/records` in `backend/app/api/analytics_platform.py` supports filtering by `record_type` (`OOS`, `OOT`, `OOL`), `status`, and `batch_no`.
- **The Gap:** `frontend/src/features/advanced-analysis/OOSOOTAnalyticalReviewView.tsx` renders static `testRecords = [...]` inside the component instead of fetching live records via `api.getAnalyticalReviewRecords()`.
- **Target Architecture:** Replace static array with `useEffect` hook calling `api.getAnalyticalReviewRecords()`, supporting search, status filtering, category triage cards (OOS, OOT, OOL), and prefilled routing to AI RCA.

### Gap B: Audit & Data Provenance Integration
- **Existing Database Reality:** PostgreSQL table `audit_logs` contains immutable audit records tracking `action`, `entity_type`, `performed_by`, `user_role`, `summary`, `timestamp`, `before_state`, and `after_state`.
- **Existing Backend API:** `GET /api/v1/audit/logs` in `backend/app/api/audit.py` returns paginated ALCOA+ audit events.
- **The Gap:** `frontend/src/features/admin/AuditProvenanceView.tsx` sets mock audit logs in `useEffect` instead of querying the backend.
- **Target Architecture:** Connect `AuditProvenanceView.tsx` to `GET /api/v1/audit/logs`. Display real timestamps, user roles, entity types, and before/after JSON diffs. Enforce strict regulatory rules: **never generate fake audit events or present mock data as compliance proof.**

### Gap C: Source System Configuration Persistence
- **Existing Database Reality:** PostgreSQL table `source_system_connections` has 0 rows, but possesses a complete schema (`id`, `name`, `system_type`, `base_url`, `auth_type`, `auth_credentials`, `sync_status`, `field_mappings`, `last_sync_timestamp`).
- **Existing Backend API:** `GET /api/v1/trackwise/config` returns read-only configuration.
- **The Gap:** No `POST` or `PUT` endpoint exists to save updated gateway URLs, sync intervals, or OCR confidence thresholds into `source_system_connections`.
- **Target Architecture:** Implement `POST /api/v1/admin/source-config` in `backend/app/api/analytics_platform.py` and wire `SourceSystemConfigView.tsx` to persist and load settings dynamically.

### Gap D: Field Mapping Database Persistence
- **Existing Database Reality:** PostgreSQL table `system_taxonomies` contains **29 existing taxonomy entries** across pharmaceutical departments, regulatory frameworks, and canonical keys.
- **Existing Backend Service:** `pdf_ingestion_service.py` contains hardcoded dictionary normalization for department aliases.
- **The Gap:** UI modifications in `FieldMappingConfigView.tsx` update local React state without persisting to `system_taxonomies`.
- **Target Architecture:** Wire `FieldMappingConfigView.tsx` to `GET /api/v1/workspace/taxonomies` and `POST /api/v1/workspace/taxonomies` to save custom aliases directly into `system_taxonomies` without creating duplicate database tables.

---

## 3. Batch Variation Analysis Architecture & Real Data Specifications

### 3.1 Required Real Batch Input Data
- **File Formats:** Multi-batch CSV or Microsoft Excel (`.xlsx`) files.
- **Data Schema:**
  - `Batch_Number` (String, e.g. `B260801`)
  - `Manufacturing_Date` (ISO Date, e.g. `2026-08-10`)
  - `Process_Stage` (String, e.g. `Compression`, `Blending`, `Granulation`)
  - `Parameter_Name` (String, e.g. `Tablet Hardness`, `Compression Force`, `Assay`, `Dissolution_30min`)
  - `Parameter_Type` (String: `CQA` or `CPP`)
  - `Observed_Value` (Float, e.g. `12.4`)
  - `Target_Value` (Float, e.g. `12.0`)
  - `Lower_Limit` (Float, e.g. `9.0`)
  - `Upper_Limit` (Float, e.g. `15.0`)
  - `Unit` (String, e.g. `kP`, `kN`, `%`)
- **Data Ingestion Pipeline:**
  - Endpoint: `POST /api/v1/batch-variation/datasets` (multipart file upload).
  - Backend extracts rows, validates numeric columns, and stores records in `batch_variation_datasets` and `batch_variation_observations`.
- **Statistical Processing Engine:**
  - Computes Mean, Standard Deviation, and Relative Standard Deviation ($RSD = \frac{\sigma}{\mu} \times 100$).
  - Executes **Welch's unequal-variance t-test** (`scipy.stats.ttest_ind(equal_var=False)`) between target batch and cohort reference.
  - Identifies Tukey IQR outliers ($Q1 - 1.5 \times IQR$, $Q3 + 1.5 \times IQR$).
- **UI Visualization:**
  - Recharts `ComposedChart` showing individual batch observations, mean line, upper/lower specification limits, and Tukey outlier dots.
  - One-click handoff button: "Launch AI RCA" with batch number and outlier metrics pre-filled.

---

## 4. Four-Member Team Task Allocation

```mermaid
flowchart TD
    subgraph Lead["Team Member 1 (Technical Lead)"]
        M1_Arch["Shared Architecture & Navigation Alignment"]
        M1_Recon["Global Filters & Mathematical Reconciliation"]
        M1_Review["PR Code Review & Cross-Module Integration"]
        M1_Test["Final Pytest & Vite Production Verification"]
    end

    subgraph Member2["Team Member 2 (Analytics & Governance)"]
        M2_OOS["OOS/OOT Analytical Review (analytical_review_records)"]
        M2_Audit["Audit & Data Provenance (audit_logs / ALCOA+)"]
    end

    subgraph Member3["Team Member 3 (Data Infrastructure)"]
        M3_Source["Source System Config (source_system_connections)"]
        M3_Taxonomy["Field Mapping & Alias Normalization (system_taxonomies)"]
    end

    subgraph Member4["Team Member 4 (Statistical Data Science)"]
        M4_Batch["Batch Variation Analysis (batch_variation_datasets)"]
        M4_Stats["Real Multi-Batch CSV/Excel Ingestion & Welch's t-test"]
    end

    M1_Arch --> M2_OOS
    M1_Arch --> M3_Source
    M1_Arch --> M4_Batch
    M2_OOS --> M1_Review
    M2_Audit --> M1_Review
    M3_Source --> M1_Review
    M3_Taxonomy --> M1_Review
    M4_Batch --> M1_Review
    M1_Review --> M1_Test
```

---

### Team Member 1: Technical Lead (Architecture, Integration & Quality)
- **Objective:** Maintain application architecture, ensure light theme consistency, enforce global filter synchronization, review pull requests, and lead end-to-end testing.
- **Frontend Files:**
  - `frontend/src/App.tsx`
  - `frontend/src/components/shared/AppShell.tsx`
  - `frontend/src/components/shared/GlobalFilterBar.tsx`
  - `frontend/src/features/qms/ExecutiveQMSDashboardView.tsx`
- **Backend Files:**
  - `backend/app/api/analytics_platform.py`
  - `backend/app/main.py`
- **Database Tables:** `quality_events`, `investigations`, `capas`, `change_controls`.
- **API Endpoints:** `GET /api/v1/analytics/executive-summary`, `GET /api/v1/health`.
- **Dependencies:** None (Lead role coordinates other members).
- **Expected Output:** Cohesive application shell, mathematically reconciled dashboard ($204 = 50 + 154$), and zero console or build warnings.
- **Acceptance Criteria:**
  1. Universal Global Filter Bar reacts across all analytical modules.
  2. Reconciliation invariant holds across all filter permutations.
  3. All 49 automated pytest tests pass without regressions.
  4. Vite production build completes in under 12 seconds with 0 TypeScript errors.
- **Test Cases:**
  - `TC-M1-01`: Verify Global Filter changes (e.g. `Year=2026`) immediately update Executive Dashboard metrics.
  - `TC-M1-02`: Verify $Total = Open + Closed$ invariant check returns `BALANCED`.
  - `TC-M1-03`: Execute full test suite `pytest backend/tests/test_analytics_platform_suite.py backend/tests/test_qms_workflow.py backend/tests/test_analytics.py`.

---

### Team Member 2: Analytics & Regulatory Governance Engineer
- **Objective:** Connect OOS/OOT Analytical Review to live laboratory records and connect Audit Provenance to PostgreSQL audit logs.
- **Frontend Files:**
  - `frontend/src/features/advanced-analysis/OOSOOTAnalyticalReviewView.tsx`
  - `frontend/src/features/admin/AuditProvenanceView.tsx`
  - `frontend/src/lib/api.ts`
- **Backend Files:**
  - `backend/app/api/analytics_platform.py`
  - `backend/app/api/audit.py`
- **Database Tables:** `analytical_review_records`, `measurements`, `audit_logs`, `audit_records`.
- **API Endpoints:**
  - `GET /api/v1/analytical-review/records`
  - `GET /api/v1/audit/logs`
  - `GET /api/v1/audit/summary`
- **Dependencies:** Team Member 1 shared API client setup.
- **Expected Output:**
  1. `OOSOOTAnalyticalReviewView` renders the 16 real historical records from `analytical_review_records` with functional OOS, OOT, and OOL category filtering.
  2. `AuditProvenanceView` displays live append-only audit trail logs from `audit_logs` with before/after state diffs.
- **Acceptance Criteria:**
  1. No hardcoded `testRecords` or mock audit rows in component state.
  2. Clicking an OOS record opens the detail drawer with real batch, test parameter, and analytical method details.
  3. Clicking "Launch AI RCA" transfers the live record ID and context to the AI RCA engine.
  4. Audit log search filters by user, action, and date range in real time.
- **Test Cases:**
  - `TC-M2-01`: Verify `GET /api/v1/analytical-review/records` returns 16 records and renders in the table.
  - `TC-M2-02`: Verify category filter for `OOT_FLAGGED` isolates the Paracetamol HPLC assay excursion.
  - `TC-M2-03`: Verify `GET /api/v1/audit/logs` renders legitimate timestamps, users, and SHA-256 hashes.

---

### Team Member 3: Data Infrastructure & Master Data Engineer
- **Objective:** Implement database persistence for Source System Configuration and Field Mapping Taxonomies without creating duplicate tables.
- **Frontend Files:**
  - `frontend/src/features/admin/SourceSystemConfigView.tsx`
  - `frontend/src/features/admin/FieldMappingConfigView.tsx`
  - `frontend/src/lib/api.ts`
- **Backend Files:**
  - `backend/app/api/analytics_platform.py`
  - `backend/app/api/workspace.py`
  - `backend/app/services/pdf_ingestion_service.py`
- **Database Tables:** `source_system_connections`, `system_taxonomies`.
- **API Endpoints:**
  - `GET /api/v1/trackwise/config`
  - `POST /api/v1/admin/source-config` *(To be added in `analytics_platform.py`)*
  - `GET /api/v1/workspace/taxonomies`
  - `POST /api/v1/workspace/taxonomies`
- **Dependencies:** Team Member 1 API route structure.
- **Expected Output:**
  1. `SourceSystemConfigView` saves TrackWise gateway URLs and sync intervals directly into `source_system_connections`.
  2. `FieldMappingConfigView` loads existing 29 taxonomies from `system_taxonomies` and persists newly added department aliases.
- **Acceptance Criteria:**
  1. Saving settings in Source Config survives server restart and page reload.
  2. Adding an alias (e.g. `SOL-ORAL` $\rightarrow$ `Production - Solid Orals`) writes a row to `system_taxonomies` with `category='department'`.
  3. Newly added alias is immediately recognized by `pdf_ingestion_service.py` during document ingestion.
- **Test Cases:**
  - `TC-M3-01`: Submit new TrackWise gateway URL, reload page, and confirm persisted values.
  - `TC-M3-02`: Add department alias via UI, verify row inserted into `system_taxonomies`, and test PDF normalization.
  - `TC-M3-03`: Confirm invalid JSON or missing required fields return HTTP 422 with descriptive validation error.

---

### Team Member 4: Statistical Analytics & Data Science Engineer
- **Objective:** Enable real multi-batch dataset ingestion, observation extraction, automated Welch's t-test calculations, and Tukey outlier visualization.
- **Frontend Files:**
  - `frontend/src/features/advanced-analysis/BatchVariationAnalysisView.tsx`
  - `frontend/src/lib/api.ts`
- **Backend Files:**
  - `backend/app/api/analytics_platform.py`
  - `backend/app/services/statistical_analysis_service.py`
- **Database Tables:** `batch_variation_datasets`, `batch_variation_observations`, `statistical_run_records`.
- **API Endpoints:**
  - `GET /api/v1/batch-variation/datasets`
  - `POST /api/v1/batch-variation/datasets`
  - `POST /api/v1/batch-variation/datasets/{id}/analyze`
- **Dependencies:** Team Member 1 Recharts light theme layout.
- **Expected Output:**
  1. File dropzone accepting multi-batch CSV or Excel files.
  2. Automated extraction of observations into `batch_variation_observations`.
  3. Statistical execution endpoint computing Welch's t-test ($p$-value, $t$-stat) and Tukey IQR outliers against historical cohorts.
  4. Interactive Recharts run chart displaying real batch observations with upper/lower limits.
- **Acceptance Criteria:**
  1. Uploading a valid CSV with 10 batches successfully stores records in PostgreSQL.
  2. Running analysis outputs statistically validated $p$-value and flags batches exceeding limits.
  3. Clicking "Launch AI RCA" routes to `advanced-ai-rca` pre-populating the specific outlier batch number and observed parameter deviation.
- **Test Cases:**
  - `TC-M4-01`: Upload sample batch CSV via `POST /api/v1/batch-variation/datasets`, verify row count in `batch_variation_observations`.
  - `TC-M4-02`: Execute `POST /api/v1/batch-variation/datasets/{id}/analyze` and verify $p$-value calculated via SciPy.
  - `TC-M4-03`: Verify Tukey outlier threshold detection flags batches with $>1.5 \times IQR$ departure.

---

## 5. Dependency Matrix & Sprint Implementation Sequence

```
Sprint 1: Database Wiring & API Persistence (Days 1 - 3)
  ├── Member 1: Maintain AppShell routing & global filter contract
  ├── Member 2: Wire OOS/OOT Review to analytical_review_records (TC-M2-01)
  ├── Member 2: Wire Audit Provenance to audit_logs (TC-M2-03)
  ├── Member 3: Implement POST /admin/source-config & wire source_system_connections
  ├── Member 3: Wire Field Mapping to system_taxonomies
  └── Member 4: Create sample multi-batch CSV fixture & test POST /datasets endpoint

Sprint 2: Statistical Processing & UI Polish (Days 4 - 6)
  ├── Member 1: PR reviews and cross-module consistency verification
  ├── Member 2: Wire "Launch AI RCA" deep-link from OOS detail drawer
  ├── Member 3: Connect PDF ingestion normalization to live system_taxonomies
  └── Member 4: Connect BatchVariationAnalysisView to live datasets and Recharts

Sprint 3: Quality Assurance & Regulatory Verification (Days 7 - 8)
  ├── Member 1: Execute full automated test suite (49 pytest tests)
  ├── Member 1: Execute clean Vite production build
  ├── All Members: Perform end-to-end smoke test across all 17 main tabs
  └── Member 1: Update documentation and prepare engineering sign-off
```

---

## 6. Testing Strategy & Regulatory Verification

1. **Automated Unit & Integration Testing:**
   - Every new endpoint must have a corresponding pytest function in `backend/tests/`.
   - All tests must run with `$env:PYTHONPATH='.'; backend\.venv\Scripts\python.exe -m pytest ...` and pass 100%.
2. **Frontend Build Verification:**
   - Every sprint deliverable must compile cleanly with `npm --prefix frontend run build` with **0 TypeScript errors** and **0 lint errors**.
3. **ALCOA+ Data Integrity Verification:**
   - No mock data or fake audit events permitted in compliance views.
   - All analytical data must trace back to a database row in `pharma_intel`.
4. **Segregation of Duties Enforcement:**
   - Verify that authors cannot approve their own records across any module.

---

## 7. Definition of Done (DoD)

A task is officially **Done** only when:
1. **Codebase Integrity:** Written in existing project files without creating duplicate components or parallel database tables.
2. **Database Connected:** The screen displays real records from PostgreSQL (`pharma_intel`).
3. **No Hardcoded Mocks:** All client-side demonstration arrays are replaced with live API calls and loading states.
4. **Theme Standardized:** Strictly formatted in Enterprise Light Theme (`bg-white border-slate-200/90 text-slate-900`).
5. **Automated Tests Passing:** Pytest suite passes 100% without skipping or regressions.
6. **Zero Build Errors:** `tsc && vite build` succeeds without errors.
7. **Git Discipline:** Kept on local branch `master` with **no remote push or GitHub Actions**.

