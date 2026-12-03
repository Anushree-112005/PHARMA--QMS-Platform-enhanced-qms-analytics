# 02 — Navigation and Tab Hierarchy

## 1. Application Navigation Hierarchy

The application features a responsive, collapsible enterprise sidebar (`AppShell.tsx`) organized into 5 functional operational domains comprising 17 active navigation items, complete with subtabs, modals, and drill-down views.

```
PharmaAI Application
  ├── 1. QMS Analytics (Overview & Core Analytical Dashboards)
  │     ├── 1.1 Executive Dashboard (`qms-dashboard`)
  │     │     ├── KPI Overview Cards (Total, Open, Closed, Overdue, Deduplicated)
  │     │     ├── Pillar Analytical Cards (Deviations, Investigations, CAPA, CC)
  │     │     ├── Monthly Incident Velocity Chart (Recharts Composed)
  │     │     ├── Department Distribution Breakdown
  │     │     └── Record Drill-Down Modal (`RecordDetailModal.tsx`)
  │     ├── 1.2 Deviations (`analytics-deviations`)
  │     │     ├── Subtab: Deviation Register & Trending
  │     │     ├── Subtab: Stage-Wise Aging Chronology
  │     │     └── Subtab: Root Cause Distribution
  │     ├── 1.3 Investigations (`analytics-investigations`)
  │     │     ├── Subtab: Active Investigations Backlog
  │     │     ├── Subtab: Investigation Aging & SLA Performance
  │     │     └── Drilldown: Investigation Workbench Modal (`InvestigationWorkbenchModal.tsx`)
  │     ├── 1.4 CAPA (`analytics-capas`)
  │     │     ├── Subtab: CAPA Action Register
  │     │     ├── Subtab: Department Distribution & Overdue SLA
  │     │     └── Subtab: Effectiveness Review Tracking
  │     └── 1.5 Change Control (`analytics-changes`)
  │           ├── Subtab: Change Control Implementation Register
  │           ├── Subtab: Risk Assessment (FMEA) Category Breakdown
  │           └── Subtab: Regulatory Impact Evaluation
  │
  ├── 2. Data Sources (Ingestion & External QMS Adapters)
  │     ├── 2.1 Document Ingestion (`data-sources-pdf`)
  │     │     ├── Drag-and-drop PDF Uploader
  │     │     ├── OCR / Text Extraction Parser
  │     │     ├── SHA-256 Hash Duplicate Detection Banner
  │     │     └── Extracted Payload Inspection Card
  │     ├── 2.2 Imported Records (`data-sources-records`)
  │     │     ├── Subtab: Ingestion History Ledger
  │     │     ├── Subtab: Normalized Records Repository
  │     │     └── Drawer: Source Document Provenance Inspector
  │     └── 2.3 TrackWise Sync Adapter (`data-sources-trackwise`)
  │           ├── Connection Status & Health Monitor
  │           ├── Read-Only Sync Execution Trigger
  │           └── Ingested Record Field Normalization Schema
  │
  ├── 3. Advanced Analytics (Specialized Pharmaceutical Intelligence)
  │     ├── 3.1 Variant Analysis (`advanced-variant-analysis`)
  │     │     ├── Inner Tab 1: Finished Product Specification Library
  │     │     │     ├── Approved Product Specifications Table
  │     │     │     ├── Parameter & Numeric Range Inspector Drawer
  │     │     │     └── New Specification Upload Modal
  │     │     └── Inner Tab 2: Multi-Document Comparison Matrix
  │     │           ├── Active Specification Selector
  │     │           ├── Multi-Document File Ingestion Dropzone
  │     │           ├── 7-State Classification Matrix Table
  │     │           ├── Verbatim Evidence Citation Drawer
  │     │           └── Compliance Export Generator (CSV / JSON)
  │     ├── 3.2 Batch Variation Analysis (`advanced-batch-variation`)
  │     │     ├── Batch Cohort Selection Panel (Target vs Reference)
  │     │     ├── Recharts Composed Multi-Batch Run Chart
  │     │     ├── Welch's Two-Sample t-test Summary (p-value, t-stat)
  │     │     ├── Tukey Interquartile (IQR) Outlier Table
  │     │     └── Quick Action: "Launch AI RCA" with Pre-filled Parameters
  │     ├── 3.3 OOS/OOT Analytical Review (`advanced-oos-oot`)
  │     │     ├── Subtab: Analytical Triage Summary (OOS vs OOT vs OOL)
  │     │     ├── Analytical Review Records Table
  │     │     ├── Excursion Parameter Detail Drawer
  │     │     └── Quick Action: "Launch AI RCA" with Pre-filled Context
  │     └── 3.4 AI Investigation & RCA Engine (`advanced-ai-rca`)
  │           ├── Step 1: Source-Based Incident Understanding
  │           ├── Step 2: 6M Ishikawa Cause-and-Effect Matrix (Machine, Man, etc.)
  │           ├── Step 3: Dynamic 5-Why Adaptive Cognitive Dialogue
  │           ├── Step 4: Objective Hypothesis Testing Protocols
  │           └── Step 5: Human QA Review Gate (ALCOA+ Signoff & Segregation of Duties)
  │
  ├── 4. Knowledge (Regulatory & Pharmacopeial Intelligence)
  │     └── 4.1 Knowledge Center (`knowledge-center`)
  │           ├── Subtab 1: Document Vault (SOPs, Monographs, Policies)
  │           ├── Subtab 2: Document Chunk & Vector Segment Viewer
  │           ├── Subtab 3: AI Knowledge Assistant (Q&A with Verbatim Citations)
  │           └── Actions: Multi-Select Bulk PDF/Word Uploader, Chunk Inspector
  │
  └── 5. Administration (System Governance & Audit Compliance)
        ├── 5.1 Platform Users & Roles (`admin-users-roles`)
        │     ├── Inner Tab 1: User Accounts & Governance
        │     │     ├── Live Active User Accounts Table
        │     │     ├── Create New User Modal (Full Name, Role, Dept, Credentials)
        │     │     ├── Edit User Modal (Role / Department / Status)
        │     │     └── One-Click Persona "Test Role" Switcher
        │     └── Inner Tab 2: GxP Access Matrix
        │           ├── 10 Core GxP Roles
        │           ├── Module-by-Module Permission Matrix (Manage, Work, Submit, etc.)
        │           └── 21 CFR Part 11 Segregation of Duties Governance
        ├── 5.2 Audit & Data Provenance (`admin-audit-provenance`)
        │     ├── ALCOA+ Data Integrity Metrics Cards
        │     ├── Immutable Append-Only Audit Trail Ledger
        │     ├── User Activity Filter & Date Range Filter
        │     └── Audit Record Detail Inspector
        ├── 5.3 Source System Configuration (`admin-source-config`)
        │     ├── TrackWise Gateway URL & OAuth mTLS Configuration
        │     ├── Sync Schedule & Interval Slider
        │     └── PDF File Size & OCR Confidence Thresholds
        └── 5.4 Extraction & Field Mapping (`admin-field-mapping`)
              ├── Department Alias to Canonical Mapping Table
              ├── Engineering & Analytical Unit Normalization Rules
              └── Add / Remove Alias Interface
```

---

## 2. Universal Navigation Header & Global Filter Bar

Mounted across the top of the application shell:
- **Facility Scope Selector:** Shows active plant context (`Baddi Plant 1 (CDSCO Scope)`).
- **Universal Live Search (`Ctrl+K` / `Cmd+K`):** Debounced instant search across all Quality Events (`api.getQualityEvents`) and Knowledge Documents (`api.getKnowledgeDocuments`).
- **Global Filter Bar:**
  - `Year Selector`: (`All Years`, `2026`, `2025`, `2024`, `2023`).
  - `Quarter Selector`: (`All Quarters`, `Q1`, `Q2`, `Q3`, `Q4`).
  - `Month Selector`: (`All Months`, `Jan`, `Feb`, ..., `Dec`).
  - `Department Selector`: (`All Departments`, `Quality Assurance`, `Quality Control`, `Production`, `Engineering`, `Supply Chain`).
  - `Refresh Button`: Triggers proactive recalculation across active analytics endpoints.

---

## 3. Supplementary and Contextual Views

- **`RecordDetailModal.tsx`:** Modal drilldown viewing any individual deviation, investigation, CAPA, or change control record with full timeline, assigned personnel, and linked root incidents.
- **`InvestigationWorkbenchModal.tsx`:** Interactive modal enabling lead investigators to conduct RCA work directly from within the Investigations table.
- **Login Screen (`LoginView.tsx`):** Split-screen enterprise authentication interface supporting direct credentials or one-click demo persona quick-select.

