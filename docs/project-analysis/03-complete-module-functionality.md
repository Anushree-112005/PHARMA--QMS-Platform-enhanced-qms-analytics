# 03 — Complete Module Functionality & Technical Analysis

This document provides a technical and operational breakdown of every main module and subtab in the PharmaAI platform.

---

# MODULE 1: Executive QMS Analytics Dashboard (`qms-dashboard`)

### 1.1 Purpose & Business Objective
The Executive QMS Analytics Dashboard is the platform's central cockpit. It provides senior leadership (QA Directors, Plant Heads, Regulatory Officers) with unified visibility into the company's quality posture across Deviations, Investigations, CAPA, and Change Control. It eliminates data silos, highlights SLA bottlenecks, and guarantees mathematical integrity through its built-in reconciliation engine.

### 1.2 Subtabs & UI Components
- **Top Metrics Row (5 Summary Cards):**
  1. *Total Quality Records:* Consolidated count of all tracked quality records ($N=204$).
  2. *Open Action Records:* Sum of records undergoing active remediation, investigation, or review ($N=50$).
  3. *Closed Records:* Sum of records formally approved, verified, and closed ($N=154$).
  4. *Overdue Records:* Quality events exceeding regulatory SLA turnaround targets ($N=39$).
  5. *Root Incidents (Deduplicated):* Originating non-conformances ($N=159$) excluding child investigation records.
- **Reconciliation Banner:**
  - Evaluates the mathematical invariant:
    $$\text{Total Records} (204) = \text{Open Records} (50) + \text{Closed Records} (154)$$
  - Renders a green `BALANCED` badge if equal, or an amber warning pill if inconsistent.
- **4 Pillar Analytical Cards:**
  - *Deviations Card:* Total: 92, Open: 19, Closed: 73, Overdue: 14.
  - *Investigations Card:* Total: 45, Open: 9, Closed: 36, Overdue: 6.
  - *CAPA Card:* Total: 32, Open: 16, Closed: 16, Overdue: 15.
  - *Change Control Card:* Total: 35, Open: 6, Closed: 29, Overdue: 4.
- **Monthly Incident Velocity Chart:** Recharts `ComposedChart` showing incident creation trends versus closure rates across the preceding 12 months.
- **Department Distribution Chart:** Horizontal bar chart breaking down quality occurrences across Production, QC, QA, Engineering, and Warehouse.
- **Underlying Record Drill-Down Modal (`RecordDetailModal.tsx`):** Triggered by clicking "Inspect Underlying Records"; renders full record metadata, assigned owners, and root incident linkage.

### 1.3 Backend & Database Implementation
- **Router:** `backend/app/api/analytics_platform.py`
- **Endpoints:**
  - `GET /api/v1/analytics/executive-summary`
  - Parameters: `year`, `quarter`, `month`, `department` (all query params filtered dynamically in SQL).
- **Service Functions:** `get_executive_analytical_summary()`
- **Database Tables:** `deviations`, `investigations`, `capas`, `change_controls`, `source_ingestion_documents`.
- **SQL Logic:** Queries status fields, executes `func.count()`, joins on parent deviation IDs for child deduplication, and calculates age via `func.now() - record.created_at > interval '30 days'`.
- **AI Integration:** None (100% deterministic calculations ensuring regulatory audit reproducibility).

---

# MODULE 2: Core QMS Analytical Dashboards

## 2.1 Deviations Analytics (`analytics-deviations`)
- **Purpose:** Monitor process excursions, equipment malfunctions, and environmental departures from approved procedures.
- **Key Features:** Stage-wise aging chronology (Initiation $\rightarrow$ Risk Assessment $\rightarrow$ Investigation $\rightarrow$ QA Review $\rightarrow$ Closure), critical vs minor deviation ratios, and root cause classification.
- **Backend Endpoint:** `GET /api/v1/analytics/deviation-stages`, `GET /api/v1/qms/deviations`
- **Database Tables:** `deviations`, `quality_events`.

## 2.2 Investigations Analytics (`analytics-investigations`)
- **Purpose:** Analytical overview of lab and manufacturing investigations, tracking investigation duration, recurrence rates, and lab-vs-manufacturing root cause ratios.
- **Distinction:** This module provides *macro-level portfolio analytics*, whereas the separate *AI Investigation & RCA Engine* provides *micro-level cognitive investigation tools*.
- **Backend Endpoint:** `GET /api/v1/qms/investigations`
- **Database Tables:** `investigations`, `rca_records`.

## 2.3 CAPA Analytics (`analytics-capas`)
- **Purpose:** Monitor Corrective and Preventive Actions, overdue implementation actions, and post-closure effectiveness check pass/fail rates.
- **Backend Endpoint:** `GET /api/v1/qms/capas`
- **Database Tables:** `capas`, `effectiveness_checks`.

## 2.4 Change Control Analytics (`analytics-changes`)
- **Purpose:** Track facility, equipment, process, and supplier changes, assessing regulatory impact, submission requirements, and post-approval implementation timelines.
- **Backend Endpoint:** `GET /api/v1/qms/change-controls`
- **Database Tables:** `change_controls`, `regulatory_commitments`.

---

# MODULE 3: Data Sources & Ingestion

## 3.1 Document Ingestion (`data-sources-pdf`)
- **Purpose:** Ingest official quality reports (PDF format) generated from external transactional systems.
- **Complete Workflow:**
  1. Operator drags and drops PDF into the dropzone.
  2. Frontend calculates file size and calls `POST /api/v1/ingestion/upload`.
  3. Backend computes SHA-256 hash. If duplicate hash found, raises duplicate warning without re-inserting.
  4. Text and table parsing (`pdf_ingestion_service.py`) extracts record ID, date, department, product, batch, and description.
  5. Extracted entities are stored in `source_ingestion_documents` and `imported_record_provenances`.

## 3.2 Imported Records Repository (`data-sources-records`)
- **Purpose:** Ledger of all ingested quality documents with processing timestamps, extraction status, and provenance metadata.
- **Backend Endpoint:** `GET /api/v1/ingestion/history`
- **Database Tables:** `source_ingestion_documents`, `imported_record_provenances`.

## 3.3 TrackWise Sync Adapter (`data-sources-trackwise`)
- **Purpose:** Read-only integration adapter simulating automated data sync from external Sparta TrackWise gateways.
- **Workflow:** Tests connection parameters, executes read-only pull, normalizes external taxonomy into internal tables, and logs ALCOA+ audit entry.
- **Backend Endpoints:** `GET /api/v1/trackwise/config`, `POST /api/v1/trackwise/sync`.

---

# MODULE 4: Advanced Statistical & Variant Analytics

## 4.1 Variant Analysis (`advanced-variant-analysis`)
- **Purpose:** Specification-based multi-document comparison.
- **Architecture & Inner Tabs:**
  - **Tab 1: Specification Review:** Displays approved finished product specifications from `spec_documents` and `spec_requirements` (e.g. Assay: 95.0% - 105.0%, Dissolution: $\ge 80\%$ at 30 min, Hardness: 9 - 15 kP).
  - **Tab 2: Multi-Document Comparison Matrix:** Compares analytical batch test reports against the active specification across **7 strict states**:
    1. *Match:* Value satisfies numerical/textual specification.
    2. *Variation:* Value falls outside specification limit.
    3. *Missing:* Required specification parameter is absent in the document.
    4. *Additional:* Document reports a parameter not defined in the specification.
    5. *Conflicting:* Document contains multiple contradictory values for the same test.
    6. *Partial:* Value is reported incompletely (e.g. missing units).
    7. *Inconclusive:* Textual ambiguity prevents deterministic validation.
- **Backend Endpoints:**
  - `GET /api/v1/variant-analysis/specifications`
  - `GET /api/v1/variant-analysis/sessions`
  - `POST /api/v1/variant-analysis/sessions`
  - `POST /api/v1/variant-analysis/sessions/{session_id}/analyze`
- **Database Tables:** `spec_documents`, `spec_requirements`, `analysis_sessions`, `input_documents`, `variant_findings`.

## 4.2 Batch Variation Analysis (`advanced-batch-variation`)
- **Purpose:** Multi-batch statistical quality control and process capability monitoring.
- **Capabilities:**
  - Compares target batch against historical cohort reference.
  - Calculates Mean, Standard Deviation, and Relative Standard Deviation (RSD).
  - Executes **Welch's two-sample unequal-variance t-test** via SciPy to identify statistically significant shifts ($p < 0.05$).
  - Detects Tukey IQR outliers ($Q1 - 1.5 \times IQR$ and $Q3 + 1.5 \times IQR$).
  - Action button: "Launch AI RCA" with prefilled batch parameters.
- **Backend Endpoints:** `GET /api/v1/batch-variation/datasets`, `POST /api/v1/batch-variation/datasets/{id}/analyze`.
- **Database Tables:** `batch_variation_datasets`, `batch_variation_observations`, `statistical_run_records`.

## 4.3 OOS/OOT Analytical Review (`advanced-oos-oot`)
- **Purpose:** Analytical triage interface categorizing quality excursions into:
  - *Out of Specification (OOS):* Direct release specification limit breach.
  - *Out of Trend (OOT):* Within specification, but exhibiting historical statistical drift ($>3\sigma$).
  - *Out of Limit (OOL):* Manufacturing equipment in-process alarm parameter excursion.
- **Backend Endpoints:** `GET /api/v1/analytical-review/records`
- **Database Tables:** `analytical_review_records`, `measurements`.

## 4.4 AI Investigation & RCA Engine (`advanced-ai-rca`)
- **Purpose:** Cognitive root-cause workspace supporting lead investigators and QA reviewers.
- **5-Step Investigation Workflow:**
  1. *Step 1 — Incident Understanding:* Ingestion of incident title, batch number, equipment ID, and factual narrative.
  2. *Step 2 — 6M Ishikawa Matrix:* Automated cause-and-effect breakdown across Machine, Man, Method, Material, Measurement, Milieu failure pathways. Investigator retains power to Accept or Exclude hypotheses.
  3. *Step 3 — Dynamic 5-Why Dialogue:* Adaptive inquiry turns that respond dynamically to investigator answers rather than fixed static scripts.
  4. *Step 4 — Hypothesis Testing:* Formulates physical test protocols and expected acceptance criteria to verify or refute candidate root causes.
  5. *Step 5 — QA Review & Human Validation Gate:* Enforces 21 CFR Part 11 segregation of duties: author submits analysis; authorized QA Reviewer conducts final validation sign-off.
- **Backend Endpoints:** `POST /api/v1/ai-investigation/sessions`, `POST /api/v1/ai-investigation/sessions/{id}/why-turn`, `POST /api/v1/ai-investigation/sessions/{id}/submit-qa`, `POST /api/v1/ai-investigation/sessions/{id}/qa-review`.
- **Database Tables:** `ai_investigation_sessions`, `six_m_classifications`, `investigation_why_turns`, `hypothesis_test_suggestions`.

---

# MODULE 5: Knowledge Center (`knowledge-center`)

### 5.1 Purpose & Business Objective
The Knowledge Center is an enterprise regulatory intelligence vault. It ingests Standard Operating Procedures (SOPs), pharmacopeial monographs (USP, EP, IP), and internal quality policies, making them searchable via hybrid dense vector retrieval and empowering an AI Knowledge Assistant that answers regulatory queries with exact source citations.

### 5.2 Inner Tabs & Features
- **Tab 1: Document Vault:** Searchable document grid displaying filename, category, version, upload timestamp, and chunk count.
- **Tab 2: Document Chunk Viewer:** Inspects extracted text segments, paragraph offsets, and token lengths.
- **Tab 3: AI Knowledge Assistant:** Interactive Q&A chat interface. Formulates answers using verified document context and appends verbatim citations (document title, section, page).
- **Backend Endpoints:**
  - `GET /api/v1/knowledge/documents`
  - `POST /api/v1/knowledge/upload`
  - `POST /api/v1/knowledge/search` (Hybrid keyword + embedding similarity)
  - `POST /api/v1/knowledge/ask`
- **Database Tables:** `knowledge_documents`, `document_chunks`.
- **AI Integration:** Local Ollama embeddings (`nomic-embed-text` / `all-minilm`) and generation model (`gpt-oss:120b` / `nemotron-3-ultra`).

---

# MODULE 6: Administration & Governance

## 6.1 Platform Users & Roles (`admin-users-roles`)
- **Purpose:** User provisioning, credential management, persona testing, and GxP access governance.
- **Features:**
  - **Live User Accounts Table:** Shows usernames, roles, departments, emails, and active status.
  - **"+ Create New User" Action:** Form provisioning new user accounts with credentials and role assignment.
  - **Edit User Modal:** Update role, department, or account status.
  - **One-Click Persona Switcher ("Test Role"):** Allows testing any GxP role in real time without logout/login friction.
  - **GxP Access Matrix:** Visual matrix mapping 10 core roles across all platform modules.
- **Backend Endpoints:** `GET /api/v1/auth/users`, `POST /api/v1/auth/users`, `GET /api/v1/auth/roles/matrix`.

## 6.2 Audit & Data Provenance (`admin-audit-provenance`)
- **Purpose:** 21 CFR Part 11 and ALCOA+ compliance ledger tracking every critical state change.
- **Features:** Append-only ledger displaying timestamp, operator, module, action type, IP address, previous value, and new value.
- **Backend Endpoints:** `GET /api/v1/audit/logs`, `GET /api/v1/audit/summary`.
- **Database Tables:** `audit_records`, `audit_logs`.

## 6.3 Source System Configuration (`admin-source-config`)
- **Purpose:** Configuration of external QMS API gateways, mTLS credentials, sync intervals, and OCR file size limits.
- **Backend Endpoints:** `GET /api/v1/trackwise/config`, `POST /api/v1/trackwise/config`.
- **Database Tables:** `source_system_connections`.

## 6.4 Extraction & Field Mapping (`admin-field-mapping`)
- **Purpose:** Configurable dictionary mapping external non-standard department names and engineering units to canonical platform terms.

