"""
Typed Schemas for Query Understanding, Retrieval Planning, Evidence Extraction, and Validation.
"""
from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, Any, List, Optional


class QueryIntent(str, Enum):
    RETRIEVAL = "RETRIEVAL"
    CALCULATION = "CALCULATION"
    COMPARISON = "COMPARISON"
    COUNT = "COUNT"
    LIST = "LIST"
    IDENTITY_PROFILE = "IDENTITY_PROFILE"
    CONTACT_INFO = "CONTACT_INFO"
    FACTUAL = "FACTUAL"
    CLARIFICATION = "CLARIFICATION"
    OUT_OF_SCOPE = "OUT_OF_SCOPE"


class EvidenceType(str, Enum):
    NUMERICAL_VALUE = "NUMERICAL_VALUE"
    SPECIFICATION_LIMIT = "SPECIFICATION_LIMIT"
    RANGE = "RANGE"
    DATE = "DATE"
    PERSON_OR_ROLE = "PERSON_OR_ROLE"
    IDENTIFIER = "IDENTIFIER"
    TEXTUAL_STATEMENT = "TEXTUAL_STATEMENT"
    BOOLEAN_COMPLIANCE = "BOOLEAN_COMPLIANCE"
    MULTI_TEST_SUMMARY = "MULTI_TEST_SUMMARY"
    LIST_OF_RECORDS = "LIST_OF_RECORDS"
    ENTITY_PROFILE = "ENTITY_PROFILE"


class EvidenceValidationStatus(str, Enum):
    VERIFIED_WITH_VALUE = "VERIFIED_WITH_VALUE"
    VERIFIED_WITHOUT_VALUE = "VERIFIED_WITHOUT_VALUE"
    IRRELEVANT = "IRRELEVANT"
    CONFLICTING = "CONFLICTING"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"
    OUT_OF_SCOPE = "OUT_OF_SCOPE"


@dataclass
class TargetEntity:
    entity_type: str  # material, product, supplier, batch, equipment, etc.
    name: str
    identifier: Optional[str] = None
    raw_mention: Optional[str] = None


@dataclass
class QueryConstraints:
    document_types: List[str] = field(default_factory=list)
    min_version: Optional[str] = None
    approval_status: Optional[str] = "APPROVED"
    date_range: Optional[Dict[str, str]] = None
    section_filter: Optional[str] = None


@dataclass
class ParsedQuery:
    original_query: str
    intent: QueryIntent
    requested_attribute: str
    expected_evidence_type: EvidenceType
    entities: List[TargetEntity] = field(default_factory=list)
    constraints: QueryConstraints = field(default_factory=QueryConstraints)
    target_lot: Optional[str] = None
    target_supplier: Optional[str] = None
    target_product: Optional[str] = None
    target_person: Optional[str] = None
    is_full_document_requested: bool = False
    needs_clarification: bool = False
    clarification_prompt: Optional[str] = None
    resolved_context: Optional[str] = None
    question_focus: Optional[str] = None
    confidence: float = 1.0
    search_targets: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "query": self.original_query,
            "intent": self.intent.value,
            "requested_attribute": self.requested_attribute,
            "expected_evidence_type": self.expected_evidence_type.value,
            "lot_id": self.target_lot,
            "entity_supplier": self.target_supplier,
            "entity_product": self.target_product,
            "entity_person": self.target_person,
            "is_full_document_requested": self.is_full_document_requested,
            "entities": [
                {"type": e.entity_type, "name": e.name, "id": e.identifier}
                for e in self.entities
            ],
            "needs_clarification": self.needs_clarification,
            "clarification_prompt": self.clarification_prompt,
            "confidence": self.confidence,
            "search_targets": self.search_targets,
        }


@dataclass
class RetrievalPlan:
    original_query: str
    fts_query: str
    semantic_query: str
    code_tokens: List[str] = field(default_factory=list)
    metadata_filters: Dict[str, Any] = field(default_factory=dict)
    target_document_types: List[str] = field(default_factory=list)
    exact_match_required: bool = False
    boost_terms: List[str] = field(default_factory=list)


@dataclass
class ExtractedFact:
    attribute_name: str
    raw_value: str
    normalized_value: Optional[str] = None
    unit: Optional[str] = None
    operator: Optional[str] = None  # NMT, NLT, <=, >=, <, >, =, ±, between
    is_oos: Optional[bool] = None
    specification_limit: Optional[str] = None
    source_text: str = ""
    section: Optional[str] = None
    page: Optional[int] = None
    confidence: float = 1.0


@dataclass
class ValidationResult:
    status: EvidenceValidationStatus
    is_valid: bool
    requested_attribute: str
    extracted_value: Optional[str] = None
    unit: Optional[str] = None
    operator: Optional[str] = None
    source_document: Optional[str] = None
    page_number: Optional[int] = None
    section_title: Optional[str] = None
    source_excerpt: Optional[str] = None
    rejection_reason: Optional[str] = None
    ambiguity_details: Optional[str] = None
    confidence: float = 0.0
    extracted_details: Dict[str, Any] = field(default_factory=dict)

    def to_tuple(self) -> tuple[bool, str, Optional[Dict[str, Any]]]:
        """Backward compatible tuple (is_valid, reason, extracted_dict)."""
        return (
            self.is_valid,
            self.rejection_reason or "Evidence validated successfully.",
            self.extracted_details if self.is_valid and self.extracted_details else None,
        )
