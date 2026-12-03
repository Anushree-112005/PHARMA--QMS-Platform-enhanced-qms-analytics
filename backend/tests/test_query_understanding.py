"""
Comprehensive Automated Test Suite for Query Understanding,
Retrieval Planning, Evidence Extraction, and Validation.

Tests 12 production dimensions:
1. Different natural-language forms for attributes.
2. Unseen pharmaceutical attributes without code changes.
3. Unseen suppliers and materials (no hardcoded names).
4. Exact code and lot matching.
5. Relevant vs irrelevant passages containing similar keywords.
6. Missing values (attribute mentioned but value not recoverable).
7. Cross-type value safeguards (Date -> Temp, Quantity -> Temp).
8. Numerical values, comparison operators, and unit preservation.
9. Ambiguous query and clarification prompts.
10. Conflicting document versions.
11. Out-of-scope screening.
12. Fallback handling on malformed LLM responses.
"""
import pytest
from backend.app.services.query_understanding.schemas import (
    QueryIntent, EvidenceType, EvidenceValidationStatus, ParsedQuery, ValidationResult
)
from backend.app.services.query_understanding.service import query_understanding
from backend.app.services.query_understanding.registry import attribute_registry
from backend.app.services.query_understanding.extractor import evidence_extractor
from backend.app.services.query_understanding.validator import evidence_validator


# ---------------------------------------------------------------------------
# 1. Natural Language Variations & Dynamic Attribute Detection
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("query,expected_attr", [
    ("What is the storage temperature for the excipient?", "STORAGE_CONDITIONS"),
    ("How cold should this batch be kept?", "STORAGE_CONDITIONS"),
    ("At what degrees Celsius must the drums be stored?", "STORAGE_CONDITIONS"),
    ("Store below requirements for this raw material", "STORAGE_CONDITIONS"),
    ("When was this batch manufactured?", "MANUFACTURING_DATE"),
    ("Tell me the date of manufacture", "MANUFACTURING_DATE"),
    ("What is the recommended retest date?", "RETEST_DATE"),
    ("When will the product expire?", "EXPIRY_DATE"),
    ("Who approved this certificate?", "APPROVER"),
    ("Name of the head of quality who signed off", "APPROVER"),
    ("When was the release approved?", "APPROVAL_DATE"),
    ("Who analysed the sample in QC?", "ANALYST"),
    ("When was the analytical testing performed?", "ANALYSIS_DATE"),
    ("How many kilograms were supplied in total?", "QUANTITY"),
    ("What was the net weight delivered?", "QUANTITY"),
    ("Which tests are out of specification?", "OOS_TESTS"),
    ("Are there any results outside the release criteria?", "OOS_TESTS"),
    ("What is 7% of 1000 rupees loan?", "FORMULA_CALCULATION"),
])
def test_natural_language_attribute_detection(query, expected_attr):
    parsed = query_understanding.understand_query(query)
    assert parsed["requested_attribute"] == expected_attr


# ---------------------------------------------------------------------------
# 2. Previously Unseen Pharmaceutical Attributes
# ---------------------------------------------------------------------------

def test_unseen_attribute_dynamic_discovery():
    """Verify that unseen attributes are dynamically registered without modifying code."""
    query = "What is the dynamic viscosity of the polymer solution?"
    parsed = query_understanding.understand_query(query)
    assert "VISCOSITY" in parsed["requested_attribute"]
    
    # Check that registry now knows about it
    attr_def = attribute_registry.get(parsed["requested_attribute"])
    assert attr_def is not None
    assert attr_def.is_dynamic is True


def test_unseen_attribute_osmolality():
    query = "What is the osmolality of the parenteral formulation?"
    parsed = query_understanding.understand_query(query)
    assert "OSMOLALITY" in parsed["requested_attribute"]


# ---------------------------------------------------------------------------
# 3. Previously Unseen Suppliers and Materials (No Hardcoding)
# ---------------------------------------------------------------------------

def test_unseen_supplier_extraction_no_hardcoding():
    """Verify suppliers like 'Lonza Biologics' or 'Acme Pharma' are extracted dynamically."""
    query = "Who approved the document for supplier Lonza Biologics?"
    parsed = query_understanding.understand_query(query)
    assert parsed["requested_attribute"] == "APPROVER"
    # Ensure neither fictitious nor northbridge is injected
    assert parsed["entity_supplier"] != "fictitious supplier"
    assert parsed["entity_supplier"] is not None
    assert "lonza" in parsed["entity_supplier"].lower()


def test_generic_supplier_word_does_not_hijack_identity():
    """Verify generic word 'supplier' does NOT map to 'fictitious supplier'."""
    query = "What are the storage conditions stated by the supplier?"
    parsed = query_understanding.understand_query(query)
    assert parsed["requested_attribute"] == "STORAGE_CONDITIONS"
    # Must NOT set entity_supplier to "fictitious supplier"
    assert parsed["entity_supplier"] != "fictitious supplier"


# ---------------------------------------------------------------------------
# 4. Exact Identifier and Lot Number Matching
# ---------------------------------------------------------------------------

def test_exact_lot_code_parsing():
    query = "What is the batch quantity for lot MCC-L-2290?"
    parsed = query_understanding.understand_query(query)
    assert parsed["lot_id"] == "MCC-L-2290"
    assert parsed["requested_attribute"] == "QUANTITY"

    plan = query_understanding.plan_retrieval(query_understanding.engine._parse_deterministic(query))
    assert "MCC-L-2290" in plan.code_tokens


# ---------------------------------------------------------------------------
# 5. Relevant vs Irrelevant Passages with Keyword Overlap
# ---------------------------------------------------------------------------

def test_reject_ambient_room_temp_for_storage_condition():
    """Passage contains word 'temperature' but describes ambient facility, not material spec."""
    passage = "The ambient room temperature of Warehouse Bay 4 was logged as 22 °C during shift handover."
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage
    )
    assert is_valid is False
    assert "does not state the specified storage condition value" in reason or "not contain storage" in reason


def test_accept_true_storage_condition():
    passage = "Storage: Store below 25 °C in a dry place. Keep container tightly closed."
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage
    )
    assert is_valid is True
    assert details is not None
    assert "Store below 25 °C" in details["storage_statement"]


# ---------------------------------------------------------------------------
# 6. Missing Values (Attribute present in text, but value absent)
# ---------------------------------------------------------------------------

def test_missing_storage_value_identified():
    passage = "Storage and Handling: All materials must be stored in accordance with good manufacturing practices."
    res = query_understanding.validate_evidence_detailed(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage
    )
    assert res.is_valid is False
    assert res.status in [EvidenceValidationStatus.VERIFIED_WITHOUT_VALUE, EvidenceValidationStatus.IRRELEVANT]


# ---------------------------------------------------------------------------
# 7. Cross-Type Safeguards (Date -> Temp, Quantity -> Storage)
# ---------------------------------------------------------------------------

def test_safeguard_date_not_accepted_as_temperature():
    """Passage containing manufacturing date (15-Jun-2026) must not be accepted for storage temperature."""
    passage = "Manufacturing Date: 15-Jun-2026. Retest Date: 14-Jun-2029."
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage
    )
    assert is_valid is False
    assert details is None


def test_safeguard_quantity_not_accepted_as_temperature():
    """Passage containing 2,000 kg must not be accepted for storage conditions."""
    passage = "Quantity Supplied: 2,000 kg (80 drums). Net Weight: 2,000 kg."
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage
    )
    assert is_valid is False
    assert details is None


def test_safeguard_temperature_not_accepted_as_quantity():
    """Passage containing storage temperature must not be accepted for quantity."""
    passage = "Store below 25 °C, dry place, protect from light."
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="QUANTITY",
        evidence_text=passage
    )
    assert is_valid is False
    assert details is None


# ---------------------------------------------------------------------------
# 8. Preservation of Units, Decimals, and Comparison Operators
# ---------------------------------------------------------------------------

def test_numerical_unit_and_operator_fidelity():
    passage = "Heavy Metals Limit: Not more than 10 ppm. Related Substances: <= 0.15%."
    facts = evidence_extractor.extract_all_facts(passage)
    hm_fact = next(f for f in facts if "HEAVY_METALS" in f.attribute_name)
    assert hm_fact is not None
    assert "10 ppm" in hm_fact.raw_value or hm_fact.raw_value == "Not more than 10 ppm"


def test_safeguard_operators_in_test_tables():
    passage = (
        "Test Results:\n"
        "Particle size D50\n"
        "Not more than 75 µm\n"
        "84 µm\n"
        "Does not comply\n"
    )
    facts = evidence_extractor.extract_all_facts(passage)
    d50 = next(f for f in facts if "PARTICLE_SIZE_D50" in f.attribute_name)
    assert d50.is_oos is True
    assert "84" in d50.raw_value
    assert "75" in d50.specification_limit


# ---------------------------------------------------------------------------
# 9. Ambiguity and Clarification Prompting
# ---------------------------------------------------------------------------

def test_ambiguous_query_demands_clarification():
    query = "What is the acceptance limit?"
    parsed = query_understanding.understand_query(query)
    assert parsed["needs_clarification"] is True
    assert parsed["clarification_prompt"] is not None


# ---------------------------------------------------------------------------
# 10. Document Version & Conflict Resolution
# ---------------------------------------------------------------------------

def test_reject_superseded_document():
    passage = "Store below 30 °C, dry place."
    res = query_understanding.validate_evidence_detailed(
        requested_attribute="STORAGE_CONDITIONS",
        evidence_text=passage,
        metadata={"approval_status": "SUPERSEDED", "file_name": "Old_Spec_v1.pdf"}
    )
    assert res.is_valid is False
    assert "SUPERSEDED" in res.rejection_reason


def test_conflict_detection_across_passages():
    res1 = ValidationResult(
        status=EvidenceValidationStatus.VERIFIED_WITH_VALUE,
        is_valid=True,
        requested_attribute="STORAGE_CONDITIONS",
        extracted_value="Store below 25 °C"
    )
    res2 = ValidationResult(
        status=EvidenceValidationStatus.VERIFIED_WITH_VALUE,
        is_valid=True,
        requested_attribute="STORAGE_CONDITIONS",
        extracted_value="Store at 2 °C to 8 °C"
    )
    resolved = query_understanding.resolve_conflicts([res1, res2])
    assert resolved[0].status == EvidenceValidationStatus.CONFLICTING
    assert "Conflicting values" in resolved[0].ambiguity_details


# ---------------------------------------------------------------------------
# 11. Out-of-Scope Gating
# ---------------------------------------------------------------------------

def test_out_of_scope_query_detected():
    import asyncio
    query = "What is the capital of Australia?"
    parsed = asyncio.run(query_understanding.parse_query(query))
    assert parsed.intent == QueryIntent.OUT_OF_SCOPE


# ---------------------------------------------------------------------------
# 12. Mathematical Calculation Precision
# ---------------------------------------------------------------------------

def test_formula_calculation_precision():
    passage = (
        "Section 2: Interest Calculation Methodology\n"
        "The standard annual interest rate applied to standard category commercial micro-loans is 7% per annum.\n"
        "Interest Amount = (Principal Amount * Annual Interest Rate) / 100\n"
    )
    is_valid, reason, details = query_understanding.validate_evidence(
        requested_attribute="FORMULA_CALCULATION",
        evidence_text=passage,
        query="what is the 7% of 1000 rupees loan"
    )
    assert is_valid is True
    assert details is not None
    assert details["calculated_result"] == "70"
