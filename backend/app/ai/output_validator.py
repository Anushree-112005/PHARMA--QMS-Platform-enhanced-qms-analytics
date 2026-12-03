import json
import logging
from typing import Dict, Any, Tuple
from pydantic import ValidationError
from backend.app.ai.schemas.common import RawLLMOutput

logger = logging.getLogger("pharma_ai.output_validator")

class OutputValidator:
    """
    Validates model JSON against Pydantic schema contracts.
    Enforces regulatory integrity without silently fabricating missing findings.
    """

    @classmethod
    def validate_raw_json(cls, raw_data: Any) -> Tuple[RawLLMOutput, str, list[str]]:
        """
        Validates raw dictionary/JSON into RawLLMOutput.
        Returns:
            parsed_output: RawLLMOutput instance
            validation_status: "PASSED", "PARTIALLY_VALIDATED", or "REJECTED"
            validation_issues: List of detected schema issues
        """
        issues = []
        if not isinstance(raw_data, dict):
            issues.append(f"Expected JSON object/dict, but received {type(raw_data).__name__}.")
            fallback = RawLLMOutput(
                summary="Model failed to produce a structured JSON object.",
                limitations=issues
            )
            return fallback, "REJECTED", issues

        try:
            validated = RawLLMOutput.model_validate(raw_data)
            return validated, "PASSED", []
        except ValidationError as e:
            logger.warning("Pydantic validation warning on LLM output: %s", str(e))
            for err in e.errors():
                loc = ".".join(str(l) for l in err.get("loc", []))
                issues.append(f"Field '{loc}': {err.get('msg', 'validation error')}")

            # Extract what fields are valid without inventing data
            safe_summary = str(raw_data.get("summary", "Summary incomplete or unparseable."))
            safe_missing = [str(m) for m in raw_data.get("missing_information", []) if isinstance(m, str)]
            safe_reviews = [str(r) for r in raw_data.get("recommended_reviews", []) if isinstance(r, str)]
            safe_limits = [str(l) for l in raw_data.get("limitations", []) if isinstance(l, str)] + issues

            fallback = RawLLMOutput(
                summary=safe_summary,
                observations=[],
                risk_signals=[],
                missing_information=safe_missing,
                recommended_reviews=safe_reviews,
                limitations=safe_limits
            )
            return fallback, "PARTIALLY_VALIDATED", issues

output_validator = OutputValidator()

