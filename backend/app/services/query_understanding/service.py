"""
Enterprise Query Understanding & Evidence Validation Service Orchestrator.

Combines:
- QueryUnderstandingEngine (dynamic intent, entity resolution, constraints)
- AttributeRegistry (standard & dynamically discovered attributes)
- RetrievalPlanner (PostgreSQL FTS, vector queries, code matching, metadata filters)
- DocumentEvidenceExtractor (structure-aware table & key-value parsing)
- EvidenceValidator (8-step validation, pharmaceutical safeguards, conflict resolution)

Preserves 100% backward compatibility for existing callers while exposing modern typed interfaces.
"""
import asyncio
from typing import Dict, Any, List, Optional, Tuple
from backend.app.services.query_understanding.schemas import (
    ParsedQuery, RetrievalPlan, ExtractedFact, ValidationResult, EvidenceValidationStatus
)
from backend.app.services.query_understanding.parser import query_engine
from backend.app.services.query_understanding.retrieval_planner import retrieval_planner
from backend.app.services.query_understanding.extractor import evidence_extractor
from backend.app.services.query_understanding.validator import evidence_validator
from backend.app.services.query_understanding.registry import attribute_registry


class QueryUnderstandingService:
    """
    Unified Orchestrator for Query Understanding, Retrieval Planning, and Evidence Validation.
    """

    def __init__(self):
        self.engine = query_engine
        self.planner = retrieval_planner
        self.extractor = evidence_extractor
        self.validator = evidence_validator
        self.registry = attribute_registry

    def understand_query(self, query: str) -> Dict[str, Any]:
        """
        Synchronous backward-compatible signature for understand_query.
        Returns dictionary matching expected legacy schema with enriched modern attributes.
        """
        # Run deterministic parser synchronously to avoid async event loop collisions in legacy callers
        parsed: ParsedQuery = self.engine._parse_deterministic(query)
        return parsed.to_dict()

    async def parse_query(self, query: str, context: Optional[Dict[str, Any]] = None) -> ParsedQuery:
        """
        Asynchronous modern signature returning typed ParsedQuery.
        Utilizes LLM structured parsing when available.
        """
        return await self.engine.parse_query(query, context)

    def plan_retrieval(self, parsed: ParsedQuery, attempt: int = 1) -> RetrievalPlan:
        """
        Constructs hybrid retrieval plan (FTS terms, vector query, exact codes, metadata filters).
        """
        return self.planner.plan_retrieval(parsed, execution_attempt=attempt)

    def extract_evidence(self, passage: str, page: Optional[int] = None, section: Optional[str] = None) -> List[ExtractedFact]:
        """
        Extracts structured facts from a document passage.
        """
        return self.extractor.extract_all_facts(passage, page, section)

    def validate_evidence(
        self,
        requested_attribute: str,
        evidence_text: str,
        query: Optional[str] = None,
        target_lot: Optional[str] = None,
        target_person: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Backward-compatible signature: returns (is_valid, reason, extracted_details).
        """
        res = self.validator.validate_passage(
            requested_attribute=requested_attribute,
            evidence_text=evidence_text,
            original_query=query,
            target_lot=target_lot,
            target_person=target_person,
            metadata=metadata
        )
        return res.to_tuple()

    def validate_evidence_detailed(
        self,
        requested_attribute: str,
        evidence_text: str,
        query: Optional[str] = None,
        target_lot: Optional[str] = None,
        target_person: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None
    ) -> ValidationResult:
        """
        Modern typed validation signature returning full ValidationResult.
        """
        return self.validator.validate_passage(
            requested_attribute=requested_attribute,
            evidence_text=evidence_text,
            original_query=query,
            target_lot=target_lot,
            target_person=target_person,
            metadata=metadata
        )

    def resolve_conflicts(self, results: List[ValidationResult]) -> List[ValidationResult]:
        """
        Resolves conflicting evidence from multiple retrieved passages.
        """
        return self.validator.resolve_conflicting_evidence(results)


query_understanding = QueryUnderstandingService()
