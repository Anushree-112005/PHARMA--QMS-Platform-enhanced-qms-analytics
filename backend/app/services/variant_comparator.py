import re
from typing import Dict, Any, List, Optional, Tuple

class VariantComparator:
    """
    Specification-Based Multi-Document Variant Comparison Engine.
    Evaluates every input document independently against baseline specification requirements.
    Classifies findings into:
    - Match
    - Variation
    - Missing requirement
    - Additional content
    - Conflicting statement
    - Partial match
    - Unable to determine
    """

    @staticmethod
    def map_category_to_status(category: str) -> str:
        """
        Maps granular finding categories to standardized 21 CFR Part 11 status classifications:
        - Match -> PASS
        - Variation -> FAIL
        - Conflicting statement -> REVIEW
        - Partial match -> REVIEW
        - Missing requirement -> MISSING
        - Unable to determine -> INCONCLUSIVE
        - Additional content -> ADDITIONAL
        """
        mapping = {
            "Match": "PASS",
            "Variation": "FAIL",
            "Conflicting statement": "REVIEW",
            "Partial match": "REVIEW",
            "Missing requirement": "MISSING",
            "Unable to determine": "INCONCLUSIVE",
            "Additional content": "ADDITIONAL"
        }
        return mapping.get(category, "REVIEW")

    def compare_document(
        self,
        spec_requirements: List[Dict[str, Any]],
        input_doc: Dict[str, Any]
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """
        Compares a single input document against all specification requirements.
        Returns (findings, document_metrics).
        """
        findings: List[Dict[str, Any]] = []
        input_pages = input_doc.get("pages", [])
        input_filename = input_doc.get("filename", "Input Document")
        all_input_text = "\n\n".join([f"Page {p.get('page_number', 1)}: {p.get('text', '')}" for p in input_pages])

        # Track which input sections matched to later detect "Additional content"
        matched_input_page_indices = set()
        input_table_rows = self._extract_input_table_stream(input_pages)

        for req in spec_requirements:
            req_id = req.get("id")
            req_code = req.get("req_code", "REQ")
            clause_ref = req.get("clause_ref", "")
            param = req.get("parameter", "")
            spec_text = req.get("spec_text", "")
            expected_val = req.get("expected_value")
            unit = req.get("unit")
            op = req.get("operator", "EQUAL")

            # 1. Search for matching section or text in the input document
            match_candidate = self._find_best_match_candidate(param, clause_ref, spec_text, input_pages, input_table_rows)

            if not match_candidate:
                # Requirement is missing from input document (Never classified as a confirmed FAIL)
                findings.append({
                    "spec_requirement_id": req_id,
                    "req_code": req_code,
                    "clause_ref": clause_ref,
                    "spec_text": spec_text,
                    "input_doc_name": input_filename,
                    "input_location": "N/A (Document-wide search)",
                    "observed_text": "Clause or parameter not found in document.",
                    "expected_value": expected_val or "Specified in clause",
                    "observed_value": "Missing / Not reported",
                    "finding_category": "Missing requirement",
                    "evaluation_status": "MISSING",
                    "difference_explanation": f"Specification requirement '{param}' ({clause_ref}) is absent from '{input_filename}'. No corresponding test result or statement was identified.",
                    "supporting_evidence": f"Full text search of {len(input_pages)} pages in '{input_filename}' did not identify mentions of '{param}'.",
                    "confidence_score": 0.95,
                    "review_status": "Pending Review"
                })
            else:
                cand_text = match_candidate["text"]
                cand_loc = match_candidate["location"]
                matched_input_page_indices.add(match_candidate["page_idx"])

                # 2. Evaluate finding category
                cat, exp_text, obs_text, diff_exp, conf = self._evaluate_finding(
                    param, op, expected_val, unit, spec_text, cand_text
                )
                eval_status = self.map_category_to_status(cat)

                findings.append({
                    "spec_requirement_id": req_id,
                    "req_code": req_code,
                    "clause_ref": clause_ref,
                    "spec_text": spec_text,
                    "input_doc_name": input_filename,
                    "input_location": cand_loc,
                    "observed_text": cand_text[:400],
                    "expected_value": exp_text,
                    "observed_value": obs_text,
                    "finding_category": cat,
                    "evaluation_status": eval_status,
                    "difference_explanation": diff_exp,
                    "supporting_evidence": cand_text[:300],
                    "confidence_score": conf,
                    "review_status": "Pending Review"
                })

        # 3. Detect "Additional content" in input document not covered by specification
        additional_findings = self._detect_additional_content(
            spec_requirements, input_pages, input_filename, matched_input_page_indices
        )
        for af in additional_findings:
            af["evaluation_status"] = "ADDITIONAL"
        findings.extend(additional_findings)

        # 4. Compute per-document metrics
        doc_metrics = self._calculate_metrics(spec_requirements, findings)
        return findings, doc_metrics

    def _extract_input_table_stream(self, pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Extracts tabular result rows from batch records (e.g. 1. In-Process Results: #, Parameter, Unit, Reading).
        """
        table_rows = []
        for idx, page in enumerate(pages):
            page_num = page.get("page_number", idx + 1)
            lines = [l.strip() for l in page.get("text", "").split("\n") if l.strip()]
            header_idx = None
            for i, l in enumerate(lines):
                if l in ['#', 'S.No.', 'S.No', 'Item', 'Sr. No.', 'No.'] or re.match(r'^(#|S\.No|Sr\.?\s*No\.?)$', l, re.I):
                    lookahead = [x.lower() for x in lines[i+1:i+6]]
                    if any(t in x for x in lookahead for t in ['param', 'test', 'attribute', 'characteristic']) and \
                       any(t in x for x in lookahead for t in ['reading', 'result', 'value', 'observed', 'unit']):
                        header_idx = i
                        break

            if header_idx is not None:
                cur = header_idx + 1
                while cur < len(lines) and lines[cur] != '1':
                    cur += 1

                curr_num = 1
                while cur < len(lines):
                    if lines[cur] == str(curr_num):
                        row_num = lines[cur]
                        cur += 1
                        tokens = []
                        while cur < len(lines):
                            if lines[cur] == str(curr_num + 1):
                                break
                            if re.match(r'^\d+\.\s+[A-Z]', lines[cur]) or re.search(r'^(Sign-off|Operator Remarks|Remarks)', lines[cur], re.I):
                                break
                            tokens.append(lines[cur])
                            cur += 1
                        if tokens:
                            param = tokens[0].strip()
                            unit = tokens[1].strip() if len(tokens) > 2 else ''
                            reading = tokens[2].strip() if len(tokens) > 2 else (tokens[1].strip() if len(tokens) > 1 else '')
                            u_str = (' ' + unit) if unit else ''
                            table_rows.append({
                                "row_num": row_num,
                                "parameter": param,
                                "unit": unit,
                                "reading": reading,
                                "text": f"{param}: {reading}{u_str}".strip(),
                                "location": f"Page {page_num}, In-Process Table Item {row_num}",
                                "page_idx": idx
                            })
                        curr_num += 1
                    else:
                        break
        return table_rows

    def _find_best_match_candidate(
        self,
        parameter: str,
        clause_ref: str,
        spec_text: str,
        pages: List[Dict[str, Any]],
        input_table_rows: Optional[List[Dict[str, Any]]] = None
    ) -> Optional[Dict[str, Any]]:
        """Finds candidate text block or table row in input pages that corresponds to parameter."""
        # 1. Match from pre-extracted table rows if available (highest confidence)
        if input_table_rows:
            p_norm = re.sub(r'[^a-z0-9]', '', parameter.lower())
            for row in input_table_rows:
                r_norm = re.sub(r'[^a-z0-9]', '', row["parameter"].lower())
                if p_norm == r_norm or p_norm in r_norm or r_norm in p_norm:
                    return {
                        "page_idx": row["page_idx"],
                        "location": row["location"],
                        "text": row["text"]
                    }

        param_words = [w.lower() for w in re.findall(r'\b[a-zA-Z]{3,}\b', parameter) if w.lower() not in {"and", "the", "for", "with"}]

        # Slash-separated labels are alternatives, e.g. "Assay / Potency".
        # Requiring both terms incorrectly reports a real assay result as missing.
        groups = [[w.lower() for w in re.findall(r'\b[a-zA-Z]{3,}\b', label) if w.lower() not in {"and", "the", "for", "with"}] for label in re.split(r'\s*/\s*|\s+or\s+', parameter, flags=re.I)]
        def matching_terms(text, ratio):
            scores = []
            for words in groups:
                matches = sum(bool(re.search(r'\b' + re.escape(w) + r'\b', text)) for w in words)
                if words and matches >= max(1, len(words) * ratio): scores.append(matches)
            return max(scores, default=0)

        best_score = 0
        best_candidate = None

        for idx, page in enumerate(pages):
            page_num = page.get("page_number", idx + 1)
            tables = page.get("tables", [])
            text = page.get("text", "")

            # Check tables
            for tbl in tables:
                for row_idx, row in enumerate(tbl):
                    row_str = " | ".join([str(c).strip() for c in row if str(c).strip()])
                    row_lower = row_str.lower()
                    matches = matching_terms(row_lower, 0.6)
                    if matches > 0:
                        score = matches * 2.0
                        if score > best_score:
                            best_score = score
                            best_candidate = {
                                "page_idx": idx,
                                "location": f"Page {page_num}, Table Row {row_idx + 1}",
                                "text": row_str
                            }

            # Check paragraph blocks
            paragraphs = [p.strip() for p in text.split("\n") if len(p.strip()) > 3]
            for p_idx, para in enumerate(paragraphs):
                p_lower = para.lower()
                matches = matching_terms(p_lower, 0.5)
                if matches > 0:
                    combined_text = para
                    has_digits = bool(re.search(r'\d', para))
                    # Check next line or line after for test reading
                    if not has_digits and p_idx + 1 < len(paragraphs):
                        next_p = paragraphs[p_idx + 1]
                        if re.search(r'\d', next_p):
                            combined_text = f"{para} | {next_p}"
                        elif p_idx + 2 < len(paragraphs) and re.search(r'\d', paragraphs[p_idx + 2]):
                            combined_text = f"{para} | {next_p} | {paragraphs[p_idx + 2]}"
                            
                    score = matches * 1.5 + (1.5 if re.search(r'\d', combined_text) else 0)
                    if score > best_score:
                        best_score = score
                        best_candidate = {
                            "page_idx": idx,
                            "location": f"Page {page_num}, Paragraph {p_idx + 1}",
                            "text": combined_text
                        }

        return best_candidate

    def _extract_reading_num(self, cand_text: str, unit: Optional[str] = None) -> Optional[float]:
        """Extracts the measured numerical test result from candidate text."""
        # 1. If colon is present, search post-colon text first
        if ":" in cand_text:
            post = cand_text.split(":", 1)[1].strip()
            m = re.search(r'(\d+(?:\.\d+)?)', post)
            if m:
                return float(m.group(1))

        # 2. Check if unit is in text and extract number adjacent to unit
        if unit:
            u_esc = re.escape(unit)
            m = re.search(r'(\d+(?:\.\d+)?)\s*' + u_esc, cand_text, re.I)
            if m:
                return float(m.group(1))

        # 3. Strip leading index like '1 | ' or '1 '
        clean = re.sub(r'^[#\d\.\s|]+', '', cand_text).strip()
        m = re.search(r'(\d+(?:\.\d+)?)', clean)
        if m:
            return float(m.group(1))

        m = re.search(r'(\d+(?:\.\d+)?)', cand_text)
        return float(m.group(1)) if m else None

    def _evaluate_numeric(self, param, operator, expected_val, unit, spec_text, cand_text):
        """Deterministic signed numeric comparisons; ambiguous evidence never passes."""
        from decimal import Decimal, InvalidOperation
        number = r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?"
        expected = str(expected_val if expected_val is not None else spec_text).replace("−", "-")
        observed = cand_text.replace("−", "-")
        op = operator.upper()
        aliases = {"GREATER_THAN": ">", "GREATER_THAN_OR_EQUAL": ">=", "LESS_THAN": "<", "LESS_THAN_OR_EQUAL": "<=", "NLT": ">=", "NMT": "<=", "EQUAL": "="}
        op = aliases.get(op, op)
        if re.search(r"(?:NLT|not less than|>=|≥)", expected, re.I): op = ">="
        elif re.search(r"(?:NMT|not more than|<=|≤)", expected, re.I): op = "<="
        elif expected.lstrip().startswith(">"): op = ">"
        elif expected.lstrip().startswith("<"): op = "<"
        range_pattern = rf"({number})\s*[%a-zA-Z°/µμ]*\s*(?:-|–|—|\bto\b)\s*({number})"
        bounds = re.search(range_pattern, expected, re.I)
        if bounds: op = "RANGE"
        expected_numbers = re.findall(number, expected)
        if not expected_numbers or op not in {"=", ">", ">=", "<", "<=", "RANGE"}: return None
        result = lambda category, value, explanation: (category, expected, value, explanation, 0.98 if category in {"Match", "Variation"} else 0.6)
        if any(x in observed.lower() for x in ["pending", "illegible", "unresolved", "not determined", "to be confirmed", "not tested"]):
            return result("Unable to determine", observed, "A completed, readable measurement is required.")
        # Prefer an explicitly labeled measured result over specification limits on the same line.
        labeled = re.search(r"(?:observed|result|reading)\s*[:=]\s*(.+)", observed, re.I)
        if labeled: observed = labeled.group(1)
        elif ":" in observed: observed = observed.split(":", 1)[1]
        else: observed = re.sub(re.escape(param), "", observed, count=1, flags=re.I).strip(" |:=")
        vals = re.findall(number, observed)
        if not vals: return result("Unable to determine", observed, "The parameter is present but a numeric measurement is missing.")
        obs_range = re.search(range_pattern, observed, re.I)
        if len(vals)>1 and not (op=="RANGE" and obs_range and len(vals)==2):
            # A time point is metadata, not a second test measurement.
            without_time = re.sub(r"[+-]?\d+(?:\.\d+)?\s*(?:min(?:utes)?|hours?)\b", "", observed, flags=re.I)
            vals = re.findall(number, without_time)
            if len(vals)!=1: return result("Conflicting statement", observed, "Multiple measurements require review; a later passing value does not invalidate the original result.")
            observed = without_time
        unit_pattern = r"(%(?:\s*RSD)?|mg|kg|g|[µμu]g|mm|cm|mL|L|kN|N|°C|°F|minutes?|min|hours?|h)\b|%"
        def norm(u): return (u or "").replace("μ", "u").replace("µ", "u").replace(" ", "").lower()
        expected_unit = norm(unit)
        measured_units = [m.group(0) for m in re.finditer(unit_pattern, observed, re.I)]
        observed_unit = norm(measured_units[0]) if measured_units else ""
        # Unknown or incompatible units must be reviewed rather than silently compared.
        scale = Decimal(1)
        if expected_unit:
            if not observed_unit: return result("Unable to determine", observed, "Measurement unit is missing; verify it against the specification.")
            if expected_unit != observed_unit:
                conversions = {("g","mg"):Decimal(1000),("mg","g"):Decimal("0.001"),("ug","mg"):Decimal("0.001"),("mg","ug"):Decimal(1000),("min","minutes"):Decimal(1),("minutes","min"):Decimal(1)}
                scale = conversions.get((observed_unit,expected_unit))
                if scale is None: return result("Unable to determine", observed, "Measurement and specification units differ and cannot be safely compared.")
        try:
            v = Decimal(vals[0])*scale
            target = Decimal(expected_numbers[0])
            if op=="RANGE":
                if not bounds: return result("Unable to determine", observed, "The specification range is incomplete.")
                lo,hi=Decimal(bounds.group(1)),Decimal(bounds.group(2))
                if lo>hi:return result("Unable to determine",observed,"The specification lower limit exceeds its upper limit.")
                if obs_range:
                    a,b=Decimal(obs_range.group(1))*scale,Decimal(obs_range.group(2))*scale
                    if a>b:return result("Unable to determine",observed,"The measured range is reversed.")
                    passed=lo<=a<=b<=hi
                else: passed=lo<=v<=hi
            else: passed={"=":v==target,">":v>target,">=":v>=target,"<":v<target,"<=":v<=target}[op]
        except (InvalidOperation,ValueError):return result("Unable to determine",observed,"A valid finite measurement and limit are required.")
        # Match any prescribed sampling time as well as the numeric value.
        st=re.search(r"(\d+)\s*(?:min|minutes)\b",spec_text,re.I)
        it=re.search(r"(\d+)\s*(?:min|minutes)\b",cand_text,re.I)
        if st and (not it or st.group(1)!=it.group(1)):
            return result("Unable to determine" if not it else "Variation",observed,"The prescribed test time is missing or differs from the specification.")
        return result("Match" if passed else "Variation",observed.strip(),"The measured value meets the explicit specification rule." if passed else "The measured value does not meet the explicit specification rule.")

    def _evaluate_finding(
        self,
        param: str,
        operator: str,
        expected_val: Optional[str],
        unit: Optional[str],
        spec_text: str,
        cand_text: str
    ) -> Tuple[str, str, str, str, float]:
        """
        Context-aware comparison evaluating:
        - Match
        - Variation
        - Conflicting statement
        - Partial match
        - Unable to determine
        """
        numeric = self._evaluate_numeric(param, operator, expected_val, unit, spec_text, cand_text)
        if numeric is not None:
            return numeric
        c_lower = cand_text.lower()
        s_lower = spec_text.lower()

        # Check for direct conflicts (e.g. Storage temperature, condition, method)
        if "storage" in param.lower() or "store" in param.lower():
            if ("2-8" in cand_text or "2°c to 8°c" in c_lower or "refrigerat" in c_lower) and ("20-25" in spec_text or "20°c" in s_lower):
                return (
                    "Conflicting statement",
                    expected_val or "20°C - 25°C",
                    cand_text[:120],
                    f"Direct conflict in storage condition: Specification mandates ambient storage (20°C–25°C), whereas input document mandates refrigerated storage (2°C–8°C).",
                    0.96
                )
            if ("freeze" in c_lower and "do not freeze" not in c_lower) and "do not freeze" in s_lower:
                return (
                    "Conflicting statement",
                    expected_val or "Do not freeze",
                    cand_text[:120],
                    f"Direct conflict: Input document omits 'Do not freeze' precaution or specifies incompatible temperature.",
                    0.92
                )

        # Check if text is unable to determine (illegible, unresolved, baseline drift)
        if any(term in c_lower for term in ["unresolved", "not determined", "illegible", "baseline drift", "to be confirmed", "pending retest"]):
            return (
                "Unable to determine",
                expected_val or "Valid numerical limit",
                cand_text[:120],
                f"Evaluation inconclusive: Input document notes test was incomplete, unresolved, or subject to analytical interference.",
                0.88
            )

        # 1. NLT / Greater-than criteria (e.g. NLT 80%, > 95.0%, >= 75%)
        is_nlt = (
            operator in ["NLT", "GREATER_THAN", "GREATER_THAN_OR_EQUAL"]
            or "nlt" in s_lower
            or "not less than" in s_lower
            or ">" in (expected_val or "")
            or "greater than" in s_lower
        )
        if is_nlt:
            spec_num_match = re.search(r'(\d+(?:\.\d+)?)', expected_val or spec_text)
            input_num = self._extract_reading_num(cand_text, unit)

            if spec_num_match and input_num is not None:
                spec_num = float(spec_num_match.group(1))

                # Check time point mismatch if applicable (e.g. 30 min vs 45 min)
                time_spec = re.search(r'(\d+)\s*(?:min|minutes)', s_lower)
                time_input = re.search(r'(\d+)\s*(?:min|minutes)', c_lower)
                if time_spec and time_input and time_spec.group(1) != time_input.group(1):
                    return (
                        "Variation",
                        f"NLT {spec_num}% in {time_spec.group(1)} min",
                        f"{input_num}% in {time_input.group(1)} min",
                        f"Time point variation: Specification requires test at {time_spec.group(1)} minutes, but input document reports testing at {time_input.group(1)} minutes.",
                        0.94
                    )

                if input_num >= spec_num:
                    return (
                        "Match",
                        f"NLT {spec_num} {unit or ''}".strip(),
                        f"{input_num} {unit or ''}".strip(),
                        f"Requirement fully satisfied: Observed value ({input_num} {unit or ''}) meets or exceeds authorized threshold (NLT {spec_num} {unit or ''}) (In spec).",
                        0.98
                    )
                else:
                    delta_val = round(spec_num - input_num, 4)
                    return (
                        "Variation",
                        f"NLT {spec_num} {unit or ''}".strip(),
                        f"{input_num} {unit or ''}".strip(),
                        f"Out of specification variation: Observed value ({input_num} {unit or ''}) is below required limit (NLT {spec_num} {unit or ''}) (-{delta_val} {unit or ''} below minimum limit).",
                        0.97
                    )
            elif input_num is None:
                return (
                    "Partial match",
                    expected_val or "Numerical limit",
                    cand_text[:120],
                    f"Parameter '{param}' is discussed in the input document, but no quantitative numerical result was specified.",
                    0.85
                )

        # 2. NMT / Less-than criteria (e.g. NMT 1.0%, < 1.0%, < 2.0% RSD, <= 0.5%, NMT 15 min)
        is_nmt = (
            operator in ["NMT", "LESS_THAN", "LESS_THAN_OR_EQUAL"]
            or "nmt" in s_lower
            or "not more than" in s_lower
            or "<" in (expected_val or "")
            or "less than" in s_lower
        )
        if is_nmt:
            spec_num_match = re.search(r'(\d+(?:\.\d+)?)', expected_val or spec_text)
            input_num = self._extract_reading_num(cand_text, unit)

            if spec_num_match and input_num is not None:
                spec_num = float(spec_num_match.group(1))

                is_rsd = "rsd" in s_lower or "rsd" in (expected_val or "").lower() or "rsd" in c_lower
                effective_unit = "% RSD" if is_rsd else (unit or "")
                prefix = "<" if "<" in (expected_val or "") else "NMT"

                if input_num <= spec_num:
                    return (
                        "Match",
                        f"{prefix} {spec_num} {effective_unit}".strip(),
                        f"{input_num} {effective_unit}".strip(),
                        f"Requirement satisfied: Observed value ({input_num} {effective_unit}) is within maximum permissible limit ({prefix} {spec_num} {effective_unit}) (In spec).",
                        0.98
                    )
                else:
                    delta_val = round(input_num - spec_num, 4)
                    return (
                        "Variation",
                        f"{prefix} {spec_num} {effective_unit}".strip(),
                        f"{input_num} {effective_unit}".strip(),
                        f"Acceptance criteria exceeded: Observed value ({input_num} {effective_unit}) exceeds maximum specified threshold ({prefix} {spec_num} {effective_unit}) (+{delta_val} {effective_unit} above maximum limit).",
                        0.97
                    )

        # 3. RANGE (e.g. 98.0% - 102.0%, 12.0 - 16.0 kN, 80 - 120 N, 5.2 - 5.8 mm, 570 - 630 mg)
        if operator == "RANGE" or ("-" in (expected_val or "") and any(c.isdigit() for c in (expected_val or ""))):
            range_match = re.search(r'(\d+(?:\.\d+)?)\s*[a-zA-Z%°/]*\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)', expected_val or spec_text)
            if range_match:
                low_spec = float(range_match.group(1))
                high_spec = float(range_match.group(2))

                # Check if input document reports a range or a point value
                input_range = re.search(r'(\d+(?:\.\d+)?)\s*[a-zA-Z%°/]*\s*(?:-|to|–)\s*(\d+(?:\.\d+)?)', cand_text)
                if input_range and ("-" in cand_text or "to" in cand_text or "–" in cand_text):
                    low_in = float(input_range.group(1))
                    high_in = float(input_range.group(2))
                    if low_in >= low_spec and high_in <= high_spec:
                        return (
                            "Match",
                            f"{low_spec} - {high_spec} {unit or ''}".strip(),
                            f"{low_in} - {high_in} {unit or ''}".strip(),
                            f"Range requirement fully met: Stated range ({low_in} - {high_in} {unit or ''}) is completely enclosed within specification range ({low_spec} - {high_spec} {unit or ''}) (In spec).",
                            0.97
                        )
                    else:
                        delta_msg = []
                        if low_in < low_spec:
                            delta_msg.append(f"-{round(low_spec - low_in, 4)} {unit or ''} below min ({low_spec})")
                        if high_in > high_spec:
                            delta_msg.append(f"+{round(high_in - high_spec, 4)} {unit or ''} above max ({high_spec})")
                        delta_str = ", ".join(delta_msg) or "Range outside limits"
                        return (
                            "Variation",
                            f"{low_spec} - {high_spec} {unit or ''}".strip(),
                            f"{low_in} - {high_in} {unit or ''}".strip(),
                            f"Wider specification variation: Stated limits ({low_in} - {high_in} {unit or ''}) extend beyond authorized range ({low_spec} - {high_spec} {unit or ''}) ({delta_str}).",
                            0.95
                        )
                else:
                    # Single point value in input
                    in_val = self._extract_reading_num(cand_text, unit)
                    if in_val is not None:
                        if low_spec <= in_val <= high_spec:
                            return (
                                "Match",
                                f"{low_spec} - {high_spec} {unit or ''}".strip(),
                                f"{in_val} {unit or ''}".strip(),
                                f"Compliant: Observed test value ({in_val} {unit or ''}) falls directly within authorized range [{low_spec} - {high_spec} {unit or ''}] (In limits, nominal delta: 0.0).",
                                0.98
                            )
                        else:
                            if in_val > high_spec:
                                delta_val = round(in_val - high_spec, 4)
                                delta_str = f"+{delta_val} {unit or ''} above max limit ({high_spec} {unit or ''})".strip()
                            else:
                                delta_val = round(low_spec - in_val, 4)
                                delta_str = f"-{delta_val} {unit or ''} below min limit ({low_spec} {unit or ''})".strip()
                            return (
                                "Variation",
                                f"{low_spec} - {high_spec} {unit or ''}".strip(),
                                f"{in_val} {unit or ''}".strip(),
                                f"Specification limit breached: Observed value ({in_val} {unit or ''}) is outside acceptable limits [{low_spec} - {high_spec} {unit or ''}] ({delta_str}).",
                                0.97
                            )

        # 4. Textual / Qualitative Criteria
        if any(term in c_lower for term in ["conforms", "complies", "meets", "conforming", "positive", "absence"]):
            return (
                "Match",
                expected_val or "Must Conform",
                cand_text[:120],
                f"Qualitative criteria satisfied: Result confirmed to conform with reference standard or quality requirement.",
                0.95
            )

        # 5. Default partial match if text found but no decisive conclusion reached
        return (
            "Partial match",
            expected_val or "Specification Criteria",
            cand_text[:120],
            f"Corresponding section found, but specific numerical or definitive criteria could not be fully reconciled.",
            0.82
        )

    def _detect_additional_content(
        self,
        spec_requirements: List[Dict[str, Any]],
        input_pages: List[Dict[str, Any]],
        input_filename: str,
        matched_page_indices: set
    ) -> List[Dict[str, Any]]:
        """Detects novel tests or clauses present in the input document that do not exist in the specification."""
        additional: List[Dict[str, Any]] = []
        spec_params_lower = [req.get("parameter", "").lower() for req in spec_requirements]

        candidate_novel_tests = [
            ("Residual Solvents", r'\b(residual\s+solvents|methanol|acetonitrile|ppm)\b'),
            ("Heavy Metals", r'\b(heavy\s+metals|lead|arsenic|cadmium)\b'),
            ("Specific Optical Rotation", r'\b(optical\s+rotation|specific\s+rotation)\b'),
            ("Bioburden Pre-Filtration", r'\b(bioburden|pre-filtration)\b'),
            ("Container Permeation", r'\b(moisture\s+permeation|mvtr)\b')
        ]

        for canon_name, pattern in candidate_novel_tests:
            # Check if this parameter was already part of the specification
            if any(canon_name.lower() in p for p in spec_params_lower):
                continue

            for idx, p in enumerate(input_pages):
                text = p.get("text", "")
                if re.search(pattern, text, re.IGNORECASE):
                    # Found novel test in input document
                    page_num = p.get("page_number", idx + 1)
                    evidence = text[:250]
                    additional.append({
                        "spec_requirement_id": None,
                        "req_code": "NOVEL-001",
                        "clause_ref": "Input Document Additional Item",
                        "spec_text": "Not specified in baseline specification document.",
                        "input_doc_name": input_filename,
                        "input_location": f"Page {page_num}",
                        "observed_text": evidence,
                        "expected_value": "N/A (Not in specification)",
                        "observed_value": canon_name,
                        "finding_category": "Additional content",
                        "difference_explanation": f"The input document '{input_filename}' introduces an additional quality test or parameter '{canon_name}' which is not defined in the reference specification.",
                        "supporting_evidence": evidence,
                        "confidence_score": 0.92,
                        "review_status": "Pending Review"
                    })
                    break  # One finding per novel test type is sufficient

        return additional

    def _calculate_metrics(
        self,
        spec_requirements: List[Dict[str, Any]],
        findings: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Computes transparent, reproducible compliance metrics.
        Denominator: total applicable specification requirements.
        Unassessed or additional content items are explicitly segregated.
        """
        total_assessed = len(spec_requirements)
        counts = {
            "Match": 0,
            "Variation": 0,
            "Missing requirement": 0,
            "Additional content": 0,
            "Conflicting statement": 0,
            "Partial match": 0,
            "Unable to determine": 0
        }

        for f in findings:
            cat = f.get("finding_category")
            if cat in counts:
                counts[cat] += 1

        total_pass = counts["Match"]
        total_fail = counts["Variation"]
        total_review = counts["Conflicting statement"] + counts["Partial match"]
        total_missing = counts["Missing requirement"]
        total_inconclusive = counts["Unable to determine"]
        total_additional = counts["Additional content"]

        # Match rate = (matches / total_assessed) * 100
        match_percentage = round((total_pass / max(1, total_assessed)) * 100, 1) if total_assessed > 0 else 0.0
        # Variation rate = confirmed violations (FAIL) / total applicable requirements
        variation_rate = round((total_fail / max(1, total_assessed)) * 100, 1) if total_assessed > 0 else 0.0

        # Overall document assessment status
        if counts["Conflicting statement"] > 0:
            overall_status = "CRITICAL_CONFLICT"
        elif total_fail > 0:
            overall_status = "VARIATIONS_DETECTED"
        elif total_missing > 0:
            overall_status = "INCOMPLETE_REQUIREMENTS"
        elif total_review > 0 or total_inconclusive > 0:
            overall_status = "REVIEW_REQUIRED"
        else:
            overall_status = "FULLY_CONFORMING"

        return {
            "total_requirements_assessed": total_assessed,
            "matched_requirements": total_pass,
            "variations": total_fail,
            "missing_requirements": total_missing,
            "additional_content": total_additional,
            "conflicting_statements": counts["Conflicting statement"],
            "partial_matches": counts["Partial match"],
            "unable_to_determine": total_inconclusive,
            # Standardized 21 CFR Part 11 Status Totals
            "total_pass": total_pass,
            "total_fail": total_fail,
            "total_review": total_review,
            "total_missing": total_missing,
            "total_inconclusive": total_inconclusive,
            "total_additional": total_additional,
            "variant_count": total_fail,
            "variation_rate": variation_rate,
            "match_percentage": match_percentage,
            "denominator_rule": "Variation rate = (FAIL Count / Total Assessed Requirements) * 100. Missing requirements and inconclusive items are not counted as confirmed violations.",
            "overall_status": overall_status
        }
