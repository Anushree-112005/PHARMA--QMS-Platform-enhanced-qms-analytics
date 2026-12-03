"""
Extensible Attribute Registry with Dynamic Field Discovery.

Eliminates hardcoded attribute dictionaries by providing:
1. Canonical attribute definitions with expected evidence types, compatible units,
   and strict cross-type safeguard rules.
2. Dynamic Attribute Discovery: unseen attributes in incoming questions or documents
   are dynamically registered with inferred types and constraints without code modification.
"""
from dataclasses import dataclass, field
from typing import Dict, Any, List, Optional, Set
from backend.app.services.query_understanding.schemas import EvidenceType


@dataclass
class AttributeDefinition:
    canonical_name: str
    display_name: str
    expected_evidence_type: EvidenceType
    compatible_units: List[str] = field(default_factory=list)
    incompatible_types: List[EvidenceType] = field(default_factory=list)
    search_cues: List[str] = field(default_factory=list)
    description: str = ""
    is_dynamic: bool = False


class AttributeRegistry:
    """
    Central repository for pharmaceutical and cross-domain document attributes.
    Supports 1,000+ heterogeneous documents and dynamic extension.
    """

    def __init__(self):
        self._registry: Dict[str, AttributeDefinition] = {}
        self._alias_map: Dict[str, str] = {}
        self._initialize_standard_attributes()

    def _initialize_standard_attributes(self):
        # 1. Storage Conditions
        self.register(
            AttributeDefinition(
                canonical_name="STORAGE_CONDITIONS",
                display_name="Storage Conditions",
                expected_evidence_type=EvidenceType.RANGE,
                compatible_units=["°c", "c", "°f", "deg c", "degree celsius"],
                incompatible_types=[EvidenceType.DATE, EvidenceType.PERSON_OR_ROLE],
                search_cues=["storage", "store below", "temperature", "controlled room temperature", "humidity", "dry place"],
                description="Storage temperature, ambient controls, container closure, and humidity limits.",
            ),
            aliases=["storage_temperature", "storage", "store_below", "temp_condition", "storage_temp"]
        )

        # 2. Quantity & Net Weight
        self.register(
            AttributeDefinition(
                canonical_name="QUANTITY",
                display_name="Quantity / Batch Size",
                expected_evidence_type=EvidenceType.NUMERICAL_VALUE,
                compatible_units=["kg", "g", "mg", "drums", "containers", "units", "packs", "l", "liters", "ml"],
                incompatible_types=[EvidenceType.DATE, EvidenceType.SPECIFICATION_LIMIT],
                search_cues=["quantity supplied", "net quantity", "batch size", "weight", "gross weight", "drums"],
                description="Quantity delivered, batch size, or net material weight.",
            ),
            aliases=["quantity_supplied", "batch_size", "net_weight", "drum_count", "amount"]
        )

        # 3. Manufacturing Date
        self.register(
            AttributeDefinition(
                canonical_name="MANUFACTURING_DATE",
                display_name="Manufacturing Date",
                expected_evidence_type=EvidenceType.DATE,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.RANGE],
                search_cues=["manufacturing date", "mfg date", "date of manufacture", "manufactured on"],
                description="Calendar date on which material or batch was manufactured.",
            ),
            aliases=["mfg_date", "date_of_manufacture", "manufacturing"]
        )

        # 4. Retest Date
        self.register(
            AttributeDefinition(
                canonical_name="RETEST_DATE",
                display_name="Retest Date",
                expected_evidence_type=EvidenceType.DATE,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.RANGE],
                search_cues=["retest date", "re-test date", "recommended retest date"],
                description="Date on which material must undergo analytical retesting.",
            ),
            aliases=["re_test_date", "retest"]
        )

        # 5. Expiry Date
        self.register(
            AttributeDefinition(
                canonical_name="EXPIRY_DATE",
                display_name="Expiry Date",
                expected_evidence_type=EvidenceType.DATE,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.RANGE],
                search_cues=["expiry date", "expiration date", "exp date"],
                description="Expiration date beyond which product must not be used.",
            ),
            aliases=["expiration_date", "exp_date", "expiry"]
        )

        # 6. Quality Approver
        self.register(
            AttributeDefinition(
                canonical_name="APPROVER",
                display_name="Quality Approver / Head of Quality",
                expected_evidence_type=EvidenceType.PERSON_OR_ROLE,
                compatible_units=[],
                incompatible_types=[EvidenceType.DATE, EvidenceType.NUMERICAL_VALUE],
                search_cues=["approved by", "head of quality", "authorised by", "released by", "qc manager"],
                description="Identity or title of authorized release approver.",
            ),
            aliases=["approved_by", "head_of_quality", "release_authoriser", "authorized_by"]
        )

        # 7. Approval Date
        self.register(
            AttributeDefinition(
                canonical_name="APPROVAL_DATE",
                display_name="Approval Date",
                expected_evidence_type=EvidenceType.DATE,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.RANGE],
                search_cues=["approval date", "approved on", "date of approval", "date of release"],
                description="Date on which the document or batch disposition was approved.",
            ),
            aliases=["date_of_approval", "approved_date", "release_date"]
        )

        # 8. QC Analyst
        self.register(
            AttributeDefinition(
                canonical_name="ANALYST",
                display_name="QC Analyst / Tester",
                expected_evidence_type=EvidenceType.PERSON_OR_ROLE,
                compatible_units=[],
                incompatible_types=[EvidenceType.DATE, EvidenceType.NUMERICAL_VALUE],
                search_cues=["analysed by", "analyzed by", "qc analyst", "tested by", "performed by"],
                description="Name or title of laboratory analyst who conducted testing.",
            ),
            aliases=["analysed_by", "analyzed_by", "tester", "qc_analyst"]
        )

        # 9. Analysis Date
        self.register(
            AttributeDefinition(
                canonical_name="ANALYSIS_DATE",
                display_name="Analysis Date",
                expected_evidence_type=EvidenceType.DATE,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.RANGE],
                search_cues=["date of analysis", "analysis date", "analysed on", "tested on"],
                description="Date when analytical testing was completed.",
            ),
            aliases=["date_of_analysis", "analysed_date", "tested_date"]
        )

        # 10. OOS Tests / Specification Limit Discrepancy
        self.register(
            AttributeDefinition(
                canonical_name="OOS_TESTS",
                display_name="Out of Specification Tests",
                expected_evidence_type=EvidenceType.MULTI_TEST_SUMMARY,
                compatible_units=[],
                incompatible_types=[],
                search_cues=["specification", "result", "complies", "outside", "does not comply", "discrepancy"],
                description="Identification of test parameters violating acceptance criteria.",
            ),
            aliases=["out_of_spec", "discrepancy", "oos", "outside_specification"]
        )

        # 11. Acceptance Limit / Specification
        self.register(
            AttributeDefinition(
                canonical_name="ACCEPTANCE_LIMIT",
                display_name="Acceptance Limit",
                expected_evidence_type=EvidenceType.SPECIFICATION_LIMIT,
                compatible_units=["%", "ppm", "mg", "g", "µm", "nm", "cfu/g", "ph"],
                incompatible_types=[EvidenceType.DATE, EvidenceType.PERSON_OR_ROLE],
                search_cues=["acceptance criteria", "specification limit", "nmt", "nlt", "conforms"],
                description="Numerical or qualitative specification acceptance threshold.",
            ),
            aliases=["specification_limit", "acceptance_criteria", "spec_limit"]
        )

        # 12. Formula / Calculation
        self.register(
            AttributeDefinition(
                canonical_name="FORMULA_CALCULATION",
                display_name="Formula / Calculation",
                expected_evidence_type=EvidenceType.NUMERICAL_VALUE,
                compatible_units=["%", "inr", "rupees", "usd", "mg", "kg"],
                incompatible_types=[],
                search_cues=["formula", "calculation", "percentage", "rate", "principal", "interest"],
                description="Mathematical calculation derived from document formulas or rates.",
            ),
            aliases=["calculation", "formula", "interest_calculation"]
        )

        # 13. Location / Country
        self.register(
            AttributeDefinition(
                canonical_name="LOCATION_COUNTRY",
                display_name="Location / Country of Origin",
                expected_evidence_type=EvidenceType.TEXTUAL_STATEMENT,
                compatible_units=[],
                incompatible_types=[EvidenceType.NUMERICAL_VALUE, EvidenceType.DATE],
                search_cues=["country", "nationality", "location", "place of origin"],
                description="Country, city, or facility location reference.",
            ),
            aliases=["country", "nationality", "native_place"]
        )

        # 14. Phone Number / Call Number
        self.register(
            AttributeDefinition(
                canonical_name="PHONE_NUMBER",
                display_name="Phone / Contact Number",
                expected_evidence_type=EvidenceType.IDENTIFIER,
                compatible_units=[],
                incompatible_types=[EvidenceType.DATE, EvidenceType.RANGE],
                search_cues=["phone", "call no", "contact number", "mobile", "telephone", "phone no"],
                description="Telephone or mobile contact number.",
            ),
            aliases=["phone_number", "phone", "call_no", "phone_no", "contact_number", "mobile_number", "telephone", "cell", "call_number"]
        )

        # 15. Email Address
        self.register(
            AttributeDefinition(
                canonical_name="EMAIL_ADDRESS",
                display_name="Email Address",
                expected_evidence_type=EvidenceType.IDENTIFIER,
                compatible_units=[],
                incompatible_types=[EvidenceType.DATE, EvidenceType.NUMERICAL_VALUE],
                search_cues=["email", "email address", "contact email"],
                description="Email contact address.",
            ),
            aliases=["email", "email_id", "email_address", "mail"]
        )

    def register(self, definition: AttributeDefinition, aliases: Optional[List[str]] = None):
        self._registry[definition.canonical_name.upper()] = definition
        self._alias_map[definition.canonical_name.lower()] = definition.canonical_name.upper()
        if aliases:
            for alias in aliases:
                self._alias_map[alias.lower().replace(" ", "_")] = definition.canonical_name.upper()

    def get(self, attribute_name: str) -> Optional[AttributeDefinition]:
        if not attribute_name:
            return None
        norm_key = attribute_name.lower().strip().replace(" ", "_").replace("-", "_")
        canonical = self._alias_map.get(norm_key)
        if canonical and canonical in self._registry:
            return self._registry[canonical]
        if attribute_name.upper() in self._registry:
            return self._registry[attribute_name.upper()]
        return None

    def discover_or_register(
        self,
        attribute_name: str,
        inferred_type: Optional[EvidenceType] = None,
        context: Optional[str] = None
    ) -> AttributeDefinition:
        """
        Dynamically registers an unseen attribute discovered in a document or user query.
        Ensures the system scales to 1,000+ diverse pharmaceutical documents without code edits.
        """
        existing = self.get(attribute_name)
        if existing:
            return existing

        cleaned_name = attribute_name.strip().upper().replace(" ", "_")
        display = attribute_name.strip().replace("_", " ").title()

        # Deduce probable evidence type from name cues if not explicitly provided
        ev_type = inferred_type
        if not ev_type:
            name_lower = attribute_name.lower()
            if any(k in name_lower for k in ["date", "time", "timestamp"]):
                ev_type = EvidenceType.DATE
            elif any(k in name_lower for k in ["who", "person", "by", "author", "analyst", "operator"]):
                ev_type = EvidenceType.PERSON_OR_ROLE
            elif any(k in name_lower for k in ["limit", "spec", "acceptance", "criteria", "range"]):
                ev_type = EvidenceType.SPECIFICATION_LIMIT
            elif any(k in name_lower for k in ["temperature", "pressure", "humidity", "viscosity"]):
                ev_type = EvidenceType.RANGE
            elif any(k in name_lower for k in ["qty", "quantity", "count", "weight", "volume", "percentage", "%"]):
                ev_type = EvidenceType.NUMERICAL_VALUE
            else:
                ev_type = EvidenceType.TEXTUAL_STATEMENT

        new_def = AttributeDefinition(
            canonical_name=cleaned_name,
            display_name=display,
            expected_evidence_type=ev_type,
            compatible_units=[],
            search_cues=[cleaned_name.lower().replace("_", " ")],
            description=f"Dynamically discovered attribute: {display}",
            is_dynamic=True,
        )
        self.register(new_def)
        return new_def

    def list_all_canonical(self) -> List[str]:
        return list(self._registry.keys())


attribute_registry = AttributeRegistry()
