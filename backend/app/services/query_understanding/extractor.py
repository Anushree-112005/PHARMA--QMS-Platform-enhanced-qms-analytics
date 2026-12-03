"""
Document-Driven Evidence Extractor.

Extracts structured facts from diverse pharmaceutical documents:
- Key-Value pairs and Header metadata
- Tabular analytical test specifications and results
- Storage conditions and temperature controls
- Numerical values, units, and inequality operators (NMT, NLT, <=, >=, ±)
- Sign-offs, approvers, analysts, and calendar dates
"""
import re
from typing import List, Dict, Any, Optional
from backend.app.services.query_understanding.schemas import ExtractedFact, EvidenceType
from backend.app.services.query_understanding.normalizer import normalize_pharma_text, extract_numerical_tokens


class DocumentEvidenceExtractor:
    """
    Parses unstructured and semi-structured passages to extract verifiable facts.
    """

    def extract_all_facts(self, passage: str, page: Optional[int] = None, section: Optional[str] = None) -> List[ExtractedFact]:
        """
        Performs holistic multi-modal extraction of all facts present in a passage.
        """
        norm_text = normalize_pharma_text(passage)
        facts: List[ExtractedFact] = []

        # 1. Extract Key-Value Header Fields
        kv_facts = self._extract_key_values(norm_text, page, section)
        facts.extend(kv_facts)

        # 2. Extract Tabular Specification & Analytical Results
        table_facts = self._extract_test_table_rows(norm_text, page, section)
        facts.extend(table_facts)

        # 3. Extract Storage & Environmental Statements
        storage_facts = self._extract_storage_statements(norm_text, page, section)
        facts.extend(storage_facts)

        # 4. Extract Sign-Offs (Analyst / Approver)
        signoff_facts = self._extract_signoffs(norm_text, page, section)
        facts.extend(signoff_facts)

        # 5. Extract Contact Information (Phone / Email)
        contact_facts = self._extract_contact_info(norm_text, page, section)
        facts.extend(contact_facts)

        return facts

    def _extract_key_values(self, text: str, page: Optional[int], section: Optional[str]) -> List[ExtractedFact]:
        """
        Dynamically extracts arbitrary Key-Value pairs matching 'Label: Value' or 'Label\nValue'.
        """
        facts = []
        lines = [l.strip() for l in text.splitlines() if l.strip()]

        kv_pattern = re.compile(r"^([A-Za-z0-9\s\/\-_]{3,40})\s*[:\t]\s*([^\n\r]+)$")

        for idx, line in enumerate(lines):
            m = kv_pattern.match(line)
            if m:
                raw_k = m.group(1).strip()
                raw_v = m.group(2).strip().rstrip(",").rstrip(";")

                if len(raw_v) > 0 and not raw_k.lower().startswith("http"):
                    attr_name = raw_k.upper().replace(" ", "_").replace(".", "")
                    # Extract any attached unit or operator
                    tokens = extract_numerical_tokens(raw_v)
                    unit = tokens[0]["unit"] if tokens and tokens[0]["unit"] else None
                    op = tokens[0]["operator"] if tokens and tokens[0]["operator"] else None

                    facts.append(ExtractedFact(
                        attribute_name=attr_name,
                        raw_value=raw_v,
                        normalized_value=raw_v,
                        unit=unit,
                        operator=op,
                        source_text=line,
                        section=section,
                        page=page
                    ))

        return facts

    def _extract_test_table_rows(self, text: str, page: Optional[int], section: Optional[str]) -> List[ExtractedFact]:
        """
        Parses test result tables containing: Test Name, Specification, Result, Status.
        Calculates out-of-specification (OOS) conditions deterministically.
        """
        facts = []
        lines = [l.strip() for l in text.splitlines() if l.strip()]

        header_patterns = [
            r'^(?:test\s*results?|analytical\s*tests?|table\s*\d+|specification\s*and\s*results?)\s*:?$',
            r'^(?:test|test\s*parameter|tests?)\s+(?:specification|spec)\s+(?:result|results)\s+(?:status|compliance)?$'
        ]
        clean_lines = [l for l in lines if not any(re.match(hp, l, re.IGNORECASE) for hp in header_patterns)]

        # Find status tokens (Complies, Conforms, Does not comply, Fails)
        status_keywords = ["complies", "does not comply", "conforms", "fails", "pass", "fail"]
        
        current_block = []
        blocks = []
        for line in clean_lines:
            current_block.append(line)
            if any(st in line.lower() for st in status_keywords):
                blocks.append(list(current_block))
                current_block = []

        for b in blocks:
            if len(b) >= 3:
                name = b[0]
                status = b[-1]
                result = b[-2]
                spec = " ".join(b[1:-2]) if len(b) > 3 else b[1]

                # Determine if out of specification
                is_oos = False
                if "does not comply" in status.lower() or "fail" in status.lower():
                    is_oos = True

                num_res_m = re.search(r'(\d+(?:\.\d+)?)', result)
                spec_range_m = re.search(r'(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)', spec)
                spec_max_m = re.search(r'(?:not\s+more\s+than|<=|<|max\.?|nmt)\s*(\d+(?:\.\d+)?)', spec, re.IGNORECASE)
                spec_min_m = re.search(r'(?:not\s+less\s+than|>=|>|min\.?|nlt)\s*(\d+(?:\.\d+)?)', spec, re.IGNORECASE)

                if num_res_m and spec_range_m:
                    val = float(num_res_m.group(1))
                    lo = float(spec_range_m.group(1))
                    hi = float(spec_range_m.group(2))
                    if val < lo or val > hi:
                        is_oos = True
                elif num_res_m and spec_max_m:
                    val = float(num_res_m.group(1))
                    hi = float(spec_max_m.group(1))
                    if val > hi:
                        is_oos = True
                elif num_res_m and spec_min_m:
                    val = float(num_res_m.group(1))
                    lo = float(spec_min_m.group(1))
                    if val < lo:
                        is_oos = True

                facts.append(ExtractedFact(
                    attribute_name=f"TEST_{name.upper().replace(' ', '_')}",
                    raw_value=result,
                    normalized_value=result,
                    specification_limit=spec,
                    is_oos=is_oos,
                    source_text=f"Test: {name} | Spec: {spec} | Result: {result} | Status: {status}",
                    section=section,
                    page=page
                ))

        return facts

    def _extract_storage_statements(self, text: str, page: Optional[int], section: Optional[str]) -> List[ExtractedFact]:
        """
        Extracts storage conditions and temperature thresholds.
        Ensures dates or quantities are never captured as storage temperatures.
        """
        facts = []
        # Multi-clause storage statement: e.g. "Store below 30 °C, dry place, closed container"
        clause_m = re.search(
            r'(?:storage\s*[:\s\n]*|store\s+)((?:below|at|between|nmt)\s*\d+[\s\-\°cdegCF]*[^\n\.\,]+(?:\,[^\n\.\,]+)?)',
            text,
            re.IGNORECASE
        )
        if clause_m:
            raw_statement = clause_m.group(0).strip()
            # Extract numerical threshold and unit
            num_tokens = extract_numerical_tokens(raw_statement)
            unit = None
            op = None
            for t in num_tokens:
                if t.get("unit") in ["°c", "c", "°f", "deg c"]:
                    unit = t["unit"]
                    op = t.get("operator")
                    break

            facts.append(ExtractedFact(
                attribute_name="STORAGE_CONDITIONS",
                raw_value=raw_statement,
                normalized_value=raw_statement,
                unit=unit,
                operator=op,
                source_text=raw_statement,
                section=section,
                page=page
            ))
            return facts

        # Direct Storage section block
        st_block = re.search(r'(?:storage\s*conditions?|storage)\s*[:\n]\s*([^\n]+(?:\n[^\n]+)?)', text, re.IGNORECASE)
        if st_block:
            stmt = st_block.group(1).strip()
            if any(k in stmt.lower() for k in ["store", "below", "°c", "celsius", "dry place", "container", "ambient"]):
                facts.append(ExtractedFact(
                    attribute_name="STORAGE_CONDITIONS",
                    raw_value=stmt,
                    normalized_value=stmt,
                    source_text=stmt,
                    section=section,
                    page=page
                ))

        return facts

    def _extract_signoffs(self, text: str, page: Optional[int], section: Optional[str]) -> List[ExtractedFact]:
        """
        Extracts approvers and analysts with role title and signature date.
        """
        facts = []
        # Pattern: e.g. "R. Menon (QC Analyst), 15-Jun-2026" or "S. Iyer (Head of Quality), 16-Jun-2026"
        role_matches = re.finditer(
            r'([A-Z][a-z]*\.?\s+[A-Z][a-z]+)\s*\(([^)]+)\)\s*[,\s]*(\d{1,2}[\-/][A-Za-z]{3,9}[\-/]\d{2,4})?',
            text
        )
        for m in role_matches:
            name = m.group(1).strip()
            role = m.group(2).strip()
            date_str = m.group(3).strip() if m.group(3) else None

            role_l = role.lower()
            if any(k in role_l for k in ["analyst", "chemist", "technician", "tested"]):
                facts.append(ExtractedFact(
                    attribute_name="ANALYST",
                    raw_value=f"{name} ({role})",
                    source_text=m.group(0),
                    section=section,
                    page=page
                ))
                if date_str:
                    facts.append(ExtractedFact(
                        attribute_name="ANALYSIS_DATE",
                        raw_value=date_str,
                        source_text=m.group(0),
                        section=section,
                        page=page
                    ))

            elif any(k in role_l for k in ["head", "quality", "approved", "manager", "authoris", "authoriz", "release"]):
                facts.append(ExtractedFact(
                    attribute_name="APPROVER",
                    raw_value=f"{name} ({role})",
                    source_text=m.group(0),
                    section=section,
                    page=page
                ))
                if date_str:
                    facts.append(ExtractedFact(
                        attribute_name="APPROVAL_DATE",
                        raw_value=date_str,
                        source_text=m.group(0),
                        section=section,
                        page=page
                    ))

        return facts

    def _extract_contact_info(self, text: str, page: Optional[int], section: Optional[str]) -> List[ExtractedFact]:
        """
        Extracts phone numbers, emails, and candidate/person name bindings.
        """
        facts = []
        cand_m = re.search(r'(?:candidate\s*(?:name)?|name|contact\s*person)\s*[:\s\-]\s*([A-Za-z\s\.\-]+?)(?:\n|$)', text, re.IGNORECASE)
        person_name = cand_m.group(1).strip() if cand_m else None

        # Phone extraction: e.g. Phone: +91 9876543210 or Call No: 9876543210
        phone_m = re.search(r'(?:phone(?:\s*no\.?)?|mobile(?:\s*no\.?)?|tel(?:\.|ephone)?|call\s*no\.?|contact(?:\s*no\.?)?)\s*[:\s\-]\s*(\+?\d[\d\s\-]{8,16}\d)', text, re.IGNORECASE)
        if phone_m:
            phone_val = phone_m.group(1).strip()
            src = f"Candidate: {person_name} | Phone: {phone_val}" if person_name else f"Phone: {phone_val}"
            facts.append(ExtractedFact(
                attribute_name="PHONE_NUMBER",
                raw_value=phone_val,
                normalized_value=phone_val,
                source_text=src,
                section=section,
                page=page
            ))

        # Email extraction
        email_m = re.search(r'(?:email(?:\s*id)?|e-mail)\s*[:\s\-]\s*([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)', text, re.IGNORECASE)
        if email_m:
            email_val = email_m.group(1).strip()
            src = f"Candidate: {person_name} | Email: {email_val}" if person_name else f"Email: {email_val}"
            facts.append(ExtractedFact(
                attribute_name="EMAIL_ADDRESS",
                raw_value=email_val,
                normalized_value=email_val,
                source_text=src,
                section=section,
                page=page
            ))

        return facts

    def extract_focused_evidence(
        self,
        passage: str,
        requested_attribute: str,
        target_person: Optional[str] = None,
        target_lot: Optional[str] = None
    ) -> str:
        """
        Extracts the minimal relevant sentence or field-level evidence needed to answer the question,
        preventing whole-document context dumps to the LLM.
        """
        norm = normalize_pharma_text(passage)
        lines = [l.strip() for l in norm.splitlines() if l.strip()]

        attr_norm = requested_attribute.upper()

        # 1. Phone / Call number
        if attr_norm in ["PHONE_NUMBER", "CALL_NO", "PHONE_NO"]:
            focused_lines = []
            for l in lines:
                l_low = l.lower()
                if any(k in l_low for k in ["candidate name", "name:"]):
                    focused_lines.append(l)
                elif any(k in l_low for k in ["phone", "mobile", "call no", "contact no", "tel:"]):
                    focused_lines.append(l)
            if focused_lines:
                return "\n".join(focused_lines)

        # 2. Email address
        elif attr_norm in ["EMAIL_ADDRESS", "EMAIL"]:
            focused_lines = []
            for l in lines:
                l_low = l.lower()
                if any(k in l_low for k in ["candidate name", "name:"]):
                    focused_lines.append(l)
                elif any(k in l_low for k in ["email", "e-mail"]):
                    focused_lines.append(l)
            if focused_lines:
                return "\n".join(focused_lines)

        # 3. Storage conditions
        elif attr_norm == "STORAGE_CONDITIONS":
            for l in lines:
                l_low = l.lower()
                if any(k in l_low for k in ["storage", "store below", "store at", "temperature", "controlled room"]):
                    return l

        # 4. Quantity
        elif attr_norm == "QUANTITY":
            for l in lines:
                l_low = l.lower()
                if any(k in l_low for k in ["quantity", "qty", "batch size", "net weight"]):
                    return l

        # 5. Manufacturing / Retest / Expiry dates
        elif attr_norm in ["MANUFACTURING_DATE", "RETEST_DATE", "EXPIRY_DATE", "APPROVAL_DATE", "ANALYSIS_DATE"]:
            cue = attr_norm.replace("_DATE", "").replace("_", " ").lower()
            matching_date_lines = []
            for l in lines:
                l_low = l.lower()
                if cue in l_low or "date" in l_low or "lot" in l_low:
                    matching_date_lines.append(l)
            if matching_date_lines:
                return "\n".join(matching_date_lines[:3])

        # 6. Approver / Analyst
        elif attr_norm in ["APPROVER", "ANALYST"]:
            cue = "approved" if attr_norm == "APPROVER" else "analys"
            for l in lines:
                if cue in l.lower():
                    return l

        # 7. Formula / Calculation
        elif attr_norm == "FORMULA_CALCULATION":
            calc_lines = [l for l in lines if any(k in l.lower() for k in ["interest", "rate", "formula", "percent", "%", "principal"])]
            if calc_lines:
                return "\n".join(calc_lines[:3])

        # 8. Country / Location
        elif attr_norm == "LOCATION_COUNTRY":
            loc_lines = [l for l in lines if any(k in l.lower() for k in ["nationality", "country", "native", "location"])]
            if loc_lines:
                return "\n".join(loc_lines)

        # Default fallback: First 2 relevant lines or first 250 characters
        return "\n".join(lines[:3]) if len(lines) >= 3 else norm[:250]


evidence_extractor = DocumentEvidenceExtractor()
