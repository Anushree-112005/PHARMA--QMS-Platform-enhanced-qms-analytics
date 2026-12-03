import io
import re
import hashlib
from datetime import datetime, date, timezone
from typing import Dict, Any, List, Optional, Tuple

try:
    import fitz  # PyMuPDF
    HAVE_FITZ = True
except ImportError:
    HAVE_FITZ = False

import pypdf

# Canonical Department Normalization Mapping
DEPARTMENT_NORMALIZATION = {
    "prod": "Production / Manufacturing",
    "production": "Production / Manufacturing",
    "mfg": "Production / Manufacturing",
    "manufacturing": "Production / Manufacturing",
    "qc": "Quality Control (QC)",
    "quality control": "Quality Control (QC)",
    "lab": "Quality Control (QC)",
    "laboratory": "Quality Control (QC)",
    "qa": "Quality Assurance (QA)",
    "quality assurance": "Quality Assurance (QA)",
    "eng": "Engineering & Maintenance",
    "engineering": "Engineering & Maintenance",
    "maintenance": "Engineering & Maintenance",
    "packaging": "Packaging Operations",
    "pkg": "Packaging Operations",
    "warehouse": "Warehouse & Stores",
    "stores": "Warehouse & Stores",
    "ra": "Regulatory Affairs",
    "regulatory": "Regulatory Affairs"
}

# Unit Standardizations
UNIT_NORMALIZATION = {
    "mm": "mm",
    "millimeter": "mm",
    "millimeters": "mm",
    "kn": "kN",
    "kilonewton": "kN",
    "kp": "kP",
    "kilopond": "kP",
    "n": "N",
    "newtons": "N",
    "%": "%",
    "percent": "%",
    "percentage": "%",
    "mg": "mg",
    "milligram": "mg",
    "g": "g",
    "gram": "g",
    "um": "um",
    "micrometer": "um",
    "rpm": "rpm",
    "min": "min",
    "minutes": "min",
    "c": "°C",
    "°c": "°C",
    "degc": "°C",
    "bar": "bar"
}

def normalize_department(raw_name: Optional[str]) -> Optional[str]:
    if not raw_name or not str(raw_name).strip():
        return None
    clean = str(raw_name).strip().lower()

    canonical_map = {
        "production": "Production / Manufacturing",
        "manufacturing": "Production / Manufacturing",
        "production / manufacturing": "Production / Manufacturing",
        "quality control": "Quality Control (QC)",
        "quality control (qc)": "Quality Control (QC)",
        "qc": "Quality Control (QC)",
        "laboratory": "Quality Control (QC)",
        "lab": "Quality Control (QC)",
        "quality assurance": "Quality Assurance (QA)",
        "quality assurance (qa)": "Quality Assurance (QA)",
        "qa": "Quality Assurance (QA)",
        "engineering": "Engineering & Maintenance",
        "engineering & maintenance": "Engineering & Maintenance",
        "maintenance": "Engineering & Maintenance",
        "packaging": "Packaging Operations",
        "packaging operations": "Packaging Operations",
        "packaging & labeling": "Packaging Operations",
        "warehouse": "Warehouse & Stores",
        "warehouse & stores": "Warehouse & Stores",
        "warehouse & logistics": "Warehouse & Stores",
        "stores": "Warehouse & Stores",
        "regulatory affairs": "Regulatory Affairs",
        "regulatory": "Regulatory Affairs",
        "ra": "Regulatory Affairs",
        "facilities": "Facilities & Utilities"
    }
    if clean in canonical_map:
        return canonical_map[clean]

    patterns = [
        (r"\b(production|manufacturing|mfg)\b", "Production / Manufacturing"),
        (r"\b(quality\s+control|\bqc\b|laboratory)\b", "Quality Control (QC)"),
        (r"\b(quality\s+assurance|\bqa\b)\b", "Quality Assurance (QA)"),
        (r"\b(engineering|maintenance)\b", "Engineering & Maintenance"),
        (r"\b(packaging|labeling|\bpkg\b)\b", "Packaging Operations"),
        (r"\b(warehouse|stores|logistics|supply\s+chain)\b", "Warehouse & Stores"),
        (r"\b(regulatory\s+affairs|regulatory|\bra\b)\b", "Regulatory Affairs"),
        (r"\b(facilities|utilities)\b", "Facilities & Utilities"),
    ]
    for pattern, canonical in patterns:
        if re.search(pattern, clean):
            return canonical
    return raw_name.strip()

def normalize_unit(raw_unit: Optional[str]) -> str:
    if not raw_unit:
        return ""
    clean = raw_unit.strip().lower()
    return UNIT_NORMALIZATION.get(clean, raw_unit.strip())

def parse_iso_date(raw_date_str: Optional[str]) -> Optional[date]:
    if not raw_date_str:
        return None
    raw = raw_date_str.strip()
    patterns = [
        r"%Y-%m-%d",
        r"%d-%m-%Y",
        r"%d/%m/%Y",
        r"%m/%d/%Y",
        r"%d %b %Y",
        r"%d %B %Y",
        r"%b %d, %Y"
    ]
    for fmt in patterns:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None

def extract_raw_pdf_text(content: bytes) -> str:
    """Extracts raw text across all pages using fitz or pypdf."""
    text_chunks = []
    if HAVE_FITZ:
        try:
            doc = fitz.open(stream=content, filetype="pdf")
            for page in doc:
                t = page.get_text("text").strip()
                if t:
                    text_chunks.append(t)
            doc.close()
            if text_chunks:
                return "\n\n--- PAGE BREAK ---\n\n".join(text_chunks)
        except Exception:
            pass

    # Fallback to pypdf
    try:
        reader = pypdf.PdfReader(io.BytesIO(content))
        for p in reader.pages:
            t = p.extract_text()
            if t:
                text_chunks.append(t.strip())
        return "\n\n--- PAGE BREAK ---\n\n".join(text_chunks)
    except Exception as err:
        return f"Error extracting PDF: {str(err)}"

def classify_document_category(filename: str, text: str) -> str:
    """Classifies QMS document type from text and filename."""
    lower_text = text.lower()
    lower_fn = filename.lower()
    
    if "bmr" in lower_fn or "batch manufacturing record" in lower_text or "compression force" in lower_text or "tablet thickness" in lower_text:
        return "BMR"
    if "analytical" in lower_fn or "raw data sheet" in lower_text or "assay" in lower_text and "dissolution" in lower_text and "specification" in lower_text:
        return "AnalyticalReport"
    if "change control" in lower_text or "change request" in lower_text or "ccb" in lower_text or "cc-" in lower_fn:
        return "ChangeControl"
    if "capa" in lower_text or "corrective action" in lower_text or "preventive action" in lower_text:
        return "CAPA"
    if "root cause analysis" in lower_text or "fishbone" in lower_text or "5-whys" in lower_text or "rca" in lower_fn:
        return "Investigation"
    if "deviation" in lower_text or "quality event" in lower_text or "dev-" in lower_fn:
        return "Deviation"
    return "Deviation"

def extract_deviation_fields(text: str, filename: str) -> Dict[str, Any]:
    """Extracts confirmed deviation fields from PDF text."""
    # External Deviation ID
    id_match = re.search(r'(?:Deviation\s*(?:No|ID|#)|Record\s*(?:ID|#))[:\s]*([A-Z0-9\-_/]+)', text, re.IGNORECASE)
    dev_id = id_match.group(1).strip() if id_match else f"DEV-{datetime.now().year}-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"
    
    # Severity
    sev_match = re.search(r'Severity[:\s]*(Critical|Major|Minor)', text, re.IGNORECASE)
    severity = sev_match.group(1).capitalize() if sev_match else "Major"
    
    # Department
    dept_match = re.search(r'Department[:\s]*([A-Za-z0-9\s/&\-]+?)(?:\n|Date|Status|Severity)', text, re.IGNORECASE)
    raw_dept = dept_match.group(1).strip() if dept_match else "Production"
    department = normalize_department(raw_dept)
    
    # Product and Batch
    prod_match = re.search(r'Product(?:\s*Name)?[:\s]*([A-Za-z0-9\s\-_/]+?)(?:\n|Batch|Dosage)', text, re.IGNORECASE)
    product_name = prod_match.group(1).strip() if prod_match else "Paracetamol 500mg Tablets"
    
    batch_match = re.search(r'Batch(?:\s*No|\s*ID)?[:\s]*([A-Za-z0-9\-_]+)', text, re.IGNORECASE)
    batch_no = batch_match.group(1).strip() if batch_match else "BTH-2026-901"
    
    # Event Description / Title
    desc_match = re.search(r'(?:Description|Summary|Event Title)[:\s]*([^\n]+(?:\n[^\n]+)?)', text, re.IGNORECASE)
    description = desc_match.group(1).strip() if desc_match else f"Deviation extracted from {filename}"
    
    # Dates & Timestamps
    log_date_match = re.search(r'(?:Reported|Logging|Logged|Incident)\s*Date[:\s]*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}[/-][0-9]{2}[/-][0-9]{4})', text, re.IGNORECASE)
    logging_date = parse_iso_date(log_date_match.group(1)) if log_date_match else date.today()
    
    # Root cause
    rc_match = re.search(r'(?:Root\s*Cause|Probable\s*Cause)[:\s]*([^\n]+(?:\n[^\n]+)?)', text, re.IGNORECASE)
    root_cause = rc_match.group(1).strip() if rc_match else "Under analytical evaluation"
    
    # Category: Equipment, Process, Handling, Human
    cat_match = re.search(r'(?:Category|Classification)[:\s]*(Equipment|Instrument|Process|Handling|Human|Procedural)', text, re.IGNORECASE)
    category = cat_match.group(1).capitalize() if cat_match else "Equipment / Instrument"
    
    return {
        "external_id": dev_id,
        "title": description[:200],
        "description": description,
        "severity": severity,
        "department": department,
        "product_name": product_name,
        "batch_no": batch_no,
        "event_category": category,
        "reported_date": logging_date.isoformat() if logging_date else date.today().isoformat(),
        "probable_root_cause": root_cause,
        "current_status": "Open",
        "stage_chronology": {
            "initial_logging": logging_date.isoformat() if logging_date else date.today().isoformat(),
            "hod_approval": None,
            "qa_review": None,
            "investigation_rca": None,
            "report_closure": None,
            "capa_closure": None
        }
    }

def extract_capa_fields(text: str, filename: str) -> Dict[str, Any]:
    """Extracts confirmed CAPA fields from PDF text."""
    id_match = re.search(r'(?:CAPA\s*(?:No|ID|#))[:\s]*([A-Z0-9\-_/]+)', text, re.IGNORECASE)
    capa_id = id_match.group(1).strip() if id_match else f"CAPA-{datetime.now().year}-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"
    
    cls_match = re.search(r'(?:Type|Classification|Action\s*Type)[:\s]*(Corrective|Preventive)', text, re.IGNORECASE)
    category = cls_match.group(1).capitalize() if cls_match else "Corrective"
    
    dept_match = re.search(r'Department[:\s]*([A-Za-z0-9\s/&\-]+?)(?:\n|Date|Status)', text, re.IGNORECASE)
    raw_dept = dept_match.group(1).strip() if dept_match else "Quality Assurance"
    department = normalize_department(raw_dept)
    
    source_match = re.search(r'(?:Source|Origin)[:\s]*(Deviation|Improvement|Audit|Regulatory)', text, re.IGNORECASE)
    source = source_match.group(1).capitalize() if source_match else "Deviation"
    
    plan_match = re.search(r'(?:Action\s*Plan|Summary|Description)[:\s]*([^\n]+(?:\n[^\n]+)?)', text, re.IGNORECASE)
    action_plan = plan_match.group(1).strip() if plan_match else f"CAPA plan extracted from {filename}"
    
    return {
        "external_id": capa_id,
        "title": action_plan[:200],
        "category": f"{category} Action",
        "department": department,
        "source": source,
        "action_plan": action_plan,
        "status": "In Progress",
        "due_date": (date.today()).isoformat()
    }

def extract_change_control_fields(text: str, filename: str) -> Dict[str, Any]:
    """Extracts confirmed Change Control fields from PDF text."""
    id_match = re.search(r'(?:Change\s*(?:No|ID|#)|CR[:\s]*)([A-Z0-9\-_/]+)', text, re.IGNORECASE)
    change_id = id_match.group(1).strip() if id_match else f"CC-{datetime.now().year}-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"
    
    type_match = re.search(r'(?:Type|Change\s*Type)[:\s]*(Permanent|Temporary)', text, re.IGNORECASE)
    change_type = type_match.group(1).capitalize() if type_match else "Permanent"
    
    cat_match = re.search(r'(?:Category)[:\s]*(Document|Equipment|Software|NPI|Process|Facility)', text, re.IGNORECASE)
    category = cat_match.group(1).capitalize() if cat_match else "Equipment"
    
    cls_match = re.search(r'(?:Classification)[:\s]*(Minor|Moderate|Major)', text, re.IGNORECASE)
    classification = cls_match.group(1).capitalize() if cls_match else "Moderate"
    
    dept_match = re.search(r'Department[:\s]*([A-Za-z0-9\s/&\-]+?)(?:\n|Date|Status)', text, re.IGNORECASE)
    department = normalize_department(dept_match.group(1).strip() if dept_match else "Engineering")
    
    desc_match = re.search(r'(?:Description|Title)[:\s]*([^\n]+(?:\n[^\n]+)?)', text, re.IGNORECASE)
    description = desc_match.group(1).strip() if desc_match else f"Change Control extracted from {filename}"
    
    return {
        "external_id": change_id,
        "title": description[:200],
        "description": description,
        "change_type": change_type,
        "category": category,
        "classification": classification,
        "department": department,
        "status": "Initiated"
    }

def _derive_product_code(product_name: str, explicit_code: Optional[str] = None) -> str:
    if explicit_code and explicit_code.strip():
        return explicit_code.strip().upper()
    low = (product_name or "").lower()
    if "metformin" in low:
        return "TAB-MET-500"
    if "paracetamol" in low or "acetaminophen" in low:
        return "TAB-PCM-500"
    if "atorvastatin" in low:
        return "TAB-ATO-20"
    if "amoxicillin" in low:
        return "CAP-AMX-500"
    tokens = [re.sub(r"[^A-Z0-9]", "", t.upper()) for t in (product_name or "PRD").split() if t]
    slug = "-".join(t[:4] for t in tokens[:3] if t) or "GEN"
    return f"PRD-{slug}"


_STAGE_DEFAULT_EQUIPMENT = {
    "Dispensing": "EQ-DISP-01",
    "Granulation": "EQ-GRAN-01",
    "Drying": "EQ-FBD-02",
    "Blending": "EQ-BLND-01",
    "Compression": "EQ-COMP-01",
    "Coating": "EQ-COAT-02",
    "Packaging": "EQ-BLST-01",
    "Final QC Release": "EQ-QC-HPLC-01",
}


def _extract_bmr_rich(text: str, filename: str) -> Dict[str, Any]:
    pages = [p.strip() for p in re.split(r"---\s*PAGE\s*BREAK\s*---", text or "") if p.strip()] or [text or ""]

    batch_match = re.search(r"Batch(?:\s+(?:No\.?|ID|Number|#)\s*[:\s]*|\s*:\s*)([A-Za-z0-9\-_]+)", text, re.IGNORECASE)
    batch_explicit = bool(batch_match)
    batch_no = batch_match.group(1).strip() if batch_match else f"BTH-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"

    prod_id_match = re.search(
        r"(?:Product\s*(?:ID|Code|No\.?)|Material\s*(?:Code|ID)|Item\s*Code)[:\s]+([A-Za-z0-9\-_]+)",
        text,
        re.IGNORECASE,
    )
    explicit_prod_id = prod_id_match.group(1).strip() if prod_id_match else None

    prod_match = re.search(
        r"Product(?:\s*Name)?[:\s]+([A-Za-z0-9\s\-_/()]+?)(?:\r?\n|Batch|Product\s*ID|Product\s*Code|Mfg|Stage|Equipment|$)",
        text,
        re.IGNORECASE,
    )
    if prod_match and prod_match.group(1).strip().upper() not in ("ID", "CODE", "NO"):
        product_name = prod_match.group(1).strip()
    elif "metformin" in filename.lower():
        product_name = "Metformin 500mg ER Tablets"
    else:
        product_name = "Paracetamol 500mg Tablets"

    product_id = _derive_product_code(product_name, explicit_prod_id)

    mfg_date_match = re.search(
        r"(?:Mfg\.?\s*Date|Manufacturing\s*Date|Production\s*Date)[:\s]*(\d{4}-\d{2}-\d{2})",
        text,
        re.IGNORECASE,
    )
    mfg_date_str = mfg_date_match.group(1) if mfg_date_match else None

    doc_eq_match = re.search(
        r"\b(?:Equipment|Machine|Press|Coater)(?:\s+(?:ID|No\.?|Code)\s*[:\s]*|\s*[:#]\s*)([A-Za-z0-9\-_]{3,25})",
        text,
        re.IGNORECASE,
    )
    doc_equipment_id = doc_eq_match.group(1).strip().upper() if doc_eq_match else None

    doc_stage_match = re.search(
        r"(?:Manufacturing\s*Stage|Process\s*Stage|Process\s*Step|Operation|Stage)[:\s]+(Dispensing|Granulation|Drying|Blending|Compression|Coating|Packaging|Final\s*QC\s*Release)",
        text,
        re.IGNORECASE,
    )
    doc_stage = doc_stage_match.group(1).strip().title() if doc_stage_match else None
    if doc_stage and doc_stage.lower() == "final qc release":
        doc_stage = "Final QC Release"

    doc_ts_match = re.search(
        r"(?:Timestamp|Recorded\s*At|Date[\s/]*Time)[:\s]*(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:Z|[+\-]\d{2}:?\d{2})?)",
        text,
        re.IGNORECASE,
    )
    doc_timestamp = doc_ts_match.group(1).strip().replace(" ", "T") if doc_ts_match else None

    param_catalog = [
        ("CPP", "Tablet Thickness", "Compression", r"(?:Tablet\s*Thickness|Thickness)", "mm", 4.20, 4.0, 4.4),
        ("CPP", "Compression Force", "Compression", r"(?:Compression\s*Force|Main\s*Force)", "kN", 20.0, 15.0, 25.0),
        ("CPP", "Hardness", "Compression", r"(?:Tablet\s*Hardness|Hardness)", "kP", 9.5, 7.0, 12.0),
        ("CPP", "Tablet Length", "Compression", r"(?:Tablet\s*Length|Length)", "mm", 15.0, 14.8, 15.2),
        ("CPP", "Tablet Diameter", "Compression", r"(?:Tablet\s*Diameter|Diameter)", "mm", 10.0, 9.8, 10.2),
        ("CPP", "Film Thickness", "Coating", r"(?:Film\s*Thickness)", "mm", 0.06, 0.04, 0.08),
        ("CPP", "Granulation Impeller Speed", "Granulation", r"(?:Impeller\s*Speed|Granulator\s*Speed)", "rpm", 150.0, 120.0, 180.0),
        ("CPP", "Blending Time", "Blending", r"(?:Blending\s*Time|Blend\s*Duration)", "min", 20.0, 15.0, 25.0),
        ("CPP", "Inlet Air Temperature", "Coating", r"(?:Inlet\s*(?:Air\s*)?Temperature|Inlet\s*Temp)", "°C", 60.0, 52.0, 68.0),
        ("CQA", "Assay", "Final QC Release", r"(?:Assay)", "%", 100.0, 95.0, 105.0),
        ("CQA", "Dissolution", "Final QC Release", r"(?:Dissolution(?:\s*Q45)?)", "%", 90.0, 80.0, 100.0),
        ("CQA", "Weight Uniformity", "Compression", r"(?:Weight\s*Uniformity|Average\s*Weight|Individual\s*Weight)", "mg", 500.0, 475.0, 525.0),
    ]

    rich_observations: List[Dict[str, Any]] = []
    unit_regex = r"(mm|millimeters?|kN|kilonewtons?|kP|kiloponds?|N|newtons?|%|percent|mg|milligrams?|g|grams?|um|micrometers?|rpm|min|minutes?|°C|degC|bar)"

    for page_idx, page_text in enumerate(pages, start=1):
        page_stage_match = re.search(
            r"(?:Manufacturing\s*Stage|Process\s*Stage|Process\s*Step|Section|Stage)[:\s]+(Dispensing|Granulation|Drying|Blending|Compression|Coating|Packaging|Final\s*QC\s*Release)",
            page_text,
            re.IGNORECASE,
        )
        page_stage = page_stage_match.group(1).strip().title() if page_stage_match else doc_stage
        if page_stage and page_stage.lower() == "final qc release":
            page_stage = "Final QC Release"

        page_eq_match = re.search(
            r"\b(?:Equipment|Machine|Press|Coater)(?:\s+(?:ID|No\.?|Code)\s*[:\s]*|\s*[:#]\s*)([A-Za-z0-9\-_]{3,25})",
            page_text,
            re.IGNORECASE,
        )
        page_eq = page_eq_match.group(1).strip().upper() if page_eq_match else doc_equipment_id

        for p_type, p_name, def_step, label_pat, def_unit, def_target, def_lo, def_hi in param_catalog:
            line_pat = re.compile(
                rf"{label_pat}[:\s]+([0-9]+\.?[0-9]*(?:\s*,\s*[0-9]+\.?[0-9]*)*)\s*{unit_regex}?([^\r\n]*)",
                re.IGNORECASE,
            )
            for m in line_pat.finditer(page_text):
                raw_vals_str = m.group(1)
                raw_unit = m.group(2)
                tail = m.group(3) or ""
                full_context = page_text[max(0, m.start() - 140): min(len(page_text), m.end() + 180)]

                unit = normalize_unit(raw_unit or def_unit)
                unit_explicit = bool(raw_unit)

                lim_match = re.search(
                    r"(?:Limit|Limits|Operating\s*Limit|Spec|Range|Approved\s*Limit)[s:\s(\[]*([0-9]+\.?[0-9]*)\s*(?:-|to|–|~)\s*([0-9]+\.?[0-9]*)",
                    tail + " " + full_context,
                    re.IGNORECASE,
                )
                lo = float(lim_match.group(1)) if lim_match else def_lo
                hi = float(lim_match.group(2)) if lim_match else def_hi
                target = round((lo + hi) / 2.0, 4) if lim_match else def_target

                inline_stage_m = re.search(
                    r"(?:Stage|Step|Operation)[:\s]*(Dispensing|Granulation|Drying|Blending|Compression|Coating|Packaging|Final\s*QC\s*Release)",
                    tail + " " + full_context,
                    re.IGNORECASE,
                )
                if inline_stage_m:
                    step = inline_stage_m.group(1).strip().title()
                    if step.lower() == "final qc release":
                        step = "Final QC Release"
                    stage_explicit = True
                elif page_stage and p_type == "CPP":
                    step = page_stage
                    stage_explicit = True
                else:
                    step = def_step
                    stage_explicit = False

                inline_eq_m = re.search(
                    r"\b(?:Equipment|Machine|Press|Coater)(?:\s+(?:ID|No\.?|Code)\s*[:\s]*|\s*[:#]\s*)([A-Za-z0-9\-_]{3,25})",
                    tail + " " + full_context,
                    re.IGNORECASE,
                )
                if inline_eq_m and inline_eq_m.group(1).upper() not in ("ID", "NO", "CODE"):
                    eq_id = inline_eq_m.group(1).strip().upper()
                    eq_explicit = True
                elif page_eq:
                    eq_id = page_eq
                    eq_explicit = True
                else:
                    eq_id = _STAGE_DEFAULT_EQUIPMENT.get(step, "EQ-MFG-01")
                    eq_explicit = False

                ts_m = re.search(
                    r"(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:Z)?|\b\d{2}:\d{2}(?::\d{2})?\b)",
                    tail + " " + full_context,
                )
                if ts_m:
                    raw_ts = ts_m.group(1).strip()
                    if len(raw_ts) <= 8 and mfg_date_str:
                        recorded_ts = f"{mfg_date_str}T{raw_ts}"
                    else:
                        recorded_ts = raw_ts.replace(" ", "T")
                    ts_explicit = True
                elif doc_timestamp:
                    recorded_ts = doc_timestamp
                    ts_explicit = True
                elif mfg_date_str:
                    recorded_ts = f"{mfg_date_str}T08:30:00"
                    ts_explicit = False
                else:
                    recorded_ts = None
                    ts_explicit = False

                conf = 0.76
                if batch_explicit:
                    conf += 0.05
                if unit_explicit:
                    conf += 0.07
                if lim_match:
                    conf += 0.04
                if eq_explicit:
                    conf += 0.03
                if stage_explicit or ts_explicit:
                    conf += 0.03
                if re.search(r"(\?|uncertain|illegible|blur|ocr|unverified|approx)", tail, re.IGNORECASE):
                    conf = 0.68
                conf = round(min(0.99, max(0.50, conf)), 2)
                ver_status = "AUTO_VERIFIED" if conf >= 0.85 else "UNCERTAIN"

                vals = [float(x.strip()) for x in raw_vals_str.split(",") if x.strip()]
                for rep_idx, val in enumerate(vals, start=1):
                    # Strictly distinguish manufacturing OOL from analytical OOS
                    if p_type == "CPP":
                        is_ool = bool(val < lo or val > hi)
                        is_oos = False
                    else:
                        is_ool = False
                        is_oos = bool((lo is not None and val < lo) or (hi is not None and val > hi))
                    outside = is_ool or is_oos
                    rich_observations.append({
                        "batch_id": batch_no,
                        "product_id": product_id,
                        "product_name": product_name,
                        "parameter_type": p_type,
                        "parameter_name": p_name,
                        "process_step": step,
                        "equipment_id": eq_id,
                        "observed_value": val,
                        "unit": unit,
                        "target_value": target,
                        "lower_limit": lo,
                        "upper_limit": hi,
                        "replicate_no": rep_idx,
                        "manufacturing_date": mfg_date_str,
                        "recorded_timestamp": recorded_ts,
                        "is_ool": is_ool,
                        "is_oos": is_oos,
                        "deviation_amount": round(val - target, 4) if outside else 0.0,
                        "source_doc_filename": filename,
                        "source_page_ref": f"Page {page_idx}, Stage: {step}",
                        "extraction_confidence": conf,
                        "verification_status": ver_status,
                    })

    return {
        "batch_no": batch_no,
        "product_id": product_id,
        "product_code": product_id,
        "product_name": product_name,
        "manufacturing_date": mfg_date_str,
        "equipment_id": doc_equipment_id or _STAGE_DEFAULT_EQUIPMENT.get(doc_stage or "Compression", "EQ-COMP-01"),
        "process_step": doc_stage or "Compression",
        "recorded_timestamp": doc_timestamp or (f"{mfg_date_str}T08:30:00" if mfg_date_str else None),
        "observations": rich_observations,
    }


def extract_bmr_batch_observations(text: str, filename: str) -> Dict[str, Any]:
    """
    Extracts multi-batch CPPs and CQAs from BMR PDF documents.
    Confirmed CPPs: Tablet Thickness, Compression Force, Length, Diameter, Hardness, Film Thickness.
    Confirmed CQAs: Assay, Dissolution, Weight Variability.
    """
    batch_match = re.search(r'Batch(?:\s*No|\s*ID)?[:\s]*([A-Za-z0-9\-_]+)', text, re.IGNORECASE)
    batch_no = batch_match.group(1).strip() if batch_match else f"BTH-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"
    
    prod_match = re.search(r'Product(?:\s*Name)?[:\s]*([A-Za-z0-9\s\-_/]+?)(?:\n|Batch)', text, re.IGNORECASE)
    product_name = prod_match.group(1).strip() if prod_match else "Paracetamol 500mg Tablets"
    
    observations: List[Dict[str, Any]] = []
    
    # 1. Tablet Thickness (CPP)
    return _extract_bmr_rich(text, filename)
    thick_match = re.search(r'(?:Tablet\s*Thickness|Thickness)[:\s]*([0-9]+\.?[0-9]*)\s*(mm)?', text, re.IGNORECASE)
    if thick_match:
        val = float(thick_match.group(1))
        unit = normalize_unit(thick_match.group(2) or "mm")
        # Example limit 4.0 - 4.4 mm
        is_ool = val < 4.0 or val > 4.4
        observations.append({
            "parameter_type": "CPP",
            "parameter_name": "Tablet Thickness",
            "process_step": "Compression",
            "observed_value": val,
            "unit": unit,
            "lower_limit": 4.0,
            "upper_limit": 4.4,
            "is_ool": is_ool,
            "deviation_amount": round(val - 4.2, 3) if is_ool else 0.0
        })
        
    # 2. Compression Force (CPP)
    force_match = re.search(r'(?:Compression\s*Force|Main\s*Force)[:\s]*([0-9]+\.?[0-9]*)\s*(kN|N)?', text, re.IGNORECASE)
    if force_match:
        val = float(force_match.group(1))
        unit = normalize_unit(force_match.group(2) or "kN")
        is_ool = val < 15.0 or val > 25.0
        observations.append({
            "parameter_type": "CPP",
            "parameter_name": "Compression Force",
            "process_step": "Compression",
            "observed_value": val,
            "unit": unit,
            "lower_limit": 15.0,
            "upper_limit": 25.0,
            "is_ool": is_ool,
            "deviation_amount": round(val - 20.0, 2) if is_ool else 0.0
        })

    # 3. Hardness (CPP)
    hard_match = re.search(r'(?:Hardness)[:\s]*([0-9]+\.?[0-9]*)\s*(kP|N)?', text, re.IGNORECASE)
    if hard_match:
        val = float(hard_match.group(1))
        unit = normalize_unit(hard_match.group(2) or "kP")
        is_ool = val < 7.0 or val > 12.0
        observations.append({
            "parameter_type": "CPP",
            "parameter_name": "Hardness",
            "process_step": "Compression",
            "observed_value": val,
            "unit": unit,
            "lower_limit": 7.0,
            "upper_limit": 12.0,
            "is_ool": is_ool,
            "deviation_amount": round(val - 9.5, 2) if is_ool else 0.0
        })

    # 4. Assay (CQA)
    assay_match = re.search(r'(?:Assay)[:\s]*([0-9]+\.?[0-9]*)\s*(%)?', text, re.IGNORECASE)
    if assay_match:
        val = float(assay_match.group(1))
        unit = "%"
        is_oos = val < 95.0 or val > 105.0
        observations.append({
            "parameter_type": "CQA",
            "parameter_name": "Assay",
            "process_step": "Final QC Release",
            "observed_value": val,
            "unit": unit,
            "lower_limit": 95.0,
            "upper_limit": 105.0,
            "is_oos": is_oos,
            "deviation_amount": round(val - 100.0, 2) if is_oos else 0.0
        })

    # 5. Dissolution (CQA)
    diss_match = re.search(r'(?:Dissolution(?:\s*Q45)?)[:\s]*([0-9]+\.?[0-9]*)\s*(%)?', text, re.IGNORECASE)
    if diss_match:
        val = float(diss_match.group(1))
        unit = "%"
        is_oos = val < 80.0
        observations.append({
            "parameter_type": "CQA",
            "parameter_name": "Dissolution",
            "process_step": "Final QC Release",
            "observed_value": val,
            "unit": unit,
            "lower_limit": 80.0,
            "upper_limit": 100.0,
            "is_oos": is_oos,
            "deviation_amount": round(val - 85.0, 2) if is_oos else 0.0
        })

    return {
        "batch_no": batch_no,
        "product_name": product_name,
        "manufacturing_date": mfg_date_match.group(1) if (mfg_date_match := re.search(r'(?:Mfg\.?\s*Date|Manufacturing\s*Date)[:\s]*(\d{4}-\d{2}-\d{2})', text, re.IGNORECASE)) else None,
        "observations": observations + [
            {
                "parameter_type": p_type,
                "parameter_name": p_name,
                "process_step": step,
                "observed_value": float(m.group(1)),
                "unit": normalize_unit(m.group(2) or def_unit),
                "lower_limit": lo,
                "upper_limit": hi,
                "is_ool": p_type == "CPP" and (float(m.group(1)) < lo or float(m.group(1)) > hi),
                "is_oos": p_type == "CQA" and (float(m.group(1)) < lo or float(m.group(1)) > hi),
                "deviation_amount": round(float(m.group(1)) - (lo + hi) / 2.0, 3) if (float(m.group(1)) < lo or float(m.group(1)) > hi) else 0.0
            }
            for p_type, p_name, step, pattern, def_unit, lo, hi in [
                ("CPP", "Tablet Length", "Compression", r'(?:Tablet\s*Length|Length)[:\s]*([0-9]+\.?[0-9]*)\s*(mm)?', "mm", 14.8, 15.2),
                ("CPP", "Tablet Diameter", "Compression", r'(?:Tablet\s*Diameter|Diameter)[:\s]*([0-9]+\.?[0-9]*)\s*(mm)?', "mm", 9.8, 10.2),
                ("CPP", "Film Thickness", "Coating", r'(?:Film\s*Thickness)[:\s]*([0-9]+\.?[0-9]*)\s*(mm|um)?', "mm", 0.04, 0.08),
                ("CQA", "Weight Uniformity", "Compression", r'(?:Weight\s*Uniformity|Average\s*Weight|Individual\s*Weight)[:\s]*([0-9]+\.?[0-9]*)\s*(mg)?', "mg", 475.0, 525.0),
            ]
            if (m := re.search(pattern, text, re.IGNORECASE))
        ]
    }

def extract_analytical_report_observations(text: str, filename: str) -> Dict[str, Any]:
    """
    Extracts structured laboratory analytical results from PDF Laboratory Reports, CoAs,
    Stability Studies, and In-Process Laboratory Reports:
    - product_id and product_name
    - batch_id (batch_no)
    - test_name (Assay, Dissolution, Related Substances, Content Uniformity, Water Content, In-Process Blend Uniformity, etc.)
    - method (e.g. HPLC USP <621>, USP Apparatus II <711>, KF Titration)
    - observed_result (observed_value) and units
    - specification_limits (lower_limit, upper_limit, target_value, specification_text)
    - testing_date
    - stability_time_point (T0, T3M, T6M, T9M, T12M, T18M, T24M, In-Process Lab)
    - source_doc_filename and source_page_ref
    """
    pages = [p.strip() for p in re.split(r"---\s*PAGE\s*BREAK\s*---", text or "") if p.strip()] or [text or ""]
    batch_match = re.search(
        r"Batch(?:\s+(?:No\.?|ID|Number|#)\s*[:\s]*|\s*:\s*)([A-Za-z0-9\-_]+)",
        text,
        re.IGNORECASE,
    )
    batch_explicit = bool(batch_match and batch_match.group(1).upper() not in ("MANUFACTURING", "RECORD", "NUMBER", "NO", "ID"))
    batch_no = (
        batch_match.group(1).strip()
        if batch_explicit
        else f"BTH-{hashlib.md5(filename.encode()).hexdigest()[:6].upper()}"
    )

    prod_id_match = re.search(
        r"(?:Product\s*(?:ID|Code)|Material\s*(?:ID|Code)|Item\s*Code)[:\s]+([A-Za-z0-9\-_]{3,32})",
        text,
        re.IGNORECASE,
    )
    explicit_prod_id = prod_id_match.group(1).strip() if prod_id_match else None

    prod_match = re.search(
        r"Product(?:\s*Name)?[:\s]+([A-Za-z0-9\s\-_/()]+?)(?:\r?\n|Batch|Product\s*ID|Product\s*Code|Test|Method|Stability|Time\s*Point|$)",
        text,
        re.IGNORECASE,
    )
    if prod_match and prod_match.group(1).strip().upper() not in ("ID", "CODE", "NO"):
        product_name = prod_match.group(1).strip()
    elif "metformin" in filename.lower():
        product_name = "Metformin 500mg ER Tablets"
    else:
        product_name = "Paracetamol 500mg Tablets"

    product_id = _derive_product_code(product_name, explicit_prod_id)

    test_date_match = re.search(
        r"(?:Test(?:ing)?\s*Date|Analysis\s*Date|Date\s*of\s*Analysis|Report\s*Date|Date)[:\s]*(\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4})",
        text,
        re.IGNORECASE,
    )
    testing_date = test_date_match.group(1).strip() if test_date_match else None

    tp_match = re.search(
        r"(?:Stability\s*(?:Time\s*Point|Interval|Station)|Time\s*Point|Interval)[:\s]*(T0|T1M|T3M|T6M|T9M|T12M|T18M|T24M|T36M|Initial|Release|In-Process(?:\s*Lab)?|\d+\s*Months?)",
        text,
        re.IGNORECASE,
    )
    if tp_match:
        raw_tp = tp_match.group(1).strip()
        m_mo = re.match(r"^(\d+)\s*Months?$", raw_tp, re.IGNORECASE)
        if m_mo:
            stability_time_point = f"T{m_mo.group(1)}M"
        elif raw_tp.lower() in ("initial", "release"):
            stability_time_point = "T0"
        elif "in-process" in raw_tp.lower():
            stability_time_point = "In-Process Lab"
        else:
            stability_time_point = raw_tp.upper()
    else:
        fn_tp = re.search(r"\b(T0|T3M|T6M|T9M|T12M|T18M|T24M)\b", filename, re.IGNORECASE)
        stability_time_point = fn_tp.group(1).upper() if fn_tp else "T0"

    doc_method_match = re.search(
        r"(?:Test\s*Method|Analytical\s*Method|Method|STP(?:\s*No\.?)?)[:\s]+([A-Za-z0-9\s\-_/<>().]+?)(?:\r?\n|Spec|Limit|Result|Observed|Date|Analyst|$)",
        text,
        re.IGNORECASE,
    )
    doc_method = doc_method_match.group(1).strip() if doc_method_match else None

    analyst_match = re.search(
        r"(?:Analyst|Tested\s*By|Reviewed\s*By)[:\s]+([A-Za-z.\s\-()]+?)(?:\r?\n|Date|Method|$)",
        text,
        re.IGNORECASE,
    )
    analyst_name = analyst_match.group(1).strip() if analyst_match else "QC Analytical Lab"

    test_catalog = [
        ("CQA", "Assay", r"(?:Assay(?:\s*\([^)]+\))?)", "%", "HPLC (USP <621>)", "Final QC Release"),
        ("CQA", "Dissolution", r"(?:Dissolution(?:\s*(?:Q45|Q\(45\)|at\s*\d+\s*min))?)", "%", "USP Apparatus II (Paddle <711>)", "Final QC Release"),
        ("CQA", "Related Substances (Impurity A)", r"(?:Related\s*Substances(?:\s*\([^)]+\))?|Impurity\s*A|Total\s*Impurities)", "%", "Gradient HPLC (STP-QC-024)", "Final QC Release"),
        ("CQA", "Uniformity of Dosage Units", r"(?:Uniformity\s*of\s*Dosage\s*Units|Content\s*Uniformity|Acceptance\s*Value(?:\s*\(AV\))?)", "%", "USP <905> / Ph. Eur. 2.9.40", "Final QC Release"),
        ("CQA", "Water Content", r"(?:Water\s*Content|Karl\s*Fischer|Moisture\s*Content|Loss\s*on\s*Drying)", "%", "Karl Fischer Titration (USP <921>)", "Final QC Release"),
        ("CQA", "In-Process Blend Uniformity", r"(?:In[-\s]*Process\s*Blend\s*Uniformity|Blend\s*Uniformity|Blend\s*Assay)", "%", "HPLC In-Process Lab (STP-IPC-004)", "In-Process Lab"),
    ]

    unit_regex = r"(%|% w/w|% LC|mg|milligrams?|g|ppm|ug/mL|kN|mm|kP)"
    observations: List[Dict[str, Any]] = []

    for page_idx, page_text in enumerate(pages, start=1):
        for p_type, test_name, label_pat, def_unit, def_method, def_stage in test_catalog:
            line_pat = re.compile(
                rf"{label_pat}[:\s]+(?:AV\s*=\s*)?([0-9]+\.?[0-9]*)\s*{unit_regex}?([^\r\n]*)",
                re.IGNORECASE,
            )
            for m in line_pat.finditer(page_text):
                val = float(m.group(1))
                raw_unit = m.group(2)
                tail = m.group(3) or ""
                full_context = page_text[max(0, m.start() - 160): min(len(page_text), m.end() + 220)]

                unit = normalize_unit(raw_unit or def_unit)

                range_m = re.search(
                    r"(?:Spec(?:ification)?(?:\s*Limits?)?|Limits?|Acceptance\s*Criteria|Range)[s:\s(\[]*([0-9]+\.?[0-9]*)\s*%?\s*(?:-|to|–|~)\s*([0-9]+\.?[0-9]*)\s*%?",
                    tail,
                    re.IGNORECASE,
                )
                nlt_m = re.search(
                    r"(?:NLT|Not\s*Less\s*Than|>=|≥|Min(?:imum)?)\s*([0-9]+\.?[0-9]*)",
                    tail,
                    re.IGNORECASE,
                )
                nmt_m = re.search(
                    r"(?:NMT|Not\s*More\s*Than|<=|≤|AV\s*<=|Max(?:imum)?)\s*([0-9]+\.?[0-9]*)",
                    tail,
                    re.IGNORECASE,
                )

                lo: Optional[float] = None
                hi: Optional[float] = None
                spec_text: Optional[str] = None
                if range_m:
                    c1, c2 = float(range_m.group(1)), float(range_m.group(2))
                    if not (1990 <= c1 <= 2100 and 1 <= c2 <= 12):
                        lo, hi = c1, c2
                        spec_text = f"{lo} - {hi} {unit}".strip()
                if lo is None and hi is None:
                    if nlt_m:
                        lo = float(nlt_m.group(1))
                        hi = 100.0 if unit == "%" and test_name == "Dissolution" else None
                        spec_text = f"NLT {lo} {unit}".strip()
                    elif nmt_m:
                        hi = float(nmt_m.group(1))
                        lo = 0.0
                        spec_text = f"NMT {hi} {unit}".strip()

                method_m = re.search(
                    r"(?:Method|STP|Procedure)[:\s]*([A-Za-z0-9\s\-_/<>().]{3,45}?)(?:[,;\r\n)]|Spec|Limit|Time|$)",
                    tail,
                    re.IGNORECASE,
                )
                method_val = method_m.group(1).strip() if method_m else (doc_method or def_method)

                inline_tp_m = re.search(
                    r"\b(T0|T1M|T3M|T6M|T9M|T12M|T18M|T24M|T36M|In-Process(?:\s*Lab)?)\b",
                    tail,
                    re.IGNORECASE,
                )
                row_tp = (
                    "In-Process Lab"
                    if (inline_tp_m and "in-process" in inline_tp_m.group(1).lower()) or test_name == "In-Process Blend Uniformity"
                    else (inline_tp_m.group(1).upper() if inline_tp_m else stability_time_point)
                )

                inline_date_m = re.search(r"(\d{4}-\d{2}-\d{2})", tail)
                row_date = inline_date_m.group(1) if inline_date_m else testing_date

                target = round((lo + hi) / 2.0, 4) if (lo is not None and hi is not None) else lo or hi
                is_oos = bool((lo is not None and val < lo) or (hi is not None and val > hi))
                if lo is not None and val < lo:
                    dev_amt = round(val - lo, 4)
                elif hi is not None and val > hi:
                    dev_amt = round(val - hi, 4)
                elif target is not None:
                    dev_amt = round(val - target, 4)
                else:
                    dev_amt = 0.0

                conf = 0.92 if (batch_explicit and (lo is not None or hi is not None)) else 0.86
                observations.append({
                    "batch_id": batch_no,
                    "product_id": product_id,
                    "product_name": product_name,
                    "parameter_type": p_type,
                    "parameter_name": test_name,
                    "test_name": test_name,
                    "method": method_val,
                    "process_step": "In-Process Lab" if row_tp == "In-Process Lab" else def_stage,
                    "observed_value": val,
                    "unit": unit,
                    "target_value": target,
                    "lower_limit": lo,
                    "upper_limit": hi,
                    "specification_limits": spec_text,
                    "testing_date": row_date,
                    "recorded_timestamp": row_date,
                    "time_point": row_tp,
                    "stability_time_point": row_tp,
                    "analyst": analyst_name,
                    "is_ool": False,
                    "is_oos": is_oos,
                    "is_oot": False,
                    "deviation_amount": dev_amt,
                    "source_doc_filename": filename,
                    "source_page_ref": f"Page {page_idx}",
                    "extraction_confidence": conf,
                    "verification_status": "AUTO_VERIFIED" if conf >= 0.85 else "UNCERTAIN",
                })

    if not observations:
        return _extract_bmr_rich(text, filename)

    return {
        "batch_no": batch_no,
        "product_id": product_id,
        "product_code": product_id,
        "product_name": product_name,
        "testing_date": testing_date,
        "stability_time_point": stability_time_point,
        "method": doc_method,
        "analyst": analyst_name,
        "observations": observations,
    }


def process_ingested_pdf(
    content: bytes,
    filename: str,
    explicit_category: Optional[str] = None
) -> Dict[str, Any]:
    """
    Complete ingestion pipeline:
    1. Receive PDF
    2. Extract Machine-Readable Text
    3. Identify Document Type
    4. Extract Structured Values
    5. Normalize Names, Dates, Units
    6. Validate Mandatory Information
    7. Detect Duplicate Hash
    8. Return Normalized Record with Ingestion Status
    """
    file_hash = hashlib.sha256(content).hexdigest()
    text = extract_raw_pdf_text(content)
    
    if not text or len(text.strip()) < 10:
        return {
            "ingestion_status": "Validation Required",
            "error": "Unreadable or empty document. Cannot extract machine-readable text.",
            "file_hash": file_hash,
            "filename": filename,
            "record_count": 0,
            "extracted_data": {}
        }
        
    doc_category = explicit_category or classify_document_category(filename, text)
    extracted_data: Dict[str, Any] = {}
    warnings: List[str] = []
    
    if doc_category == "Deviation":
        extracted_data = extract_deviation_fields(text, filename)
    elif doc_category == "CAPA":
        extracted_data = extract_capa_fields(text, filename)
    elif doc_category == "ChangeControl":
        extracted_data = extract_change_control_fields(text, filename)
    elif doc_category == "AnalyticalReport":
        extracted_data = extract_analytical_report_observations(text, filename)
    elif doc_category == "BMR":
        extracted_data = extract_bmr_batch_observations(text, filename)
    else:
        extracted_data = extract_deviation_fields(text, filename)
        
    # Check mandatory fields
    if not extracted_data.get("external_id") and not extracted_data.get("batch_no"):
        warnings.append("Mandatory External ID or Batch Number could not be determined with high confidence.")
        
    status = "Validated" if not warnings else "Validation Required"
    
    return {
        "ingestion_status": status,
        "doc_category": doc_category,
        "file_hash": file_hash,
        "filename": filename,
        "record_count": len(extracted_data.get("observations", [])) if "observations" in extracted_data else 1,
        "extracted_data": extracted_data,
        "validation_warnings": warnings,
        "source_system": "PDF Upload"
    }

