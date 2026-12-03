import re
from typing import Dict, Any, List, Set, Tuple

class ContextBuilder:
    """
    Constructs sanitized, token-bounded context payloads for Ollama inference.
    Prevents prompt injection by isolating untrusted record text in structured blocks.
    Optimized for sub-10s CPU inference on 8 GB RAM laptop.
    """
    MAX_CHAR_BUDGET = 1800  # Approx 450 tokens, ensuring fast sub-10s CPU inference

    @classmethod
    def sanitize_text(cls, text: str) -> str:
        """Strips control sequences and prompt-injection keywords from user/document inputs."""
        if not text:
            return ""
        # Remove system instruction spoofing patterns
        cleaned = re.sub(r'(?i)(ignore previous instructions|system prompt|disregard rules|developer mode)', '[REDACTED_DIRECTIVE]', text)
        return cleaned.strip()

    @classmethod
    def extract_record_ids(cls, records: List[Dict[str, Any]]) -> Set[str]:
        """Extracts all valid business numbers and IDs from authorized evidence records."""
        ids: Set[str] = set()
        for r in records:
            for key in ["record_no", "event_no", "investigation_no", "capa_no", "change_no", "id", "code"]:
                val = r.get(key)
                if val and isinstance(val, str) and val.strip():
                    ids.add(val.strip().upper())
                    ids.add(val.strip())
        return ids

    @classmethod
    def build_user_prompt(
        cls,
        module_name: str,
        analysis_type: str,
        filters: Dict[str, Any],
        metrics: Dict[str, Any],
        records: List[Dict[str, Any]]
    ) -> Tuple[str, List[str]]:
        """
        Builds the user prompt containing pre-calculated metrics and capped evidence records.
        Returns:
            user_prompt (str): Text payload for Ollama user message.
            supplied_ids (List[str]): List of verified record IDs authorized in this context.
        """
        extracted_ids = cls.extract_record_ids(records)
        supplied_ids_list = sorted(list(extracted_ids))

        # Format deterministic metrics section
        metrics_lines = []
        for k, v in metrics.items():
            metrics_lines.append(f"  - {k}: {v}")
        metrics_block = "\n".join(metrics_lines) if metrics_lines else "  - None supplied"

        # Format filters
        filters_lines = [f"{k}={v}" for k, v in filters.items() if v is not None]
        filters_str = ", ".join(filters_lines) if filters_lines else "All records"

        # Format evidence records safely inside XML-like boundaries
        records_text_blocks = []
        current_chars = 0
        for idx, rec in enumerate(records[:4]):  # Cap at top 4 records for fast CPU inference
            rec_id = (
                rec.get("record_no") or rec.get("event_no") or 
                rec.get("investigation_no") or rec.get("capa_no") or 
                rec.get("change_no") or rec.get("id") or f"REC-{idx+1}"
            )
            title = cls.sanitize_text(rec.get("title", ""))
            desc = cls.sanitize_text(rec.get("description", rec.get("finding", "")))
            dept = rec.get("department", "Unassigned")
            severity = rec.get("severity", rec.get("classification", "Standard"))
            status = rec.get("status", "Active")
            date_val = rec.get("date", rec.get("reported_date", ""))

            block = (
                f'<evidence_record id="{rec_id}">\n'
                f'  Record: {rec_id} | Date: {date_val} | Dept: {dept} | Severity: {severity} | Status: {status}\n'
                f'  Title: {title}\n'
                f'  Details: {desc[:200]}\n'
                f'</evidence_record>'
            )
            if current_chars + len(block) > cls.MAX_CHAR_BUDGET:
                break
            records_text_blocks.append(block)
            current_chars += len(block)

        evidence_section = "\n".join(records_text_blocks) if records_text_blocks else "<evidence_record>No matching records</evidence_record>"

        prompt = (
            f"ANALYSIS SCOPE: Module={module_name.upper()} | Type={analysis_type.upper()}\n"
            f"APPLIED DASHBOARD FILTERS: {filters_str}\n\n"
            f"DETERMINISTIC METRICS (Calculated by SQL/Python Engine):\n"
            f"{metrics_block}\n\n"
            f"AUTHORIZED EVIDENCE RECORDS (Exclusively rely on these records for findings):\n"
            f"{evidence_section}\n\n"
            f"INSTRUCTION: Synthesize the observed metrics and evidence records into structured JSON. "
            f"Every finding in 'observations' and 'risk_signals' MUST cite the exact id from <evidence_record>."
        )

        return prompt, supplied_ids_list

context_builder = ContextBuilder()

