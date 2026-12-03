# 06 — AI and Document Processing Architecture

## 1. AI Infrastructure & Local LLM Topology

The platform integrates a private, on-premise AI inference engine powered by **Ollama Local** (`http://127.0.0.1:11434/api`) to guarantee data confidentiality and GxP compliance (no pharmaceutical batch records or proprietary formulations leave the regulated infrastructure).

### 1.1 Model Routing Table

As defined in `backend/app/core/config.py`:

| Workload Category | Primary Model | Fallback 1 | Fallback 2 | Context Window | Use Case |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **Bulk Extraction** | `nemotron-3-nano:30b` | `gpt-oss:20b` | `gemma4:31b` | 8,192 tokens | Structured entity extraction from raw OCR/PDF text |
| **Agent Reasoning** | `gpt-oss:120b` | `nemotron-3-ultra` | `nemotron-3-super` | 32,768 tokens | Multi-step causality analysis, dynamic 5-Why questioning |
| **Long Synthesis** | `nemotron-3-ultra` | `gpt-oss:120b` | `nemotron-3-super` | 64,000 tokens | Regulatory submission summarization, APQR generation |
| **Scanned Vision** | `gemma4:31b` | `gpt-oss:120b` | `nemotron-3-nano:30b` | 16,384 tokens | Multi-column table recognition from scanned batch records |

---

## 2. Document Processing & Ingestion Pipeline

```mermaid
flowchart TD
    A[Raw PDF / Word Document] --> B[Upload & MIME Validation]
    B --> C[SHA-256 Hash Computation]
    C --> D{Hash Exists in DB?}
    D -- Yes --> E[Raise Duplicate Warning / Block Re-insertion]
    D -- No --> F[PDF Text & Table Extraction (pdfplumber)]
    F --> G[Field Normalization (Dates, Departments, Units)]
    G --> H[Record Type Classifier (Deviation / OOS / Batch)]
    H --> I[Store in source_ingestion_documents]
    I --> J[Store in imported_record_provenances]
```

### 2.1 Extraction & Duplicate Prevention
- **SHA-256 Checksum:** Every ingested document is hashed prior to processing. If an identical hash is found in `source_ingestion_documents.file_hash`, the duplicate document warning is returned to preserve ledger purity.
- **Normalization Engine (`pdf_ingestion_service.py`):**
  - Canonicalizes non-standard department abbreviations (e.g., `MFG`, `PROD`, `SOL-MFG` $\rightarrow$ `Production / Manufacturing`).
  - Standardizes measurement units (e.g., `deg C`, `Celsius` $\rightarrow$ `°C`; `psig`, `psi` $\rightarrow$ `bar`).

---

## 3. Knowledge Retrieval & AI Assistant Architecture

The **Knowledge Center** implements a two-stage hybrid search pipeline:

1. **Document Ingestion & Chunking (`document_chunker.py`):**
   - Documents are split into semantic segments of 512 tokens with a 64-token sliding window overlap.
   - Text chunks and metadata (document title, section, page number) are persisted in `document_chunks`.
2. **Dense Vector Embeddings (`embedding_service.py`):**
   - Vector representations are generated using dense embeddings.
3. **Hybrid Search (`hybrid_search.py`):**
   - Combines BM25 keyword matching with dense cosine similarity scoring to prevent missing technical terms or monograph codes.
4. **Re-Ranking (`reranker_service.py`):**
   - Top 20 retrieved candidates are re-scored using a cross-encoder model to select the top 5 most relevant passages.
5. **Contextual Generation with Source Citations (`answer_service.py`):**
   - The LLM receives the prompt with strict instructions:
     > *"Answer solely based on the verified regulatory excerpts provided below. For every statement, cite the document name, section number, and page in square brackets. Do not extrapolate."*
   - Returns markdown answer with clickable footnote citations linking to original source documents.

---

## 4. Variant Comparison Engine (`variant_comparator.py`)

The **Variant Analysis** engine executes deterministic specification comparison across 7 strict states:

| Classification | Definition | Evaluation Rule |
| :--- | :--- | :--- |
| **Match** | Parameter value meets specification. | Numerical value within `[min_limit, max_limit]` or exact string match. |
| **Variation** | Parameter value departs from specification. | Value $< min\_limit$ or $> max\_limit$. |
| **Missing** | Required parameter not found in test report. | Parameter key exists in specification but is absent from report. |
| **Additional** | Report contains an un-specified test parameter. | Parameter key exists in report but is absent from specification. |
| **Conflicting** | Report provides contradictory values. | Multiple distinct values reported for the same test without resolution. |
| **Partial** | Value is incomplete. | Numerical quantity present but engineering unit is missing or invalid. |
| **Inconclusive** | Ambiguous textual phrasing. | Qualitative description does not allow deterministic classification. |

---

## 5. AI Investigation & RCA Engine (`ai_investigation_service.py`)

- **Ishikawa 6M Cause-and-Effect:** Automatically extracts and maps failure pathways across Machine, Man, Method, Material, Measurement, and Milieu. The lead investigator reviews and explicitly flags each item as Included or Excluded.
- **Dynamic 5-Why Adaptive Dialogue:**
  - Unlike rigid script-based systems, each inquiry dynamically conditions on the investigator's prior answer.
  - Context is preserved across 5 dialogue turns, progressively drilling down from physical observation to root equipment setup or organizational failure.
- **Hypothesis Validation Protocols:** Recommends physical or analytical test protocols (e.g. micrometer clearance verification, torque calibration) to verify candidate causes before closure.
- **Segregation of Duties Enforcement:** The session author cannot act as the QA sign-off approver, enforcing 21 CFR Part 11 compliance.

