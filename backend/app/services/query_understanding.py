"""
Query Understanding & Evidence Validation Engine for PharmaAI.

This module re-exports the modular architecture from `backend.app.services.query_understanding.*`
preserving full backward compatibility for any existing imports in the application.
"""
from backend.app.services.query_understanding.schemas import (
    ParsedQuery,
    RetrievalPlan,
    ExtractedFact,
    ValidationResult,
    QueryIntent,
    EvidenceType,
    EvidenceValidationStatus,
    TargetEntity,
    QueryConstraints,
)
from backend.app.services.query_understanding.registry import attribute_registry, AttributeRegistry, AttributeDefinition
from backend.app.services.query_understanding.parser import query_engine, QueryUnderstandingEngine
from backend.app.services.query_understanding.retrieval_planner import retrieval_planner, RetrievalPlanner
from backend.app.services.query_understanding.extractor import evidence_extractor, DocumentEvidenceExtractor
from backend.app.services.query_understanding.validator import evidence_validator, EvidenceValidator
from backend.app.services.query_understanding.normalizer import normalize_pharma_text, extract_numerical_tokens
from backend.app.services.query_understanding.service import query_understanding, QueryUnderstandingService

__all__ = [
    "QueryUnderstandingService",
    "query_understanding",
    "ParsedQuery",
    "RetrievalPlan",
    "ExtractedFact",
    "ValidationResult",
    "QueryIntent",
    "EvidenceType",
    "EvidenceValidationStatus",
    "TargetEntity",
    "QueryConstraints",
    "attribute_registry",
    "AttributeRegistry",
    "AttributeDefinition",
    "query_engine",
    "QueryUnderstandingEngine",
    "retrieval_planner",
    "RetrievalPlanner",
    "evidence_extractor",
    "DocumentEvidenceExtractor",
    "evidence_validator",
    "EvidenceValidator",
    "normalize_pharma_text",
    "extract_numerical_tokens",
]
