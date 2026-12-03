"""
Robust Unicode & Pharmaceutical Text Normalizer.

Safely handles:
- Temperature and degree symbols (°, ℃, deg C)
- Micro symbols (µ, \u00b5, \u03bc)
- Minus and dash variations (−, –, —, -)
- Comparison operators (≤, ≥, <, >, NMT, NLT)
- Non-breaking spaces and artifact encoding characters (\ufffd, null bytes)
- Preservation of decimal precision and compound units (e.g. mg/mL, °C, ppm, CFU/g)
"""
import re
import unicodedata
from typing import Optional


def normalize_pharma_text(text: Optional[str]) -> str:
    """
    Cleans and standardizes text extracted from OCR, PDFs, Word, and Excel documents
    without destructive replacements.
    """
    if not text:
        return ""

    # 1. Remove null bytes and explicit unicode replacement artifacts
    cleaned = text.replace("\x00", "").replace("\u0000", "")
    
    # 2. Standardize common replacement characters (\ufffd -> ° if next to C/F, else empty)
    cleaned = re.sub(r"\ufffd\s*([CF])\b", r"°\1", cleaned)
    cleaned = cleaned.replace("\ufffd", " ")

    # 3. Unicode compatibility decomposition/composition (NFKC)
    # This standardizes ligatures (fi -> fi) and fullwidth characters while keeping standard glyphs
    cleaned = unicodedata.normalize("NFKC", cleaned)

    # 4. Standardize degree signs
    cleaned = re.sub(r"\bdeg(?:ree)?s?\s*([CF])\b", r"°\1", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"℃", r"°C", cleaned)
    cleaned = re.sub(r"℉", r"°F", cleaned)

    # 5. Standardize micro symbol to standard Greek mu 'µ' (\u00b5)
    cleaned = re.sub(r"[\u03bc\u00b5]", "µ", cleaned)

    # 6. Standardize comparison and mathematical dashes
    cleaned = re.sub(r"[−–—]", "-", cleaned)
    cleaned = re.sub(r"≤", "<=", cleaned)
    cleaned = re.sub(r"≥", ">=", cleaned)
    cleaned = re.sub(r"±", "+/-", cleaned)

    # 7. Normalize multi-whitespace while preserving linebreaks for structure
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in cleaned.splitlines()]
    return "\n".join(lines).strip()


def extract_numerical_tokens(text: str) -> list[dict]:
    """
    Extracts numerical expressions with their immediate preceding operators and subsequent units.
    Example: 'Store below 25 °C' -> [{'value': '25', 'operator': 'below', 'unit': '°c'}]
    """
    norm = normalize_pharma_text(text)
    pattern = re.compile(
        r"(?:(not\s+more\s+than|not\s+less\s+than|below|above|between|nmt|nlt|<=|>=|<|>|\+/-)\s*)?"
        r"(\d+(?:\.\d+)?)"
        r"(?:\s*(?:to|-)\s*(\d+(?:\.\d+)?))?"
        r"(?:\s*([°a-zA-Zµ/%]+))?",
        re.IGNORECASE,
    )
    results = []
    for m in pattern.finditer(norm):
        op, val1, val2, unit = m.groups()
        if not val1:
            continue
        results.append({
            "operator": op.strip() if op else None,
            "value": val1,
            "range_high": val2 if val2 else None,
            "unit": unit.strip().lower() if unit else None,
            "span": m.span(),
        })
    return results
