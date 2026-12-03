# PharmaAI — Software Architecture Document (SAD)

## 1. Executive Summary & System Overview

**PharmaAI** is an enterprise-grade AI and Quality Management System (QMS) engineered for pharmaceutical manufacturing and regulatory compliance (US FDA 21 CFR Part 11, EU cGMP Annex 11, and ICH Guidelines Q8 through Q12).

### Core Architectural Principles
1. **Deterministic Compute (The LLM Never Calculates):** All mathematical and statistical metrics (Statistical Process Control / Nelson Rules 1–8, $Cp$, $Cpk$, CUSUM, EWMA, OEE, WAPE forecast error) are strictly computed via Python math algorithms (`numpy`, `scipy`). The LLM is prohibited from computing numerical data.
2. **Specification-Based Variant Analysis:** Evaluates batch records and Certificates of Analysis (CoAs) against master specifications using deterministic boundary rules (`NLT`, `NMT`, `RANGE`, `EQUAL`).
3. **Knowledge Center RAG:** Retrieves evidence across dossiers and SOPs using local embeddings (`nomic-embed-text`), in-memory reciprocal rank fusion (RRF), and cross-encoder re-ranking with strict citation enforcement and abstention.
4. **GxP Governance & Part 11:** Append-only audit trail (`AuditLog`) capturing before/after JSON states and electronic signatures requiring password verification and regulatory reasons.

---

## 2. Technology Stack

```
+----------------------------------------------------------------------------------------------------+
|                                      TECHNOLOGY STACK SUMMARY                                      |
+----------------------------------------------------------------------------------------------------+
| Frontend:  React 18.3.1, TypeScript 5.2.2, Vite 5.3.1, Tailwind CSS 3.4.4, Recharts 2.12.7         |
| Backend:   FastAPI 0.143.0, Uvicorn 0.54.0, SQLAlchemy 2.1.4 (Async), Pydantic v2 (2.14.1)         |
| Database:  PostgreSQL (asyncpg 0.32.0) / SQLite (aiosqlite 0.22.1)                                 |
| AI / LLM:  Ollama Engine (Port 11434) — nomic-embed-text (768-dim), Nemotron-3, GPT-OSS, Gemma    |
| Parsing:   PyPDF 6.20.1, Python-Docx 1.2.0, Native ZIP/XML ElementTree (PPTX Engine)              |
| Testing:   Pytest 9.1.1 (63 automated tests passing in 2.76s)                                      |
+----------------------------------------------------------------------------------------------------+
```

---

## 3. System Architecture & Component Flow

```mermaid
graph TD
    User["QA Specialist / Investigator Browser (Port 5173)"] -->|React SPA| AppShell["AppShell Layout"]
    
    subgraph Frontend ["Presentation Layer"]
        AppShell --> QMS_Views["11 QMS Module Views"]
        AppShell --> Variant_View["Variant Analysis (3 Tabs)"]
        AppShell --> Knowledge_View["Knowledge Center (RAG)"]
        AppShell --> Approvals_View["21 CFR Part 11 Approvals"]
        QMS_Views --> API_Client["api.ts (Fetch Wrapper)"]
        Variant_View --> API_Client
        Knowledge_View --> API_Client
        Approvals_View --> API_Client
    end

    API_Client -->|REST API (Port 8000)| Gateway["FastAPI Application"]

    subgraph Backend ["Application Layer"]
        Gateway --> AuthRouter["/api/v1/auth"]
        Gateway --> QmsRouter["/api/v1/qms"]
        Gateway --> VariantRouter["/api/v1/variant-analysis"]
        Gateway --> KnowledgeRouter["/api/v1/knowledge"]
        Gateway --> AgentRouter["/api/v1/agents"]
        Gateway --> AuditRouter["/api/v1/audit"]

        QmsRouter --> SPCEngine["Analytics SPC & Capability Engine"]
        VariantRouter --> VariantComp["VariantComparator (Boundary Math)"]
        KnowledgeRouter --> HybridSearch["Hybrid Search (Vector + BM25 RRF)"]
        KnowledgeRouter --> DocParser["Multi-Format Parser (PDF, DOCX, PPTX)"]
        AgentRouter --> AuditService["Audit Trail & Signature Service"]
    end

    subgraph Persistence ["Data & Inference"]
        Gateway --> DB[(PostgreSQL / SQLite via Asyncpg)]
        HybridSearch --> VectorCache[(In-Memory VectorIndexCache)]
        HybridSearch --> Ollama["Ollama AI Engine (Port 11434)"]
    end
```

---

## 4. Frontend Architecture & Navigation

The frontend is a React 18 Single-Page Application (SPA) driven by stateful tab navigation in `App.tsx` (persisting user sessions and listening for `pharma_auth_expired` events).

### Active Navigation Tiers (`AppShell.tsx`)
1. **Executive Quality Oversight:**
   - **Executive QMS Dashboard (`qms-dashboard`):** Real-time site KPIs, open deviations, overdue investigations, and risk distributions (`/api/v1/qms/executive-metrics`).
   - **Quality Event Register (`qms-register`):** Master intake register for deviations, OOS, customer complaints, and audit findings (`/api/v1/qms/events`).
2. **Core GxP Quality Workflows:**
   - **Deviations Management (`qms-deviations`):** Deviation lifecycle, containment actions, and batch quarantine.
   - **Investigations & OOS (`qms-investigations`):** Phase I Laboratory and Phase II Manufacturing investigations (`/api/v1/qms/investigations`).
   - **Root Cause Analysis (`qms-rca`):** Interactive 5-Whys analysis and Ishikawa 6M Fishbone diagrams (`/api/v1/qms/rcas`).
   - **CAPA Management (`qms-capas`):** Corrective & Preventive Action assignments and execution tracking (`/api/v1/qms/capas`).
   - **Change Control (`qms-changes`):** Impact assessment, validation testing, and regulatory filing classification (CBE-30, PAS) (`/api/v1/qms/change-controls`).
3. **Compliance, QbD & Analytics:**
   - **QbD & ICH Guidelines (`qms-qbd`):** Design Space registers, CQAs, CPPs, and ICH Q8–Q12 alignment (`/api/v1/qms/qbd-records`).
   - **Trending & Analytics (`qms-trending`):** SPC control charts, Nelson rules violations, Cpk evaluation.
   - **SLA & Effectiveness (`qms-sla`):** Formal due date extension requests and 30/60/90/180-day CAPA effectiveness checks.
4. **Specification & Document Intelligence:**
   - **Variant Analysis (`variant-analysis`):** 3-tab specification library, multi-document batch record upload, comparison matrix, and deviation linkage.
   - **Knowledge Center (`knowledge-center`):** Multi-format document library, semantic RAG Q&A with strict citations.
   - **Approvals & Signatures (`approvals`):** 21 CFR Part 11 pending signature queue.

---

## 5. Backend Architecture & API Summary

### Application Lifecycle & Routers
- **FastAPI Lifespan:** Automatically executes table schema creation (`init_db`) and foundation data seeding (`seed_database`, `seed_qms_foundation`) on startup.
- **Active Routers (Mounted in `main.py`):**
  - `/api/v1/auth`: JWT login (`/auth/token`) and profile inspection (`/auth/me`).
  - `/api/v1/qms`: 17 endpoints managing events, investigations, RCAs, CAPAs, change controls, effectiveness checks, extensions, and AI triage assist.
  - `/api/v1/variant-analysis`: 19 endpoints managing specification library, multi-file inputs, boundary analysis, comparison matrices, and CSV export.
  - `/api/v1/knowledge`: 7 endpoints managing document ingestion, chunking, bulk deletion, and grounded RAG query.
  - `/api/v1/agents`: 5 endpoints managing recommendations, decisions, and execution streams.
  - `/api/v1/audit`: Append-only audit trail query endpoint.
  - `/api/v1/events`: Real-time system event log.
- **Un-routed Legacy Files (Dead Code in `api/`):** `jobs.py`, `manufacturing.py`, `quality.py`, `regulatory.py`, `supply.py`, `models_benchmark.py` (legacy prototypes not mounted in `main.py`).

---

## 6. Database Schema & Key Entities

All persistent models inherit from `BaseModel` providing UUIDv4 primary keys, UTC timestamps, `created_by`, and GxP soft-delete (`is_deleted = True`):

```mermaid
erDiagram
    AnalysisSession ||--o{ SpecDocument : "binds"
    AnalysisSession ||--o{ InputDocument : "contains"
    AnalysisSession ||--o{ VariantFinding : "generates"
    SpecDocument ||--o{ SpecRequirement : "extracts"
    SpecRequirement ||--o{ VariantFinding : "evaluated in"
    InputDocument ||--o{ VariantFinding : "tested against"

    KnowledgeDocument ||--o{ DocumentChunk : "segments into"

    QualityEvent ||--o| Investigation : "initiates"
    Investigation ||--o| RCARecord : "analyzes"
    RCARecord ||--o| CAPA : "generates"
    CAPA ||--o{ EffectivenessCheck : "verifies"
    QualityEvent ||--o{ ExtensionRequest : "SLA extension"
```

### Key Data Models
1. **`AuditLog`:** Append-only 21 CFR Part 11 audit records (`action`, `entity_type`, `entity_id`, `performed_by`, `user_role`, `reason`, `before_state`, `after_state`, `timestamp`).
2. **`QualityEvent`:** Master quality record (`event_no`, `event_type`, `severity`, `status`, `product_name`, `batch_no`, `reported_date`, `target_due_date`, downstream linkage IDs).
3. **`Investigation`:** Phase I laboratory / Phase II manufacturing investigation (`test_parameter`, `initial_result`, `retest_results`, `lab_error_identified`, `lot_disposition`).
4. **`RCARecord`:** Root cause evaluations (`methodology`: 5-Whys or 6M Fishbone, `five_whys_data`, `fishbone_data`, `root_cause_statement`).
5. **`CAPA`:** Corrective and preventive actions (`action_plan`, `owner`, `due_date`, `status`).
6. **`ChangeControl`:** Formal change requests (`classification`, `change_type`, `description`, `impact_assessment`, `regulatory_filing_type`).
7. **`EffectivenessCheck`:** Post-closure verification intervals (30/60/90/180 days, `recurrence_observed`, `status`: Effective/Ineffective).
8. **`SpecDocument` & `SpecRequirement`:** Reference specifications and extracted acceptance criteria (`req_code`, `clause_ref`, `parameter`, `expected_value`, `operator`, `unit`).
9. **`InputDocument` & `VariantFinding`:** Input batch records/CoAs and comparative evaluation findings (`finding_category`, `evaluation_status`: PASS/FAIL/REVIEW/MISSING, `difference_explanation`, `supporting_evidence`).
10. **`KnowledgeDocument` & `DocumentChunk`:** Ingested documentation and chunks with JSON embedding representations.

---

## 7. Variant Analysis Pipeline

The Variant Analysis module compares batch manufacturing records against release specifications in three steps:

1. **Tab 1 — Specification Library:** Uploads master specifications (PDF/Word). Regex extracts clauses (`REQ-001`), parameters (e.g., *Tablet Hardness*, *Assay*, *Dissolution*), thresholds, and operators (`NLT`, `NMT`, `RANGE`, `EQUAL`). Spreadsheets (`.xlsx`, `.csv`) are rejected.
2. **Tab 2 — Input Documents:** Multi-document upload of test summaries and CoAs with SHA-256 deduplication, associated with the current `AnalysisSession`.
3. **Tab 3 — Variant Analysis Results:**
   - **Boundary Comparison:** 
     - `RANGE` ($lower \le observed \le upper$): Evaluates boundaries and computes delta.
     - `NMT` ($observed \le upper$) / `NLT` ($observed \ge lower$).
     - `EQUAL`: Normalized string/numerical match.
   - **Finding Categorization:** `Match`, `Variation`, `Missing requirement`, `Additional content`, `Conflicting statement`.
   - **Status:** `PASS` (compliant), `FAIL` (out-of-spec), `REVIEW` (uncertain), `MISSING` (omitted).
   - **Downstream Integration:** Generates a consolidated cross-document comparison matrix, enables CSV export, and allows direct one-click escalation to a QMS Deviation or OOS.

---

## 8. Knowledge Center & Document Intelligence (RAG)

1. **Document Ingestion:** Parses PDF (`pypdf`), Word (`python-docx`), and PowerPoint (`.pptx` via native ZIP XML parser).
2. **Chunking:** Splits documents preserving page numbers, section titles, and clause structures.
3. **Hybrid Search & Ranking:**
   - **Dense Search:** `nomic-embed-text` (768 dimensions) via an in-memory `VectorIndexCache` with NumPy cosine dot products.
   - **Sparse Search:** Token and keyword overlap for exact codes and clause identifiers.
   - **Fusion (RRF):** Reciprocal Rank Fusion ($k = 60$) merges dense and sparse results:
     $$RRF(d) = \sum \frac{1}{60 + \text{rank}(d)}$$
   - **Re-ranking:** Context re-ordering via `RerankerService`.
4. **Grounded Generation:** Enforces strict citations (e.g., `[BMR_Batch_8821.pdf, Page 4]`). If evidence is insufficient, the model is instructed to abstain rather than speculate.

---

## 9. Security & 21 CFR Part 11 Controls

- **Electronic Signatures:** Implemented in `ApprovalModal.tsx`. Captures signer username, cryptographic password challenge, and mandatory regulatory justification reason.
- **Append-Only Audit Trail:** `backend/app/core/audit.py` records immutable `AuditLog` rows capturing before/after JSON states.
- **Soft-Delete Enforcement:** Physical SQL `DELETE` is prohibited on GxP records; all deletions update `is_deleted = True`.

---

## 10. Prioritized Technical Debt & Gaps

| Severity | Gap / Finding | File Location | Impact | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- |
| **CRITICAL** | Permissive Auth Fallback | `backend/app/core/security.py#L35-58` | Requests with missing/invalid tokens default to `Admin` role. | Enforce strict JWT verification; reject unauthenticated calls. |
| **HIGH** | Wildcard CORS Setting | `backend/app/main.py#L32` | `allow_origins=["*"]` exposes API to unauthorized cross-origin calls. | Restrict origins strictly to `BACKEND_CORS_ORIGINS`. |
| **MEDIUM** | Un-routed Legacy API Files | `backend/app/api/` (`jobs.py`, etc.) | Dead prototype code creates architectural confusion. | Archive or remove un-mounted legacy router files. |
| **MEDIUM** | In-Memory Vector Cache | `backend/app/services/hybrid_search.py` | Vectors stored as JSON arrays and loaded into RAM; limited to ~50k chunks. | Adopt PostgreSQL `pgvector` extension for native vector indexing. |
| **MEDIUM** | Synchronous Upload Processing| `backend/app/api/variant_analysis.py` | Parsing 100+ documents synchronously ties up FastAPI worker threads. | Implement a Celery/Redis background worker queue. |
| **LOW** | Lifespan Auto-Seeding | `backend/app/main.py#L17-18` | Synthetic seed data re-injected on every application restart. | Gate seeders behind an explicit CLI startup flag (`--seed`). |

---

## 11. Key Open Questions for Production Deployment

1. **Target Hosting Infrastructure:** Clarification needed on containerization (Docker/Kubernetes vs. Bare-Metal VM).
2. **Vector Database Strategy:** Decision on upgrading from in-memory NumPy cache to PostgreSQL `pgvector` or dedicated vector store (Qdrant/Milvus).
3. **Enterprise Identity Provider:** Decision on integrating enterprise SSO (Azure AD / Okta via SAML/OIDC) for 21 CFR Part 11 credentials.
4. **LLM Runtime Environment:** Confirmation of local GPU server specs (e.g., NVIDIA RTX 4090 / A100) vs. private cloud LLM gateway.
