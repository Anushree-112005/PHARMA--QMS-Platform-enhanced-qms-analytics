import io
import re
import zipfile
import hashlib
import xml.etree.ElementTree as ET
from typing import Dict, Any, List, Optional, Tuple

try:
    import fitz  # PyMuPDF
    HAVE_FITZ = True
except ImportError:
    HAVE_FITZ = False

import pypdf
import docx

ALLOWED_EXTENSIONS = {"pdf", "docx", "doc"}

class DocumentParsingError(Exception):
    """Custom exception for validation, encryption, format, or readability failures."""
    pass


def compute_file_hash(content: bytes) -> str:
    """Computes SHA256 hash of file content for tamper-evidence and deduplication."""
    return hashlib.sha256(content).hexdigest()


def validate_document_format(filename: str, content: bytes) -> str:
    """
    Validates document extension and content.
    Strictly accepts only PDF (.pdf) and Word (.docx, .doc) files.
    Rejects Excel (.xlsx, .xls), CSV, TSV, images, and other formats with clear explanations.
    """
    if not filename or "." not in filename:
        raise DocumentParsingError("Filename has no valid extension. Only PDF (.pdf) and Word (.docx, .doc) files are supported.")
    
    ext = filename.rsplit(".", 1)[-1].lower()
    
    if ext not in ALLOWED_EXTENSIONS:
        if ext in ["xlsx", "xls", "csv", "tsv"]:
            raise DocumentParsingError(
                f"Unsupported format '{ext.upper()}'. Spreadsheet tabular data is not supported for specification document comparison. "
                f"Please upload official quality documents in PDF (.pdf) or Word (.docx, .doc) format."
            )
        elif ext in ["png", "jpg", "jpeg", "bmp", "tiff", "gif", "svg", "webp"]:
            raise DocumentParsingError(
                f"Unsupported format '{ext.upper()}'. Raw image files cannot be interpreted as structured quality specifications. "
                f"Please upload structured PDF (.pdf) or Word (.docx, .doc) documents."
            )
        else:
            raise DocumentParsingError(
                f"Unsupported file format '.{ext}'. Specification-Based Variant Analysis strictly permits PDF (.pdf) and Word (.docx, .doc) documents only."
            )

    if not content or len(content) < 32:
        raise DocumentParsingError(f"Document '{filename}' is empty (0 bytes or truncated). Cannot extract quality requirements from an empty file.")

    return ext


def extract_pdf_content(content: bytes, filename: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Extracts text, pages, headings, tables, and clauses from PDF documents.
    Detects encryption, empty pages, and scanned image-only files.
    Uses PyMuPDF if available, or pypdf for clean native text extraction.
    """
    pages: List[Dict[str, Any]] = []
    metadata: Dict[str, Any] = {"format": "PDF", "tables_detected": 0}

    if HAVE_FITZ:
        try:
            doc = fitz.open(stream=content, filetype="pdf")
            if doc.is_encrypted:
                doc.close()
                raise DocumentParsingError(f"PDF document '{filename}' is encrypted or password-protected. Cannot extract quality requirements without decryption.")

            total_pages = len(doc)
            if total_pages == 0:
                doc.close()
                raise DocumentParsingError(f"PDF document '{filename}' contains 0 pages.")

            total_chars = 0
            tables_found = 0

            for page_idx in range(total_pages):
                page = doc[page_idx]
                page_num = page_idx + 1
                page_text = page.get_text("text").strip()
                total_chars += len(page_text)

                page_tables = []
                try:
                    tabs = page.find_tables()
                    if tabs and tabs.tables:
                        for t in tabs.tables:
                            extracted_tab = t.extract()
                            if extracted_tab:
                                page_tables.append(extracted_tab)
                                tables_found += 1
                except Exception:
                    pass

                headings = []
                try:
                    blocks = page.get_text("blocks")
                    for b in blocks:
                        if len(b) >= 5 and b[4]:
                            block_txt = b[4].strip()
                            if re.match(r'^(Section|\d+(\.\d+)*)\b', block_txt, re.IGNORECASE) and len(block_txt) < 120:
                                headings.append(block_txt)
                except Exception:
                    pass

                section_title = headings[0] if headings else f"Page {page_num}"
                pages.append({
                    "page_number": page_num,
                    "section_title": section_title,
                    "text": page_text,
                    "tables": page_tables,
                    "headings": headings
                })

            doc.close()

            if total_chars < 30:
                raise DocumentParsingError(
                    f"PDF document '{filename}' contains no extractable text ({total_chars} characters detected across {total_pages} pages). "
                    f"This file appears to be a scanned image or empty. Please ensure OCR text is rendered or provide a digital PDF."
                )

            metadata["total_pages"] = total_pages
            metadata["total_characters"] = total_chars
            metadata["tables_detected"] = tables_found
            return pages, metadata
        except DocumentParsingError:
            raise
        except Exception:
            pass  # Fall through to pypdf

    # Native pypdf extraction
    try:
        reader = pypdf.PdfReader(io.BytesIO(content))
        if reader.is_encrypted:
            raise DocumentParsingError(f"PDF document '{filename}' is password-protected or encrypted. Decryption required before analysis.")
        total_pages = len(reader.pages)
        if total_pages == 0:
            raise DocumentParsingError(f"PDF document '{filename}' contains 0 pages.")

        total_chars = 0
        for idx, p in enumerate(reader.pages):
            page_num = idx + 1
            txt = (p.extract_text() or "").strip()
            total_chars += len(txt)
            if txt:
                lines = [l.strip() for l in txt.split("\n") if l.strip()]
                headings = [l for l in lines if re.match(r'^(Section|\d+(\.\d+)*)\b', l, re.IGNORECASE) and len(l) < 100]
                section_title = headings[0] if headings else f"Page {page_num}"
                pages.append({
                    "page_number": page_num,
                    "section_title": section_title,
                    "text": txt,
                    "tables": [],
                    "headings": headings
                })

        if total_chars < 30 or not pages:
            raise DocumentParsingError(
                f"PDF document '{filename}' contains no extractable text ({total_chars} characters detected across {total_pages} pages). "
                f"This file appears to be a scanned image or empty. Please ensure OCR text is rendered or provide a digital PDF."
            )

        metadata["total_pages"] = total_pages
        metadata["total_characters"] = total_chars
        metadata["tables_detected"] = 0
        return pages, metadata
    except DocumentParsingError:
        raise
    except Exception as e:
        raise DocumentParsingError(f"Failed to parse PDF document '{filename}': {str(e)}")


def extract_word_content(content: bytes, filename: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Extracts text, headings, clauses, and tables from Word (.docx / .doc) documents.
    """
    pages: List[Dict[str, Any]] = []
    metadata: Dict[str, Any] = {"format": "Word", "tables_detected": 0}

    # Attempt parsing with python-docx
    try:
        doc = docx.Document(io.BytesIO(content))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        
        extracted_tables = []
        for tbl in doc.tables:
            table_rows = []
            for row in tbl.rows:
                cells = [c.text.strip() for c in row.cells]
                if any(cells):
                    table_rows.append(cells)
            if table_rows:
                extracted_tables.append(table_rows)

        metadata["tables_detected"] = len(extracted_tables)

        if not paragraphs and not extracted_tables:
            raise DocumentParsingError(f"Word document '{filename}' contains no readable paragraphs or tables.")

        # Chunk into logical sections based on headings and paragraph density
        current_section = "Document Preamble"
        current_lines = []
        current_page = 1
        current_headings = []

        for p in doc.paragraphs:
            txt = p.text.strip()
            if not txt:
                continue
            # Check if paragraph is heading style or starts with section numbering
            is_heading = (
                p.style.name.startswith("Heading") or
                re.match(r'^(Section|\d+(\.\d+)*)\b', txt, re.IGNORECASE) or
                (len(txt) < 80 and txt.isupper())
            )
            if is_heading:
                if current_lines:
                    pages.append({
                        "page_number": current_page,
                        "section_title": current_section,
                        "text": "\n".join(current_lines),
                        "tables": [],
                        "headings": current_headings
                    })
                    current_page += 1
                    current_lines = []
                    current_headings = []
                current_section = txt
                current_headings.append(txt)
                current_lines.append(txt)
            else:
                current_lines.append(txt)

        if current_lines:
            pages.append({
                "page_number": current_page,
                "section_title": current_section,
                "text": "\n".join(current_lines),
                "tables": extracted_tables,
                "headings": current_headings
            })

        # Append remaining tables if any
        if not pages and extracted_tables:
            table_str = "\n".join([" | ".join(r) for tbl in extracted_tables for r in tbl])
            pages.append({
                "page_number": 1,
                "section_title": "Specification Tables",
                "text": table_str,
                "tables": extracted_tables,
                "headings": ["Specification Tables"]
            })

        return pages, metadata

    except DocumentParsingError:
        raise
    except Exception:
        # Fallback for Word via zipfile XML extraction
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as z:
                xml_content = z.read("word/document.xml")
                tree = ET.fromstring(xml_content)
                texts = [elem.text for elem in tree.iter() if elem.text and elem.text.strip()]
                if not texts:
                    raise DocumentParsingError(f"Word document '{filename}' contains no readable text inside XML body.")
                full_txt = " ".join(texts)
                pages.append({
                    "page_number": 1,
                    "section_title": "Word Document Content",
                    "text": full_txt,
                    "tables": [],
                    "headings": []
                })
                return pages, metadata
        except DocumentParsingError:
            raise
        except Exception:
            raise DocumentParsingError(f"Word document '{filename}' is corrupted or format is unreadable.")


def extract_document(filename: str, content: bytes) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Universal entry point for parsing specification or input documents.
    Validates format, checks for corruption/encryption/empty files, and returns extracted sections.
    """
    ext = validate_document_format(filename, content)
    if ext == "pdf":
        return extract_pdf_content(content, filename)
    else:
        return extract_word_content(content, filename)


def _extract_table_stream_requirements(pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Detects and parses linear table streams common in pharmaceutical specifications.
    Looks for header sequences (e.g. #, Parameter, Specification, Unit, Method)
    followed by sequentially numbered rows (1, 2, ..., N).
    Stops immediately when a non-specification section (e.g. Status Classification Rules,
    Sampling Frequency, Revision History) begins.
    """
    combined_lines = []
    page_map = []  # line_idx -> page_num
    for p in pages:
        p_num = p.get("page_number", 1)
        p_lines = [l.strip() for l in p.get("text", "").split("\n") if l.strip()]
        for l in p_lines:
            # Expand multi-column lines (separated by tab or 3+ spaces) into individual tokens
            parts = [pt.strip() for pt in re.split(r'\t+|\s{3,}', l) if pt.strip()]
            if len(parts) >= 3 and (parts[0] in ['#', 'S.No', 'Item', 'No.'] or parts[0].isdigit()):
                for pt in parts:
                    combined_lines.append(pt)
                    page_map.append(p_num)
            else:
                combined_lines.append(l)
                page_map.append(p_num)
        # Also include native tables extracted by docx or pdf
        for tbl in p.get("tables", []):
            for row in tbl:
                clean_cells = [c.strip() for c in row if c and c.strip()]
                if clean_cells:
                    for c in clean_cells:
                        combined_lines.append(c)
                        page_map.append(p_num)

    header_idx = None
    for i, l in enumerate(combined_lines):
        if l in ['#', 'S.No.', 'S.No', 'Item', 'Sr. No.', 'No.'] or re.match(r'^(#|S\.No|Sr\.?\s*No\.?)$', l, re.I):
            lookahead = [x.lower() for x in combined_lines[i+1:i+7]]
            if any(term in x for x in lookahead for term in ['param', 'test', 'attribute', 'characteristic']) and \
               any(term in x for x in lookahead for term in ['spec', 'accept', 'limit', 'criteria', 'standard']):
                header_idx = i
                break

    if header_idx is None:
        return []

    # Advance cursor past column header tokens until row '1'
    cur = header_idx + 1
    while cur < len(combined_lines) and combined_lines[cur] != '1':
        if cur - header_idx > 15:
            return []
        cur += 1

    if cur >= len(combined_lines) or combined_lines[cur] != '1':
        return []

    rows = []
    curr_num = 1
    while cur < len(combined_lines):
        if combined_lines[cur] == str(curr_num):
            row_num = combined_lines[cur]
            row_page = page_map[cur] if cur < len(page_map) else 1
            cur += 1
            row_tokens = []
            while cur < len(combined_lines):
                # Stop if next row number
                if combined_lines[cur] == str(curr_num + 1):
                    break
                # Stop if major non-specification section begins
                line_text = combined_lines[cur]
                if re.match(r'^\d+\.\s+[A-Z]', line_text) or re.search(r'^(Status Classification|Sampling Frequency|Revision History|Document History|Sign-off|Approved by|Prepared by|Remarks)', line_text, re.I):
                    break
                row_tokens.append(line_text)
                cur += 1
            if row_tokens:
                rows.append((row_num, row_tokens, row_page))
            curr_num += 1
        else:
            break

    if len(rows) < 2:
        return []

    parsed_reqs = []
    for r_num, tokens, p_num in rows:
        raw_param = tokens[0].strip()
        param = re.sub(r'^[#\d\.\s-]+', '', raw_param).strip() or raw_param
        spec_val = tokens[1].strip() if len(tokens) > 1 else ""
        unit = tokens[2].strip() if len(tokens) > 2 else None
        method = " ".join([t.strip() for t in tokens[3:]]).strip() if len(tokens) > 3 else None

        expected_val, clean_unit, op, uncertain = _extract_criteria_from_text(spec_val, known_unit=unit)
        full_spec_text = f"{param}: {spec_val} {unit or ''}".strip()
        if method:
            full_spec_text += f". Method: {method}"

        parsed_reqs.append({
            "req_code": f"REQ-{int(r_num):03d}",
            "clause_ref": f"Item {r_num}: {param}",
            "parameter": param,
            "spec_text": full_spec_text,
            "expected_value": expected_val,
            "unit": clean_unit or unit,
            "operator": op,
            "location": f"Page {p_num}, Item {r_num}",
            "uncertainty_flag": uncertain,
            "uncertainty_reason": None
        })

    return parsed_reqs


def extract_requirements_from_specification(
    pages: List[Dict[str, Any]],
    spec_filename: str
) -> List[Dict[str, Any]]:
    """
    Parses extracted specification content into structured, traceable SpecRequirements.
    Retains:
    - req_code (e.g. REQ-001)
    - clause_ref (e.g. Section 1.0, Clause 3.2, Table 2)
    - parameter (e.g. Assay, Dissolution Q(45), Storage Condition)
    - spec_text (original exact specification requirement wording)
    - expected_value (e.g. NLT 80%, 98.0 - 102.0%)
    - unit (e.g. %, °C, min, ppm)
    - operator (e.g. NLT, NMT, RANGE, EQUAL, TEXT_MATCH)
    - location (e.g. Page 1, Section 2)
    - uncertainty_flag (bool)
    - uncertainty_reason (str)
    """
    # 1. First priority: Check for streamed tabular acceptance limits
    table_stream_reqs = _extract_table_stream_requirements(pages)
    if table_stream_reqs and len(table_stream_reqs) >= 2:
        return table_stream_reqs

    requirements: List[Dict[str, Any]] = []
    req_counter = 1

    # Common pharmaceutical parameter signatures
    pharma_parameters = [
        ("Description and Appearance", r'\b(description|appearance|visual\s+examination|color|physical\s+form)\b'),
        ("Identification", r'\b(identification|retention\s+time|ir\s+spectrum|hplc\s+id)\b'),
        ("Assay / Potency", r'\b(assay|potency|content\s+of\s+active|active\s+substance\s+content)\b'),
        ("Dissolution", r'\b(dissolution|drug\s+release|release\s+rate|q\(\d+\))\b'),
        ("Uniformity of Dosage Units", r'\b(uniformity\s+of\s+dosage|dosage\s+uniformity|content\s+uniformity|mass\s+variation|weight\s+variation)\b'),
        ("Related Substances / Impurities", r'\b(related\s+substances|organic\s+impurities|individual\s+impurity|total\s+impurities|degradation\s+products)\b'),
        ("Water / Moisture Content", r'\b(water\s+content|moisture\s+content|loss\s+on\s+drying|karl\s+fischer|lod)\b'),
        ("Residual Solvents", r'\b(residual\s+solvents|methanol|ethanol|acetonitrile|acetone|class\s+[123]\s+solvents)\b'),
        ("Microbial Enumeration", r'\b(microbial|tamc|tymc|bioburden|escherichia\s+coli|salmonella|pseudomonas|sterility)\b'),
        ("Bacterial Endotoxins", r'\b(endotoxins?|bacterial\s+endotoxins?|lal\s+test)\b'),
        ("Hardness / Friability", r'\b(hardness|friability|breaking\s+force)\b'),
        ("Disintegration", r'\b(disintegration|disintegration\s+time)\b'),
        ("Particulate Matter", r'\b(particulate\s+matter|sub-visible\s+particles)\b'),
        ("pH Value", r'\b(ph(\s+value)?|acidity|alkalinity)\b'),
        ("Storage Condition", r'\b(storage(\s+conditions?)?|store\s+at|temperature\s+limit|humidity|refrigerat(ed|ion))\b'),
        ("Shelf Life / Retest Period", r'\b(shelf\s+life|retest\s+period|expiry\s+period)\b'),
        ("Packaging & Container Closure", r'\b(packaging|container\s+closure|primary\s+packaging|blister|hdpe\s+bottle)\b')
    ]

    # Non-specification section markers to ignore
    skip_sections = [
        "purpose", "scope", "status classification", "sampling frequency",
        "revision history", "document history", "references", "sign-off",
        "approval", "distribution list", "preamble"
    ]

    for p in pages:
        page_num = p.get("page_number", 1)
        section_title = p.get("section_title", f"Page {page_num}")
        text = p.get("text", "")
        tables = p.get("tables", [])

        # 2. Process structured docx / pdf tables
        for tbl in tables:
            header = tbl[0] if tbl else []
            for row in tbl[1:]:
                row_str = " | ".join([str(c).strip() for c in row if str(c).strip()])
                if not row_str or len(row_str) < 5:
                    continue
                matched_param = None
                for canon_name, pattern in pharma_parameters:
                    if re.search(pattern, row_str, re.IGNORECASE):
                        matched_param = canon_name
                        break
                if not matched_param and len(row) >= 2:
                    matched_param = str(row[0]).strip()[:60]

                if matched_param:
                    spec_text = row_str
                    expected_val, unit, op, uncertain = _extract_criteria_from_text(row_str)
                    
                    requirements.append({
                        "req_code": f"REQ-{req_counter:03d}",
                        "clause_ref": f"{section_title} (Table Entry)",
                        "parameter": matched_param,
                        "spec_text": spec_text,
                        "expected_value": expected_val,
                        "unit": unit,
                        "operator": op,
                        "location": f"Page {page_num}, Table Row",
                        "uncertainty_flag": uncertain,
                        "uncertainty_reason": "Acceptance criteria extracted with potential unit or boundary ambiguity." if uncertain else None
                    })
                    req_counter += 1

        # 3. Process numbered clauses in page text
        lines = [line.strip() for line in text.split("\n") if line.strip()]
        curr_clause = ""
        curr_lines = []

        for line in lines:
            line_lower = line.lower()
            # Skip informational section headers
            if any(s in line_lower for s in skip_sections) and len(line) < 80:
                continue

            # Check for clause header: e.g. "Section 1.0 Compression Force: ...", "Clause 2.1 ..."
            clause_match = re.match(r'^(?:Section|Clause|Item)\s+(\d+(?:\.\d+)*)\b[:\.\s-]*(.*)', line, re.IGNORECASE)
            if not clause_match:
                # Match "1.0 Parameter" only when followed by letter, avoiding ranges like "12.0 - 16.0"
                clause_match = re.match(r'^(\d+\.\d+)\s+([A-Za-z].*)', line)

            if clause_match:
                if curr_lines:
                    clause_text = "\n".join(curr_lines)
                    _add_requirement_from_clause(
                        requirements,
                        req_counter,
                        curr_clause or section_title,
                        clause_text,
                        page_num,
                        pharma_parameters
                    )
                    req_counter = len(requirements) + 1
                    curr_lines = []
                curr_clause = line[:80]
                curr_lines.append(line)
            else:
                curr_lines.append(line)

        if curr_lines:
            clause_text = "\n".join(curr_lines)
            _add_requirement_from_clause(
                requirements,
                req_counter,
                curr_clause or section_title,
                clause_text,
                page_num,
                pharma_parameters
            )
            req_counter = len(requirements) + 1

    # Fallback: if document had plain unstructured text and 0 requirements were detected
    if not requirements and pages:
        combined_text = "\n\n".join([p["text"] for p in pages])
        paragraphs = [p.strip() for p in combined_text.split("\n\n") if len(p.strip()) > 20]
        for idx, para in enumerate(paragraphs[:20]):
            matched_param = None
            for canon_name, pattern in pharma_parameters:
                if re.search(pattern, para, re.IGNORECASE):
                    matched_param = canon_name
                    break
            if matched_param:
                expected_val, unit, op, uncertain = _extract_criteria_from_text(para)
                requirements.append({
                    "req_code": f"REQ-{len(requirements)+1:03d}",
                    "clause_ref": f"Clause {len(requirements)+1}",
                    "parameter": matched_param,
                    "spec_text": para[:300],
                    "expected_value": expected_val,
                    "unit": unit,
                    "operator": op,
                    "location": f"Paragraph {idx+1}",
                    "uncertainty_flag": uncertain,
                    "uncertainty_reason": "Extracted from narrative paragraph without explicit clause header."
                })

    return requirements


def _add_requirement_from_clause(
    requirements: List[Dict[str, Any]],
    counter: int,
    clause_ref: str,
    clause_text: str,
    page_num: int,
    pharma_parameters: List[Tuple[str, str]]
):
    """Inspects a single clause block and appends requirement if relevant."""
    if len(clause_text) < 10:
        return

    # Check if clause is purely informational / document header preamble
    first_line = clause_text.split("\n")[0].strip()
    if re.search(r'\b(document no|version|supersedes|effective date|prepared by|approved by|stage)\b', first_line, re.I):
        return
    if re.search(r'\b(monograph|general notice|table of contents|preamble)\b', first_line, re.I) and not re.search(r':\s*\d', first_line):
        return
    if "specification" in first_line.lower() and not re.search(r':\s*\d', first_line):
        return

    # Determine parameter name
    matched_param = None
    # If the clause explicitly names a parameter before a colon, preserve that exact name
    if ":" in first_line:
        pre_colon = first_line.split(":")[0].strip()
        # Strip clause prefix like "Section 1.0 "
        clean_param = re.sub(r'^(?:(?:Section|Clause|Item)\s+)?(?:\d+(?:\.\d+)*)?[:\.\s-]*', '', pre_colon, flags=re.I).strip()
        if len(clean_param) >= 3 and not re.search(r'^\d', clean_param):
            matched_param = clean_param

    if not matched_param:
        for canon_name, pattern in pharma_parameters:
            if re.search(pattern, clause_text, re.IGNORECASE):
                matched_param = canon_name
                break

    if not matched_param:
        clean_line = re.sub(r'^(?:(?:Section|Clause|Item)\s+)?(?:\d+(?:\.\d+)*)?[:\.\s-]*', '', first_line, flags=re.I).strip()
        if (
            len(clean_line) < 60 and not clean_line.startswith("Table") and not re.search(r'^\d', clean_line)
            and (re.search(r'\b(test|limit|standard|criteria|specification|assay|conforms?|complies?)\b', clause_text, re.I) or re.search(r'[\d<>]', clause_text))
        ):
            matched_param = clean_line

    if matched_param:
        expected_val, unit, op, uncertain = _extract_criteria_from_text(clause_text)
        requirements.append({
            "req_code": f"REQ-{len(requirements)+1:03d}",
            "clause_ref": clause_ref,
            "parameter": matched_param,
            "spec_text": clause_text[:400],
            "expected_value": expected_val,
            "unit": unit,
            "operator": op,
            "location": f"Page {page_num}",
            "uncertainty_flag": uncertain,
            "uncertainty_reason": "Requirement contains complex narrative; manual review advised." if uncertain else None
        })


def _extract_criteria_from_text(text: str, known_unit: Optional[str] = None) -> Tuple[Optional[str], Optional[str], Optional[str], bool]:
    """
    Extracts expected numerical limits, ranges, operators, and units from requirement text.
    Returns (expected_value, unit, operator, is_uncertain)
    """
    unit = known_unit
    operator = "EQUAL"
    expected_value = None
    is_uncertain = False

    # Check unit if not already known
    if not unit:
        if re.search(r'%\s*rsd\b', text, re.IGNORECASE):
            unit = "% RSD"
        elif "%" in text or "percent" in text.lower():
            unit = "%"
        elif re.search(r'\b(°C|deg\s*C|degrees?\s*celsius)\b', text, re.IGNORECASE):
            unit = "°C"
        elif re.search(r'\b(deg|degrees?)\b', text, re.IGNORECASE):
            unit = "deg"
        elif re.search(r'\b(ppm)\b', text, re.IGNORECASE):
            unit = "ppm"
        elif re.search(r'\b(mg|g|kg|mcg|µg)\b', text):
            unit = re.search(r'\b(mg|g|kg|mcg|µg)\b', text).group(0)
        elif re.search(r'\b(kN|N)\b', text, re.IGNORECASE):
            unit = re.search(r'\b(kN|N)\b', text, re.IGNORECASE).group(0)
        elif re.search(r'\b(mm|cm)\b', text, re.IGNORECASE):
            unit = re.search(r'\b(mm|cm)\b', text, re.IGNORECASE).group(0)
        elif re.search(r'\b(min|minutes|hours|hrs|days|months)\b', text, re.IGNORECASE):
            unit = re.search(r'\b(min|minutes|hours|hrs|days|months)\b', text, re.IGNORECASE).group(0)
        elif re.search(r'\b(cfu\/g|cfu\/ml)\b', text, re.IGNORECASE):
            unit = "CFU/g"

    u_suffix = f" {unit}" if unit else ""

    # Check "between X and Y" (supports negative values, e.g. "Between -5.0 deg and -6.5 deg" or "between 20 deg C to 25 deg C")
    between_match = re.search(r'\bbetween\s+([-+]?\d+(?:\.\d+)?)\s*(?:deg\s*c|°c|[a-z%°/])*\s*(?:and|to|-)\s*([-+]?\d+(?:\.\d+)?)', text, re.IGNORECASE)
    if between_match:
        val1, val2 = between_match.group(1), between_match.group(2)
        expected_value = f"{val1} - {val2}{u_suffix}".strip()
        operator = "RANGE"
        return expected_value, unit, operator, is_uncertain

    # Check range like "98.0% - 102.0%" or "12.0 - 16.0" or "570 - 630"
    range_match = re.search(r'(?:^|[^.\d])([-+]?\d+(?:\.\d+)?)\s*(?:[a-zA-Z%°/]*)\s*(?:-|to|–)\s*([-+]?\d+(?:\.\d+)?)', text)
    if range_match:
        val1, val2 = range_match.group(1), range_match.group(2)
        expected_value = f"{val1} - {val2}{u_suffix}".strip()
        operator = "RANGE"
        return expected_value, unit, operator, is_uncertain

    # Check NMT / Less than: e.g. "< 1.0", "< 2.0 % RSD", "NMT 15", "<= 0.5"
    nmt_match = re.search(r'(?:\b(?:NMT|not\s+more\s+than|<=|≤)|<)\s*(\d+(?:\.\d+)?)', text, re.IGNORECASE)
    if nmt_match:
        val = nmt_match.group(1)
        prefix = "<" if "<" in nmt_match.group(0) else "NMT"
        expected_value = f"{prefix} {val}{u_suffix}".strip()
        operator = "NMT"
        return expected_value, unit, operator, is_uncertain

    # Check NLT / Greater than: e.g. "> 95.0", "NLT 80", ">= 75"
    nlt_match = re.search(r'(?:\b(?:NLT|not\s+less\s+than|>=|≥)|>)\s*(\d+(?:\.\d+)?)', text, re.IGNORECASE)
    if nlt_match:
        val = nlt_match.group(1)
        prefix = ">" if ">" in nlt_match.group(0) else "NLT"
        expected_value = f"{prefix} {val}{u_suffix}".strip()
        operator = "NLT"
        return expected_value, unit, operator, is_uncertain

    # Check textual acceptance criteria
    if re.search(r'\b(conforms?|comports?|complies?|must\s+comply|absence\s+of|negative)\b', text, re.IGNORECASE):
        expected_value = "Must Comply / Conform"
        operator = "TEXT_MATCH"
        return expected_value, unit, operator, False

    # If no explicit limit was identified but text has requirements
    first_sentence = re.split(r'\.\s+', text)[0].strip()
    if len(first_sentence) < 100:
        expected_value = f"{first_sentence}{u_suffix}".strip()
        is_uncertain = True
    else:
        expected_value = "Refer to specification text"
        is_uncertain = True

    return expected_value, unit, operator, is_uncertain

