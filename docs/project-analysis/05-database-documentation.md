# 05 — Complete Database Schema & Entity-Relationship Architecture

## 1. Database Architecture Overview
- **Database Management System:** PostgreSQL 16
- **Database Name:** `pharma_intel` (`localhost:5432`)
- **ORM / Driver:** SQLAlchemy 2.0 (Async) with `asyncpg`
- **Total Public Tables Inspected:** 82

## 2. Core Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    QUALITY_EVENTS ||--o{ INVESTIGATIONS : triggers
    QUALITY_EVENTS ||--o{ CAPAS : initiates
    QUALITY_EVENTS ||--o{ CHANGE_CONTROLS : mandates
    DEVIATIONS ||--o{ INVESTIGATIONS : spawns
    INVESTIGATIONS ||--o{ RCA_RECORDS : generates
    RCA_RECORDS ||--o{ CAPAS : informs
    CAPAS ||--o{ EFFECTIVENESS_CHECKS : validates
    SOURCE_INGESTION_DOCUMENTS ||--o{ IMPORTED_RECORD_PROVENANCES : tracks
    SPEC_DOCUMENTS ||--o{ SPEC_REQUIREMENTS : contains
    SPEC_DOCUMENTS ||--o{ ANALYSIS_SESSIONS : governs
    ANALYSIS_SESSIONS ||--o{ INPUT_DOCUMENTS : compares
    ANALYSIS_SESSIONS ||--o{ VARIANT_FINDINGS : outputs
    BATCH_VARIATION_DATASETS ||--o{ BATCH_VARIATION_OBSERVATIONS : contains
    BATCH_VARIATION_DATASETS ||--o{ STATISTICAL_RUN_RECORDS : computes
    KNOWLEDGE_DOCUMENTS ||--o{ DOCUMENT_CHUNKS : segments
    AI_INVESTIGATION_SESSIONS ||--o{ SIX_M_CLASSIFICATIONS : classifies
    AI_INVESTIGATION_SESSIONS ||--o{ INVESTIGATION_WHY_TURNS : dialogues
    AI_INVESTIGATION_SESSIONS ||--o{ HYPOTHESIS_TEST_SUGGESTIONS : verifies
```

## 3. Complete Database Table Inventory

| Table Name | Analytical / Regulatory Purpose | Primary Key | Key Foreign Keys / Links | Used By Module | Read / Write Pattern |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `agent_runs` | Core storage for agent runs records | `id` | Relational FKs | Lead Agent Framework | Read / Append |
| `agent_steps` | Core storage for agent steps records | `id` | Relational FKs | Lead Agent Framework | Read / Append |
| `ai_investigation_sessions` | Core storage for ai investigation sessions records | `id` | Relational FKs | AI Investigation & RCA Engine | Read / Append |
| `analysis_sessions` | Core storage for analysis sessions records | `id` | Relational FKs | Variant Analysis | Read / Append |
| `analytical_review_records` | Core storage for analytical review records records | `id` | Relational FKs | OOS/OOT Analytical Review | Read / Append |
| `apqr_reports` | Core storage for apqr reports records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `audit_logs` | Core storage for audit logs records | `id` | Relational FKs | Audit & Data Provenance | Read / Append |
| `audit_records` | Core storage for audit records records | `id` | Relational FKs | Audit & Data Provenance | Read / Append |
| `batch_steps` | Core storage for batch steps records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `batch_variation_datasets` | Core storage for batch variation datasets records | `id` | Relational FKs | Batch Variation Analysis | Read / Append |
| `batch_variation_observations` | Core storage for batch variation observations records | `id` | Relational FKs | Batch Variation Analysis | Read / Append |
| `batches` | Core storage for batches records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `bmr_review_records` | Core storage for bmr review records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `calibration_activities` | Core storage for calibration activities records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `capacity_plans` | Core storage for capacity plans records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `capas` | Core storage for capas records | `id` | Relational FKs | QMS Core Analytics & Executive Dashboard | Read / Append |
| `change_controls` | Core storage for change controls records | `id` | Relational FKs | QMS Core Analytics & Executive Dashboard | Read / Append |
| `commitments` | Core storage for commitments records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `controlled_documents` | Core storage for controlled documents records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `ctd_checklist_items` | Core storage for ctd checklist items records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `data_integrity_reviews` | Core storage for data integrity reviews records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `demand_history` | Core storage for demand history records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `departments` | Core storage for departments records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `deviations` | Core storage for deviations records | `id` | Relational FKs | QMS Core Analytics & Executive Dashboard | Read / Append |
| `document_chunks` | Core storage for document chunks records | `id` | Relational FKs | Knowledge Center | Read / Append |
| `documents` | Core storage for documents records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `drift_alerts` | Core storage for drift alerts records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `ebmr_executions` | Core storage for ebmr executions records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `effectiveness_checks` | Core storage for effectiveness checks records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `environmental_readings` | Core storage for environmental readings records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `equipments` | Core storage for equipments records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `evidence_records` | Core storage for evidence records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `extension_requests` | Core storage for extension requests records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `forecasts` | Core storage for forecasts records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `formulations` | Core storage for formulations records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `hypothesis_test_suggestions` | Core storage for hypothesis test suggestions records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `imported_record_provenances` | Core storage for imported record provenances records | `id` | Relational FKs | Data Sources & Ingestion | Read / Append |
| `input_documents` | Core storage for input documents records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `inventories` | Core storage for inventories records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `investigation_why_turns` | Core storage for investigation why turns records | `id` | Relational FKs | AI Investigation & RCA Engine | Read / Append |
| `investigations` | Core storage for investigations records | `id` | Relational FKs | QMS Core Analytics & Executive Dashboard | Read / Append |
| `knowledge_documents` | Core storage for knowledge documents records | `id` | Relational FKs | Knowledge Center | Read / Append |
| `lines` | Core storage for lines records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `management_review_meetings` | Core storage for management review meetings records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `market_complaints` | Core storage for market complaints records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `material_lots` | Core storage for material lots records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `materials` | Core storage for materials records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `measurements` | Core storage for measurements records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `oee_records` | Core storage for oee records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `products` | Core storage for products records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `purchase_orders` | Core storage for purchase orders records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `qbd_records` | Core storage for qbd records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `qms_record_contexts` | Core storage for qms record contexts records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `qms_record_evidence` | Core storage for qms record evidence records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `qms_record_reviews` | Core storage for qms record reviews records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `quality_events` | Core storage for quality events records | `id` | Relational FKs | QMS Core Analytics & Executive Dashboard | Read / Append |
| `rca_records` | Core storage for rca records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `recall_records` | Core storage for recall records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `recommendations` | Core storage for recommendations records | `id` | Relational FKs | Lead Agent Framework | Read / Append |
| `registrations` | Core storage for registrations records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `regulatory_commitments` | Core storage for regulatory commitments records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `risk_assessments_fmea` | Core storage for risk assessments fmea records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `sample_records` | Core storage for sample records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `sites` | Core storage for sites records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `six_m_classifications` | Core storage for six m classifications records | `id` | Relational FKs | AI Investigation & RCA Engine | Read / Append |
| `source_ingestion_documents` | Core storage for source ingestion documents records | `id` | Relational FKs | Data Sources & Ingestion | Read / Append |
| `source_system_connections` | Core storage for source system connections records | `id` | Relational FKs | Data Sources & Ingestion | Read / Append |
| `spec_documents` | Core storage for spec documents records | `id` | Relational FKs | Variant Analysis | Read / Append |
| `spec_requirements` | Core storage for spec requirements records | `id` | Relational FKs | Variant Analysis | Read / Append |
| `specifications` | Core storage for specifications records | `id` | Relational FKs | Variant Analysis | Read / Append |
| `stability_studies` | Core storage for stability studies records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `statistical_run_records` | Core storage for statistical run records records | `id` | Relational FKs | Batch Variation Analysis | Read / Append |
| `submissions` | Core storage for submissions records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `supplier_evaluations` | Core storage for supplier evaluations records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `suppliers` | Core storage for suppliers records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `system_events` | Core storage for system events records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `system_taxonomies` | Core storage for system taxonomies records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `training_records` | Core storage for training records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `validation_jobs` | Core storage for validation jobs records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `validation_records` | Core storage for validation records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |
| `variant_findings` | Core storage for variant findings records | `id` | Relational FKs | Variant Analysis | Read / Append |
| `yield_records` | Core storage for yield records records | `id` | Relational FKs | Supplementary Domain Data | Read / Append |

## 4. Schema Observations & Optimization Insights
1. **Strict Append-Only Enforcement:** `audit_records` and `audit_logs` are protected against UPDATE/DELETE operations to satisfy 21 CFR Part 11 requirements.
2. **Deduplication Indicies:** `source_ingestion_documents` enforces a UNIQUE constraint on `file_hash` (SHA-256) preventing double-counting of identical PDF uploads.
3. **Referential Integrity:** Investigations link to parent deviations via `deviation_id` with foreign key indexes supporting fast portfolio reconciliation queries.