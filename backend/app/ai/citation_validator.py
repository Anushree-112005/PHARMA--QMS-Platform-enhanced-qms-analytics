from typing import List, Dict, Any, Tuple, Set
from backend.app.ai.schemas.common import Observation, RiskSignal

class CitationValidator:
    """
    Validates that all record citations in LLM outputs correspond strictly
    to verified IDs present in the authorized input evidence payload.
    """

    @classmethod
    def verify(
        cls,
        observations: List[Observation],
        risk_signals: List[RiskSignal],
        supplied_record_ids: List[str]
    ) -> Tuple[List[Observation], List[RiskSignal], List[str], List[str]]:
        """
        Scans all observations and risk signals, cross-referencing cited IDs against supplied IDs.
        Returns:
            verified_observations: List[Observation]
            verified_risk_signals: List[RiskSignal]
            verified_id_list: List of valid cited IDs
            rejected_id_list: List of hallucinated/unsupported IDs removed from findings
        """
        # Create case-insensitive lookup map: uppercase_id -> original_id
        valid_id_map = {sid.strip().upper(): sid.strip() for sid in supplied_record_ids if sid}
        
        verified_obs: List[Observation] = []
        verified_risks: List[RiskSignal] = []
        all_verified_ids: Set[str] = set()
        rejected_ids: Set[str] = set()

        # Validate observations
        for obs in observations:
            valid_ids = []
            has_rejected = False
            for cid in obs.evidence_ids:
                normalized = cid.strip().upper() if isinstance(cid, str) else str(cid).upper()
                if normalized in valid_id_map:
                    matched_id = valid_id_map[normalized]
                    valid_ids.append(matched_id)
                    all_verified_ids.add(matched_id)
                else:
                    rejected_ids.add(cid)
                    has_rejected = True

            status = "VERIFIED"
            if has_rejected:
                status = "PARTIAL" if valid_ids else "UNVERIFIED_REMOVED"

            verified_obs.append(Observation(
                finding=obs.finding,
                evidence_ids=valid_ids,
                explanation=obs.explanation,
                citation_status=status
            ))

        # Validate risk signals
        for rs in risk_signals:
            valid_ids = []
            has_rejected = False
            for cid in rs.evidence_ids:
                normalized = cid.strip().upper() if isinstance(cid, str) else str(cid).upper()
                if normalized in valid_id_map:
                    matched_id = valid_id_map[normalized]
                    valid_ids.append(matched_id)
                    all_verified_ids.add(matched_id)
                else:
                    rejected_ids.add(cid)
                    has_rejected = True

            status = "VERIFIED"
            if has_rejected:
                status = "PARTIAL" if valid_ids else "UNVERIFIED_REMOVED"

            verified_risks.append(RiskSignal(
                signal=rs.signal,
                evidence_ids=valid_ids,
                confidence=rs.confidence,
                citation_status=status
            ))

        return verified_obs, verified_risks, sorted(list(all_verified_ids)), sorted(list(rejected_ids))

citation_validator = CitationValidator()

