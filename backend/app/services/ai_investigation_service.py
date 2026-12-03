from datetime import datetime, timezone
from typing import Dict, Any, List, Optional


VALID_ROOT_CAUSE_STATUSES = (
    "Suspected",
    "Under Investigation",
    "Hypothesis Tested",
    "Root Cause Proposed",
    "Root Cause Verified",
    "Inconclusive",
    "Closed",
)


class AIInvestigationEngine:
    """
    Interactive AI Investigation and Root Cause Analysis (RCA) Engine.
    Powers source-based understanding, 6M categorization, adaptive multi-branch 5-Why questioning,
    contradiction/sufficiency detection, and practical hypothesis testing recommendations.
    Maintains strict human oversight: AI suggests candidate pathways and checks,
    while only authorized human reviewers can verify root causes or approve/close CAPAs.
    """

    @staticmethod
    def generate_source_understanding(
        source_type: str,
        record_id: Optional[str],
        title: str,
        description: str,
        product: Optional[str] = None,
        batch: Optional[str] = None,
        observed_value: Optional[float] = None,
        limit_or_spec: Optional[str] = None,
        retrieved_evidence: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Builds source-grounded incident synthesis and identifies missing evidence
        without fabricating missing data or automatically declaring a root cause.
        """
        src_norm = (source_type or "Manual").strip()
        return {
            "source_type": src_norm,
            "record_id": record_id or "INCIDENT-MANUAL-REF",
            "title": title,
            "product_name": product or "Not specified in source record",
            "batch_no": batch or "Not specified in source record",
            "observed_finding": description,
            "metric_context": (
                f"Observed: {observed_value} vs Limit/Spec: {limit_or_spec}"
                if observed_value is not None
                else "Descriptive qualitative or multi-parameter anomaly"
            ),
            "retrieved_evidence_count": len(retrieved_evidence or []),
            "initial_potential_issue_areas": [
                "Process parameter setting consistency and recipe interlocks",
                "Equipment calibration history and mechanical tooling wear",
                "Raw material lot-to-lot physical/chemical variability",
                "Analytical instrument repeatability and system suitability",
                "Procedural adherence and shift handover controls",
            ],
            "missing_source_information": [
                "Room HVAC relative humidity and differential pressure trend during batch window",
                "Side-by-side raw material Certificate of Analysis (CoA) moisture/PSD comparison",
                "Preventive maintenance & calibration log verification for primary equipment/instrument",
            ],
            "governance_note": (
                "AI synthesis highlights candidate causal areas and missing evidence only; "
                "it does not automatically declare a root cause."
            ),
        }

    @staticmethod
    def generate_6m_suggestions(
        issue_description: str,
        product: Optional[str] = None,
        batch: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Generates 6M Ishikawa categorization candidates across all 6 categories:
        Man, Machine, Material, Method, Measurement, and Milieu (Environment).
        Explains AI reasoning and missing evidence for each category without declaring a root cause.
        """
        desc_lower = (issue_description or "").lower()
        is_analytical = any(k in desc_lower for k in ("oos", "oot", "assay", "dissolution", "hplc", "impurity"))

        # 1. Machine
        machine_issue = (
            "HPLC pump pressure ripple, injector seal wear, or UV detector lamp energy drift affecting peak integration."
            if is_analytical and "compression" not in desc_lower and "hardness" not in desc_lower
            else "Rotary press punch guide wear, feeder frame clearance drift, or main compression hydraulic fluctuation."
        )
        suggestions = [
            {
                "category": "Machine",
                "suspected_issue": machine_issue,
                "supporting_evidence": "Parameter shift or excursion localized to a specific equipment station / analytical sequence.",
                "contradicting_evidence": "Pre-run system suitability / daily zero-point check met nominal acceptance tolerance.",
                "confidence_explanation": (
                    "AI Reasoning: Mechanical clearance or instrument component wear frequently produces gradual or mid-run drift "
                    "even when initial setup checks pass."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Inspect last 90-day preventive maintenance log, feeler-gauge feeder clearance record, "
                    "and post-run equipment status log."
                ),
                "human_status": "PROPOSED",
            },
            {
                "category": "Material",
                "suspected_issue": (
                    "Active pharmaceutical ingredient (API) or excipient lot-to-lot variation in particle size distribution (d50) "
                    "or loss on drying (LOD / moisture content)."
                ),
                "supporting_evidence": "Input material lot transition occurred prior to the affected batch campaign.",
                "contradicting_evidence": "Incoming vendor Certificate of Analysis (CoA) complied with release specification limits.",
                "confidence_explanation": (
                    "AI Reasoning: Within-spec shifts in granule moisture or bulk density alter die filling, tablet porosity, "
                    "and dissolution kinetics."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Retrieve retention sample moisture (Karl Fischer / LOD) and sieve analysis comparing "
                    "affected lot against 3 historical baseline lots."
                ),
                "human_status": "PROPOSED",
            },
            {
                "category": "Method",
                "suspected_issue": (
                    "Standard Operating Procedure (SOP) or Master Batch Record (MBR) lacks explicit hold-time / setup torque "
                    "verification step or sample sonication time control."
                ),
                "supporting_evidence": "Step execution window showed extended pause between intermediate stages without re-homogenization.",
                "contradicting_evidence": "Executed batch record / analytical worksheet steps were signed off as completed.",
                "confidence_explanation": (
                    "AI Reasoning: Ambiguous procedural instructions allow operator-to-operator execution variance while remaining "
                    "nominally compliant with written text."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Compare executed stage timestamps against process validation hold-time protocol limits."
                ),
                "human_status": "PROPOSED",
            },
            {
                "category": "Measurement",
                "suspected_issue": (
                    "Suspect analytical instrument or in-line sensor drift relative to calibrated reference standard."
                ),
                "supporting_evidence": "Single-channel measurement excursion observed without corroborating secondary check.",
                "contradicting_evidence": "Quarterly instrument calibration sticker is currently valid.",
                "confidence_explanation": (
                    "AI Reasoning: Intermediate gauge drift or reference standard degradation can bias readings between scheduled calibrations."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Perform side-by-side paired comparison on suspect instrument vs. qualified reference instrument "
                    "using certified reference standard."
                ),
                "human_status": "PROPOSED",
            },
            {
                "category": "Man",
                "suspected_issue": (
                    "Manual parameter trim or sample preparation technique variation during shift handover without dual QA verification."
                ),
                "supporting_evidence": "Excursion coincided with shift change window.",
                "contradicting_evidence": "Assigned personnel hold active LMS training qualification for the core SOP.",
                "confidence_explanation": (
                    "AI Reasoning: Human intervention is typically a proximate trigger enabled by missing recipe interlocks or SOP clarity."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Audit equipment HMI / CDS electronic audit trail for manual parameter adjustments and verify "
                    "operator qualification matrix for recent SOP revisions."
                ),
                "human_status": "PROPOSED",
            },
            {
                "category": "Milieu",
                "suspected_issue": (
                    "Processing suite or stability chamber relative humidity (RH%) / temperature transient during batch exposure."
                ),
                "supporting_evidence": "Building Management System (BMS) logged brief RH elevation near upper alert boundary.",
                "contradicting_evidence": "Daily manual room log recorded values within acceptable operating range.",
                "confidence_explanation": (
                    "AI Reasoning: Moisture-sensitive granulations and tablets rapidly equilibrate with ambient humidity spikes."
                ),
                "additional_checks_needed": (
                    "Missing Evidence: Overlay continuous 15-minute BMS environmental logger data with exact batch processing timestamps."
                ),
                "human_status": "PROPOSED",
            },
        ]
        return suggestions

    @staticmethod
    def evaluate_why_response(
        ai_question: str,
        investigator_response: str,
        supporting_evidence: Optional[str] = None,
        prior_turns: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Evaluates an investigator's 5-Why response for contradictory claims or insufficient evidence.
        """
        resp_clean = (investigator_response or "").strip()
        ev_clean = (supporting_evidence or "").strip()
        resp_low = resp_clean.lower()
        ev_low = ev_clean.lower()

        contradiction_flag = False
        sufficiency = "SUFFICIENT"
        notes: List[str] = []

        # Detect contradiction between response and evidence or prior turns
        if (
            ("out of calibration" in resp_low or "uncalibrated" in resp_low or "sensor failed" in resp_low)
            and ("passed calibration" in ev_low or "within tolerance" in ev_low or "0.0%" in ev_low)
        ) or (
            ("untrained" in resp_low or "not trained" in resp_low)
            and ("certified" in ev_low or "training completed" in ev_low)
        ) or ("contradict" in resp_low or "conflicts with" in ev_low):
            contradiction_flag = True
            sufficiency = "CONTRADICTORY_EVIDENCE"
            notes.append(
                "Contradictory Evidence Detected: The stated causal explanation conflicts with the cited calibration/qualification "
                "evidence. Re-verify raw logs or open an alternate investigation branch."
            )

        # Detect insufficient or speculative evidence
        vague_markers = ("maybe", "probably", "not sure", "unknown", "assumed", "guess", "no record", "tbd")
        if not contradiction_flag:
            if len(resp_clean) < 15 or any(m in resp_low for m in vague_markers) or not ev_clean:
                sufficiency = "FURTHER_CHECKS_NEEDED"
                notes.append(
                    "Insufficient Documentary Evidence: Response lacks specific batch record, PLC/CDS audit trail, or laboratory "
                    "verification reference. Attach objective evidence before proposing root cause."
                )
            else:
                notes.append(
                    f"Causal step corroborated by cited evidence ({ev_clean[:90]}). Proceeding with adaptive root-cause inquiry."
                )

        # Detect whether response has reached a systemic/procedural root cause level
        systemic_markers = ("sop", "interlock", "preventive maintenance", "validation", "specification", "training curriculum", "capa", "recipe lock")
        is_systemic_level = any(m in resp_low for m in systemic_markers) and sufficiency == "SUFFICIENT"

        return {
            "sufficiency_assessment": sufficiency,
            "contradiction_flag": contradiction_flag,
            "ai_evaluation": " ".join(notes),
            "is_systemic_root_cause_candidate": is_systemic_level,
        }

    @staticmethod
    def generate_next_why_question(
        incident_summary: str,
        why_history: List[Dict[str, Any]],
        new_answer: Optional[str] = None,
        branch_id: str = "MAIN",
    ) -> Dict[str, Any]:
        """
        Dynamically produces the next adaptive Why question based on the investigator's previous answer
        and active branch context. Does NOT force exactly 5 questions.
        """
        branch_turns = [
            t for t in why_history
            if (t.get("branch_id") or "MAIN") == (branch_id or "MAIN")
        ]
        turn_count = len(branch_turns) + 1

        if turn_count == 1 and not new_answer:
            branch_prefix = f"[{branch_id}] " if branch_id and branch_id != "MAIN" else ""
            return {
                "turn_number": 1,
                "branch_id": branch_id or "MAIN",
                "ai_question": (
                    f"{branch_prefix}Why did the primary anomaly ('{incident_summary[:120]}') occur during this batch or analytical run?"
                ),
                "guidance": "State the direct physical, analytical, or process mechanism supported by batch/lab records.",
                "can_conclude": False,
            }

        last_answer = new_answer or (branch_turns[-1].get("investigator_response") if branch_turns else "")
        last_ans_lower = (last_answer or "").lower()

        if "setting" in last_ans_lower or "speed" in last_ans_lower or "force" in last_ans_lower or "trimmed" in last_ans_lower or "override" in last_ans_lower:
            q = "Why was the operating parameter or setting adjusted/left at this value without an automated recipe interlock or independent QA verification?"
        elif "clearance" in last_ans_lower or "wear" in last_ans_lower or "punch" in last_ans_lower or "seal" in last_ans_lower:
            q = "Why did the pre-run line clearance checklist or preventive maintenance schedule fail to detect this mechanical condition prior to batch execution?"
        elif "moisture" in last_ans_lower or "powder" in last_ans_lower or "material" in last_ans_lower or "granule" in last_ans_lower or "lot" in last_ans_lower:
            q = f"Why did the incoming material or granule attribute ('{last_ans_lower[:75]}') vary without triggering an in-process adjustment or tighter CoA control?"
        elif "sop" in last_ans_lower or "procedure" in last_ans_lower or "instruction" in last_ans_lower or "checklist" in last_ans_lower:
            q = "Why did the governing SOP or master batch instruction lack a quantitative verification limit during periodic document review?"
        elif "calibration" in last_ans_lower or "sensor" in last_ans_lower or "instrument" in last_ans_lower or "hplc" in last_ans_lower:
            q = "Why did the instrument calibration interval or daily system suitability check fail to flag this measurement drift before sample analysis?"
        else:
            q = f"Given that '{last_ans_lower[:85]}', what underlying quality system, equipment design, or procedural gap allowed this condition to occur?"

        can_conclude = turn_count >= 3 and any(
            k in last_ans_lower for k in ("sop", "interlock", "preventive maintenance", "checklist", "specification", "curriculum")
        )

        return {
            "turn_number": turn_count,
            "branch_id": branch_id or "MAIN",
            "ai_question": q,
            "guidance": (
                "Systemic level reached — you may propose a root cause or continue asking further Why questions if deeper causal verification is needed."
                if can_conclude
                else "Provide the technical rationale supported by batch records, maintenance logs, or analytical evidence."
            ),
            "can_conclude": can_conclude,
        }

    @staticmethod
    def recommend_hypothesis_tests(
        suspected_causes: Optional[List[str]] = None,
        incident_summary: str = "",
        batch_no: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Generates practical verification test protocols covering:
        1. Suspect instrument vs. reference instrument comparison
        2. Calibration history review
        3. Equipment maintenance review
        4. Raw material lot comparison
        5. Operator training verification
        For each suggestion, explains the hypothesis, required evidence, and expected outcomes.
        """
        b_label = batch_no or "affected batch"
        base_tests = [
            {
                "category": "Measurement",
                "test_type": "Suspect vs. Reference Instrument Comparison",
                "hypothesis": (
                    f"Analytical or in-line measurement bias on the primary instrument contributed to the observed reading on {b_label}."
                ),
                "recommended_procedure": (
                    "1. Isolate the suspect instrument/sensor used during batch execution.\n"
                    "2. Prepare a homogeneous composite sample from the retained batch units and a certified reference standard.\n"
                    "3. Assay 6 replicates in parallel on both the suspect instrument and a qualified reference instrument.\n"
                    "4. Compare mean difference and %RSD across both systems."
                ),
                "required_observations": (
                    "Paired 6-replicate analytical data sheets, chromatograms/sensor logs, system suitability %RSD, and instrument IDs."
                ),
                "supporting_criteria": (
                    "Hypothesis Confirmed if suspect instrument deviates by > 1.5% (or > 2 SD) from reference instrument on identical composite sample; "
                    "Refuted if both instruments agree within analytical repeatability tolerance (<= 0.5%)."
                ),
                "execution_status": "RECOMMENDED",
            },
            {
                "category": "Measurement",
                "test_type": "Calibration History Review",
                "hypothesis": (
                    f"Gradual sensor/load-cell/detector calibration drift occurred across consecutive calibration cycles prior to {b_label}."
                ),
                "recommended_procedure": (
                    "1. Retrieve the last 12 months of calibration certificates and daily verification logs for the primary equipment/instrument.\n"
                    "2. Plot as-found vs. as-left calibration offsets across historical calibration events.\n"
                    "3. Verify whether reference weights/standards used for calibration were within valid certification dates."
                ),
                "required_observations": (
                    "Metrological calibration certificates, daily check logbooks, as-found/as-left drift values, and reference standard traceability IDs."
                ),
                "supporting_criteria": (
                    "Hypothesis Confirmed if as-found offset exceeded alert tolerance or showed monotonic drift across >= 2 calibration intervals; "
                    "Refuted if all calibration checks remained centered with < 0.2% drift."
                ),
                "execution_status": "RECOMMENDED",
            },
            {
                "category": "Machine",
                "test_type": "Equipment Maintenance Review",
                "hypothesis": (
                    f"Mechanical tooling wear, feeder clearance widening, or overdue preventive maintenance caused physical process variability on {b_label}."
                ),
                "recommended_procedure": (
                    "1. Inspect equipment preventive maintenance (PM) work orders and breakdown logs for the 90 days preceding the batch.\n"
                    "2. Perform physical feeler-gauge measurement of feeder frame clearance and micrometer inspection of punch tip lengths / seals.\n"
                    "3. Review PLC alarm history for transient force/pressure spikes during the batch run window."
                ),
                "required_observations": (
                    "PM completion records, physical clearance/tooling inspection sheet, and exported PLC alarm/trend log."
                ),
                "supporting_criteria": (
                    "Hypothesis Confirmed if physical clearance/wear exceeds SOP specification (e.g. feeder gap > 0.25 mm) or PM was overdue; "
                    "Refuted if all mechanical tolerances and PM schedules are verified within specification."
                ),
                "execution_status": "RECOMMENDED",
            },
            {
                "category": "Material",
                "test_type": "Raw Material Lot Comparison",
                "hypothesis": (
                    f"Lot-to-lot shift in API/excipient particle size distribution (d50), moisture content (LOD), or bulk density drove the anomaly on {b_label}."
                ),
                "recommended_procedure": (
                    "1. Pull reserve samples of the active raw material/excipient lot used in the affected batch and 3 historical baseline lots.\n"
                    "2. Test Loss on Drying (LOD / Karl Fischer moisture) and laser diffraction particle size (d10, d50, d90) side-by-side.\n"
                    "3. Compare vendor CoA trends and storage warehouse humidity logs."
                ),
                "required_observations": (
                    "Comparative QC test report for d10/d50/d90 and moisture (% w/w) across affected vs. baseline material lots."
                ),
                "supporting_criteria": (
                    "Hypothesis Confirmed if current material lot exhibits a statistically significant shift (p < 0.05 or > 15% PSD shift) "
                    "correlating with the batch excursion; Refuted if material properties match historical baseline lots."
                ),
                "execution_status": "RECOMMENDED",
            },
            {
                "category": "Man",
                "test_type": "Operator Training & Qualification Verification",
                "hypothesis": (
                    f"Unverified manual setup adjustment or SOP execution gap during operation/testing contributed to the finding on {b_label}."
                ),
                "recommended_procedure": (
                    "1. Audit LMS training records and on-the-job qualification assessments for all operators/analysts involved in the batch.\n"
                    "2. Cross-check electronic HMI/CDS audit trails for manual parameter changes during shift transitions.\n"
                    "3. Conduct structured witness verification of setup/testing procedure against the current effective SOP."
                ),
                "required_observations": (
                    "LMS training matrix extract, HMI/CDS electronic audit trail report, and structured SOP walkthrough checklist."
                ),
                "supporting_criteria": (
                    "Hypothesis Confirmed if audit trail reveals unlogged manual adjustment or missing training on the latest SOP revision; "
                    "Refuted if personnel were fully qualified and executed all steps per SOP."
                ),
                "execution_status": "RECOMMENDED",
            },
        ]

        # Include any custom suspected causes provided by the caller not already covered
        if suspected_causes:
            existing_titles = {t["hypothesis"].lower() for t in base_tests}
            for cause in suspected_causes:
                c_clean = (cause or "").strip()
                if c_clean and not any(c_clean.lower()[:25] in h for h in existing_titles):
                    base_tests.append({
                        "category": "Method",
                        "test_type": "Targeted Causal Verification",
                        "hypothesis": f"Targeted Hypothesis Verification: {c_clean}",
                        "recommended_procedure": (
                            "1. Compare executed batch/analytical record timestamps against master protocol requirements.\n"
                            "2. Perform controlled replicate verification of the suspected step under QA witness."
                        ),
                        "required_observations": "Executed batch/lab record comparison table and witnessed verification data.",
                        "supporting_criteria": "Discrepancy reproducibly linked to the suspected step parameter.",
                        "execution_status": "RECOMMENDED",
                    })
        return base_tests
