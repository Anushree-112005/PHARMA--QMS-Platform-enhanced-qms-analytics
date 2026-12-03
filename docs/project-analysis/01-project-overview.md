# 01 — PharmaAI Project Overview & System Architecture

## 1. Project Purpose & Core Value Proposition

**PharmaAI** is an enterprise-grade **AI-Driven Pharmaceutical Quality Management System (QMS) Data Analytics, Trend Monitoring, Batch Variation Analysis, and Investigation Platform**. 

### 1.1 Architectural Realignment
The platform's architecture reflects a strategic realignment from traditional operational QMS systems:
- **Traditional Operational QMS (e.g., Sparta TrackWise, Veeva QMS):** Used by life-sciences manufacturing organizations for transactional record lifecycle management (manual incident reporting, CCB approval meetings, official CAPA assignments, wet-signature signoffs).
- **PharmaAI Intelligence Architecture:** Functions as an analytical, non-transactional intelligence layer sitting atop completed quality records and batch release datasets. It ingests official quality documents (PDFs) or receives read-only API syncs, parses structured data with SHA-256 deduplication, validates parameters against finished product specifications, executes comparative multi-batch statistics (Welch's t-test, relative standard deviation outliers), and provides cognitive AI root-cause investigation workspaces (Ishikawa 6M, adaptive 5-Why analysis) under strict 21 CFR Part 11 and EU Annex 11 governance.

---

## 2. Business Objectives

1. **Analytical Consolidation:** Synthesize quality events across four operational pillars—**Deviations**, **Investigations**, **CAPA**, and **Change Control**—into an Executive Analytics Dashboard with real-time mathematical reconciliation ($Total = Open + Closed$).
2. **Specification-Based Variant Analysis:** Ingest approved finished product specifications (ranges, limits, numerical constraints) and compare multiple analytical batch reports against them across 7 strict deterministic states: *Matches, Variations, Missing, Additional, Conflicting, Partial, Inconclusive*.
3. **Multi-Batch Statistical Trending:** Eliminate batch-to-batch variation by running automated statistical comparisons (cohort mean shifts, Welch's unequal-variance t-tests, Tukey IQR outliers, and RSD drift).
4. **OOS / OOT / OOL Triage:** Distinguish laboratory Out of Specification (OOS) excursions from statistical Out of Trend (OOT) drift and manufacturing Out of Limit (OOL) equipment alarms.
5. **Knowledge Vault & Regulatory Intelligence:** Index pharmaceutical Standard Operating Procedures (SOPs), pharmacopeial monographs, and regulatory guidance with dense vector embeddings and hybrid search, providing citations for all generated answers.
6. **Regulatory Compliance & Data Integrity:** Maintain ALCOA+ principles (Attributable, Legible, Contemporaneous, Original, Accurate), complete audit trails, and strict segregation of duties (authors cannot approve their own investigations).

---

## 3. Technology Stack Inventory

Based on direct source code inspection:

| Layer | Technology | Version | Purpose in Codebase |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | 19.0.0 | Component rendering, hooks, state management |
| **Language (Frontend)** | TypeScript | 5.5.4 | Type safety, enterprise domain schemas |
| **Build Tool & Bundler** | Vite | 5.4.21 | Hot Module Replacement (HMR), production rollup bundling |
| **CSS & Design System** | Tailwind CSS | 4.0.0 | Modern utility-first styling, unified Enterprise Light Theme |
| **Iconography** | Lucide React | 0.474.0 | Vector UI icons |
| **Charts & Visualizations** | Recharts | 2.15.1 | Composed charts, line series, bar charts, scatter plots |
| **Backend Framework** | FastAPI | 0.115.0+ | Asynchronous RESTful API engine, OpenAPI docs |
| **ASGI Web Server** | Uvicorn | 0.32.0 | Asynchronous event-loop server (`uvicorn backend.app.main:app`) |
| **ORM & Database Engine**| SQLAlchemy (Async) | 2.0.35 | Async ORM mappings, dialect abstraction, connection pooling |
| **Database Driver** | asyncpg | 0.30.0 | High-performance asynchronous PostgreSQL client |
| **Database Engine** | PostgreSQL | 16.x | Primary relational store (`localhost:5432/pharma_intel`) |
| **Authentication & Auth** | python-jose / passlib | 3.3.0 / 1.7.4 | JWT (HS256) bearer token issuing, PBKDF2/bcrypt hashing |
| **AI / LLM Integration** | Ollama Local / HTTPX | Custom | Local LLM inference (`nemotron-3`, `gpt-oss`, `gemma4`) |
| **Document Parsing** | PyPDF2 / pdfplumber | Latest | PDF text extraction, table segmentation, font analysis |
| **Mathematical Testing** | SciPy / NumPy | 1.14.0 / 2.1.0 | Welch's t-test, p-value calculations, IQR, standard deviation |
| **Automated Testing** | pytest / pytest-asyncio | 9.1.1 / 0.24.0 | Unit, integration, workflow, and GxP compliance test suites |

---

## 4. High-Level Architectural Diagram

```mermaid
flowchart TB
    subgraph Client["Presentation Layer (React 19 / TypeScript / Vite)"]
        UI_Shell["Enterprise AppShell (Light Theme)"]
        UI_Filter["Universal Global Filter Bar (Year / Qtr / Month / Dept)"]
        UI_Exec["Executive QMS Analytics Dashboard"]
        UI_Core["Core QMS Dashboards (Deviations / Investigations / CAPA / CC)"]
        UI_Variant["Variant Analysis Matrix (7 Classifications)"]
        UI_Batch["Batch Variation Analysis (Welch's t-test)"]
        UI_Knowledge["Knowledge Center (SOP Vault & AI Search)"]
        UI_Admin["Users, Roles & GxP Access Governance"]
    end

    subgraph Gateway["API & Security Layer (FastAPI 0.115)"]
        CORS["CORS & Origin Validation"]
        Auth_JWT["OAuth2 Password Bearer / JWT HS256"]
        RBAC["GxP Segregation of Duties & RBAC Middleware"]
        Audit_Middleware["ALCOA+ Append-Only Audit Interceptor"]
    end

    subgraph ServiceLayer["Business Logic & AI Engines"]
        Svc_Analytics["Executive Analytics & Mathematical Reconciliation"]
        Svc_Ingest["PDF Extraction & SHA-256 Deduplication Service"]
        Svc_TrackWise["TrackWise Read-Only Sync Adapter"]
        Svc_Stats["Statistical Engine (SciPy Welch t-test / Tukey IQR)"]
        Svc_Variant["Specification Matching & Variant Comparator"]
        Svc_Knowledge["Hybrid Vector Search & Document Chunker"]
        Svc_RCA["Cognitive 5-Why & 6M Ishikawa Engine"]
    end

    subgraph DataStore["Persistence & AI Services"]
        PG[("PostgreSQL 16 (pharma_intel - 82 Tables)")]
        Ollama["Local Ollama LLM Service (Port 11434)"]
        Vault["Source Document Storage (/vault)"]
    end

    UI_Shell --> Gateway
    Gateway --> ServiceLayer
    ServiceLayer --> PG
    ServiceLayer --> Ollama
    ServiceLayer --> Vault
```

---

## 5. Security Architecture & Regulatory Compliance

1. **Authentication:** OAuth2 Password Request Form `/api/v1/auth/token` delivering standard JWT access tokens.
2. **21 CFR Part 11 & EU Annex 11 Compliance:**
   - Strict segregation of duties prevents the author of an investigation or deviation from acting as the QA approver.
   - All state modifications produce immutable records in `audit_records` and `audit_logs` storing previous values, new values, user ID, IP address, and cryptographic timestamp.
   - Audit records are append-only; update and delete operations on audit tables are rejected at the ORM and SQL trigger layers.
3. **Data Provenance:** Every analytical record ingested from external sources carries an entry in `imported_record_provenances` documenting the source file hash, original record ID, ingestion operator, extraction confidence score, and normalization timestamp.

