"""
Dynamic Search Target Generation & Retrieval Planner.

Generates multi-modal retrieval plans for:
1. PostgreSQL Full-Text Search (stemmed and clean keywords).
2. Dense Vector Similarity Search (preserving original query semantic fidelity).
3. Exact Code & Identifier Matching (batch numbers, lots, SOP codes).
4. Metadata Filtering (approval status, document type, version).
5. Bounded Adaptive Retry Planning.
"""
import re
from typing import List, Dict, Any, Optional
from backend.app.services.query_understanding.schemas import ParsedQuery, RetrievalPlan
from backend.app.services.query_understanding.registry import attribute_registry

STOP_WORDS = {
    "what", "which", "where", "when", "who", "whom", "whose", "why", "how",
    "the", "and", "or", "for", "with", "from", "into", "during", "including",
    "until", "against", "among", "throughout", "despite", "towards", "upon",
    "concerning", "to", "in", "on", "by", "about", "like", "through",
    "over", "before", "between", "after", "since", "without", "under", "within",
    "along", "following", "across", "behind", "beyond", "plus", "except", "but",
    "up", "out", "around", "down", "off", "above", "near", "are", "is", "was", "were",
    "been", "being", "have", "has", "had", "does", "do", "did", "will", "would", "shall",
    "should", "can", "could", "may", "might", "must", "they", "them", "their", "theirs",
    "this", "that", "these", "those", "each", "every", "all", "both", "some", "any",
    "tell", "give", "show", "list", "explain", "detail", "please",
    "not", "no", "nor", "never", "neither", "of", "an", "a", "am", "i", "me", "my"
}


class RetrievalPlanner:
    """
    Constructs multi-faceted search plans that maximize precision without hardcoded synonym files.
    """

    def plan_retrieval(self, parsed: ParsedQuery, execution_attempt: int = 1) -> RetrievalPlan:
        """
        Creates an execution plan for hybrid search engines.
        If execution_attempt > 1, applies relaxation strategies for bounded retry.
        """
        raw_query = parsed.original_query.strip()
        attr_def = attribute_registry.get(parsed.requested_attribute)

        # 1. Exact Identifier Extraction
        code_tokens = re.findall(r'\b[A-Za-z0-9]+-[A-Za-z0-9\-]+\b', raw_query)
        if parsed.target_lot and parsed.target_lot not in code_tokens:
            code_tokens.append(parsed.target_lot)

        # 2. Build FTS Search String
        raw_terms = re.findall(r'\b[A-Za-z0-9_\-]{2,}\b', raw_query)
        clean_terms = [w for w in raw_terms if w.lower() not in STOP_WORDS]

        # Add search cues from discovered attribute if clean terms are sparse
        expansion_cues = []
        if attr_def:
            for cue in attr_def.search_cues:
                cue_words = [w for w in re.findall(r'\b[A-Za-z0-9_\-]{2,}\b', cue) if w.lower() not in STOP_WORDS]
                expansion_cues.extend(cue_words)

        # In first attempt, prioritize original user terms. In retry, merge cues.
        combined_fts = []
        for t in clean_terms:
            if t not in combined_fts:
                combined_fts.append(t)

        if execution_attempt > 1:
            for c in expansion_cues:
                if c not in combined_fts and len(combined_fts) < 8:
                    combined_fts.append(c)

        fts_str = " ".join(combined_fts[:8]) if combined_fts else raw_query

        # 3. Vector Query (preserves original intent strictly)
        semantic_query = raw_query

        # 4. Metadata Filters
        metadata_filters: Dict[str, Any] = {}
        if parsed.constraints.approval_status and execution_attempt == 1:
            metadata_filters["approval_status"] = parsed.constraints.approval_status

        if parsed.target_lot:
            metadata_filters["batch_number"] = parsed.target_lot

        # 5. Document Type Guidance
        target_doc_types = list(parsed.constraints.document_types)
        if not target_doc_types:
            if parsed.requested_attribute in ["OOS_TESTS", "ACCEPTANCE_LIMIT", "ANALYST", "APPROVER"]:
                target_doc_types = ["Certificate of Analysis (CoA)", "Product Specification"]
            elif parsed.requested_attribute in ["QUANTITY", "MANUFACTURING_DATE"]:
                target_doc_types = ["Certificate of Analysis (CoA)", "Batch Manufacturing Record (BMR)"]

        return RetrievalPlan(
            original_query=raw_query,
            fts_query=fts_str,
            semantic_query=semantic_query,
            code_tokens=code_tokens,
            metadata_filters=metadata_filters,
            target_document_types=target_doc_types,
            exact_match_required=bool(code_tokens),
            boost_terms=expansion_cues[:4]
        )

    def create_fallback_plan(self, original_plan: RetrievalPlan) -> RetrievalPlan:
        """
        Creates a relaxed fallback retrieval plan when initial search yields insufficient evidence.
        Drops strict metadata filters and widens keyword stems.
        """
        return RetrievalPlan(
            original_query=original_plan.original_query,
            fts_query=original_plan.fts_query,
            semantic_query=original_plan.semantic_query,
            code_tokens=original_plan.code_tokens,
            metadata_filters={},  # Relax approval status and batch filters
            target_document_types=[],  # Search across all document types
            exact_match_required=False,
            boost_terms=original_plan.boost_terms
        )


retrieval_planner = RetrievalPlanner()
