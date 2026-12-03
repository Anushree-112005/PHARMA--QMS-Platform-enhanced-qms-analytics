# 10 — Complete End-to-End User Workflows

This document details the step-by-step operational workflows across every primary capability of the PharmaAI platform.

---

## Workflow 1: Executive Quality Intelligence & KPI Reconciliation

```mermaid
sequenceDiagram
    autonumber
    actor Exec as QA Director / Executive
    participant UI as Executive Dashboard
    participant Filter as Global Filter Bar
    participant API as Analytics Platform API
    participant DB as PostgreSQL (pharma_intel)

    Exec->>UI: Logs in & views Executive Dashboard
    UI->>Filter: Applies Global Filters (e.g., Year 2026, Dept: Manufacturing)
    Filter->>API: GET /api/v1/analytics/executive-summary?year=2026&department=Manufacturing
    API->>DB: Query deviations, investigations, capas, change_controls with filters
    DB-->>API: Return counts: Total (204), Open (50), Closed (154), Overdue (39)
    API->>API: Validate Total == Open + Closed
    API-->>UI: Return summary JSON (reconciliation_status: "BALANCED")
    UI-->>Exec: Displays balanced KPI cards, velocity charts, and pillar distributions
    Exec->>UI: Clicks "Inspect Underlying Records (204)"
    UI->>API: Fetch underlying record list
    API-->>UI: Return record items
    UI-->>Exec: Opens RecordDetailModal with root incident linkage
```

---

## Workflow 2: Specification-Based Multi-Document Variant Analysis

```mermaid
sequenceDiagram
    autonumber
    actor Analyst as Analytical QA Specialist
    participant UI as Variant Analysis View
    participant API as Variant Analysis API
    participant Comparator as Variant Comparator Service
    participant DB as PostgreSQL (pharma_intel)

    Analyst->>UI: Navigates to Variant Analysis -> Tab 1 (Spec Review)
    UI->>API: GET /api/v1/variant-analysis/specifications
    API->>DB: Select approved specifications
    DB-->>UI: Renders specifications list
    Analyst->>UI: Selects "Amoxicillin Trihydrate 500mg Finished Spec"
    Analyst->>UI: Switches to Tab 2 (Multi-Doc Comparison Matrix)
    Analyst->>UI: Uploads Batch Release Test Reports (PDF / Word)
    UI->>API: POST /api/v1/variant-analysis/sessions/{id}/analyze
    API->>Comparator: Extract parameters & evaluate against approved spec limits
    Comparator->>Comparator: Classify into 7 states (Match, Variation, Missing, Additional, etc.)
    Comparator->>DB: Persist variant_findings and input_documents
    DB-->>UI: Returns comparison matrix with highlighted variations
    Analyst->>UI: Clicks on "Assay: 92.4% (Variation)"
    UI-->>Analyst: Opens Verbatim Citation Drawer citing page 4 paragraph 2 of CoA
```

---

## Workflow 3: Multi-Batch Variation & Cognitive AI RCA Hand-Off

```mermaid
sequenceDiagram
    autonumber
    actor Lead as Lead Investigator
    participant UI_Batch as Batch Variation View
    participant API_Stats as Statistical API
    participant UI_RCA as AI Investigation & RCA Engine
    participant LLM as Ollama Local (gpt-oss:120b)

    Lead->>UI_Batch: Selects Product "Paracetamol 500mg" & Batch Cohort B260801-B260810
    UI_Batch->>API_Stats: POST /api/v1/batch-variation/datasets/{id}/analyze
    API_Stats->>API_Stats: Calculate Mean, RSD, Welch's t-test (p < 0.05), Tukey IQR outliers
    API_Stats-->>UI_Batch: Returns run chart & flags Batch B260802 as Hardness Outlier
    Lead->>UI_Batch: Clicks "Launch AI RCA for Batch B260802"
    UI_Batch->>UI_RCA: Navigates to AI RCA with prefilled parameters
    Lead->>UI_RCA: Step 2: Reviews 6M Ishikawa causality (Machine, Material, Method, etc.)
    Lead->>UI_RCA: Step 3: Conducts 5-Why adaptive dialogue
    UI_RCA->>LLM: Inquires next turn based on prior investigator observation
    LLM-->>UI_RCA: Generates targeted equipment setup probe
    Lead->>UI_RCA: Step 5: Submits completed analysis for QA Review
    Note over UI_RCA: Segregation of duties prevents Lead from self-approving
    actor QA as QA Reviewer
    QA->>UI_RCA: Authenticates as QA Reviewer, reviews evidence, and formally signs off
```

---

## Workflow 4: Knowledge Center SOP Search & Verbatim AI Consultation

1. **Document Upload & Indexing:**
   - Operator navigates to **Knowledge Center** (`knowledge-center`).
   - Uploads new regulatory standard (e.g. `USP-Monograph-Sterile-Injectables-2026.pdf`).
   - Backend chunks document into 512-token segments, computes dense vector embeddings, and stores entries in `knowledge_documents` and `document_chunks`.
2. **Hybrid Search & Question Answering:**
   - Quality officer enters query in AI Assistant: *"What is the acceptable holding time for pre-sterilization bioburden testing?"*
   - Backend performs hybrid search (BM25 keyword + dense cosine similarity).
   - Reranks top 20 candidates down to top 5 excerpts.
   - Local LLM (`gpt-oss:120b`) synthesizes answer with mandatory verbatim citations:
     > *"Under USP Monograph <1211>, bioburden sample testing must occur within 24 hours of holding at 2-8°C [Doc: USP-Monograph-Sterile-Injectables-2026.pdf, Section 4.2, Page 18]."*
3. **Citation Verification:**
   - Quality officer clicks the citation badge to inspect the original text chunk in the drawer, verifying zero AI hallucination.

---

## Workflow 5: User Provisioning, Credential Setup & GxP Matrix Inspection

1. Administrator logs into platform and navigates to **Platform Users & Roles** (`admin-users-roles`).
2. Clicks **"+ Create New User"**.
3. Enters user parameters:
   - Full Name: `Dr. Eleanor Vance`
   - Username: `evance`
   - Default Password: `temporary_gxp_pass`
   - GxP Core Role: `QA Manager / Authorized Approver`
   - Department: `Quality Assurance`
   - Email: `eleanor.vance@pharma.ai`
   - Status: `ACTIVE`
4. Form submits to `POST /api/v1/auth/users`.
5. API checks caller permissions, hashes default credentials, assigns user ID `usr_19`, and updates active user directory.
6. User table automatically refreshes, displaying Eleanor Vance with `QA Manager` badge.
7. Administrator switches to **GxP Access Matrix** subtab to review Eleanor's cross-module authority (Approve permissions on Deviations, Investigations, CAPAs, and Change Controls).
8. Administrator clicks **"Test Role"** next to Eleanor's account to instantly simulate the application experience under the newly provisioned persona.

