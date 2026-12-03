import math
import pytest
import numpy as np
from scipy import stats

from backend.app.services.statistical_analysis_service import (
    clean_values,
    percent_difference,
    describe,
    pooled_standard_deviation,
    calculate_rsd,
    calculate_confidence_interval,
    two_sample_t_test,
    welchs_two_sample_t_test,
    tost_equivalence_test,
    variance_homogeneity_test,
    normality_test,
    tukey_fences,
    modified_z_scores,
    grubbs_test,
    prediction_interval,
    detect_tukey_and_rsd_outliers,
    individuals_moving_range_chart,
    correlation_analysis,
    benjamini_hochberg,
)
from backend.app.services.batch_variability_service import (
    DEFAULT_CONFIG,
    merge_config,
    validate_config,
    run_variability_analysis,
    parse_tabular_observations,
    build_reference_multi_batch_datasets,
)


def test_clean_values_and_describe_edge_cases():
    raw = [4.2, None, "4.3", float("nan"), float("inf"), True, "invalid", 4.1]
    cleaned = clean_values(raw)
    assert cleaned == [4.2, 4.3, 4.1]

    # Empty input
    d0 = describe([])
    assert d0["status"] == "NO_DATA"
    assert d0["n"] == 0

    # Single observation
    d1 = describe([5.0])
    assert d1["status"] == "INSUFFICIENT_OBSERVATIONS"
    assert d1["mean"] == 5.0
    assert d1["std_dev"] is None

    # Zero mean -> RSD undefined
    dz = describe([-1.0, 0.0, 1.0])
    assert dz["status"] == "VALID"
    assert dz["rsd_pct"] is None
    assert any("mean is zero" in w.lower() for w in dz["warnings"])

    # Exact CI check against scipy
    vals = [10.1, 10.2, 9.9, 10.0, 10.3, 10.1]
    d_valid = describe(vals, confidence_level=95.0)
    expected_mean = np.mean(vals)
    expected_se = stats.sem(vals)
    ci_lo, ci_hi = stats.t.interval(0.95, len(vals) - 1, loc=expected_mean, scale=expected_se)
    assert math.isclose(d_valid["ci_lower"], ci_lo, abs_tol=1e-4)
    assert math.isclose(d_valid["ci_upper"], ci_hi, abs_tol=1e-4)


def test_legacy_rsd_and_ci_exact_t():
    vals = [12.1, 12.3, 12.2, 12.4, 12.0]
    rsd = calculate_rsd(vals)
    assert rsd["status"] == "VALID"
    assert rsd["count"] == 5
    assert rsd["rsd_defined"] is True

    ci95 = calculate_confidence_interval(vals, 95.0)
    # df=4 -> t_crit = 2.7764
    assert math.isclose(ci95["t_critical"], stats.t.ppf(0.975, 4), abs_tol=1e-3)

    ci90 = calculate_confidence_interval(vals, 90.0)
    assert ci90["ci_upper"] - ci90["ci_lower"] < ci95["ci_upper"] - ci95["ci_lower"]


def test_two_sample_t_test_welch_and_student_vs_scipy():
    a = [4.21, 4.19, 4.22, 4.20, 4.18, 4.23]
    b = [4.08, 4.11, 4.05, 4.09, 4.12, 4.07]

    w = two_sample_t_test(a, b, variant="welch", alpha=0.05)
    sp_w = stats.ttest_ind(a, b, equal_var=False)
    assert w["status"] == "VALID"
    assert math.isclose(w["t_statistic"], float(sp_w.statistic), abs_tol=1e-4)
    assert math.isclose(w["p_value"], float(sp_w.pvalue), rel_tol=1e-3)
    assert w["is_significant"] is True

    st = two_sample_t_test(a, b, variant="student", alpha=0.05)
    sp_st = stats.ttest_ind(a, b, equal_var=True)
    assert st["status"] == "VALID"
    assert math.isclose(st["t_statistic"], float(sp_st.statistic), abs_tol=1e-4)
    assert st["degrees_of_freedom"] == 10.0

    # Degenerate zero variance
    deg = two_sample_t_test([4.2, 4.2, 4.2], [4.2, 4.2, 4.2])
    assert deg["status"] == "DEGENERATE_ZERO_VARIANCE"

    # Insufficient data
    ins = two_sample_t_test([4.2], [4.1, 4.2])
    assert ins["status"] == "INSUFFICIENT_DATA"


def test_tost_equivalence():
    ref = [100.0, 100.2, 99.8, 100.1, 99.9, 100.0, 100.1, 99.9]
    test_eq = [100.1, 100.0, 99.9, 100.2, 100.0, 99.8, 100.1, 100.0]
    test_shifted = [102.4, 102.1, 102.5, 102.3, 102.2, 102.6]

    eq_res = tost_equivalence_test(test_eq, ref, lower_margin=-1.0, upper_margin=1.0, alpha=0.05)
    assert eq_res["status"] == "VALID"
    assert eq_res["is_equivalent"] is True
    assert eq_res["ci_lower"] > -1.0 and eq_res["ci_upper"] < 1.0

    neq_res = tost_equivalence_test(test_shifted, ref, lower_margin=-1.0, upper_margin=1.0, alpha=0.05)
    assert neq_res["status"] == "VALID"
    assert neq_res["is_equivalent"] is False

    inv_margin = tost_equivalence_test(test_eq, ref, lower_margin=1.0, upper_margin=-1.0)
    assert inv_margin["status"] == "INVALID_MARGIN"


def test_variance_homogeneity_and_normality():
    g1 = [4.20, 4.21, 4.19, 4.20, 4.21]
    g2 = [4.20, 4.22, 4.18, 4.21, 4.19]
    g_wide = [3.80, 4.55, 3.90, 4.60, 4.10]

    bf_same = variance_homogeneity_test([g1, g2], method="brown_forsythe")
    assert bf_same["status"] == "VALID"
    assert bf_same["variances_differ"] is False

    bf_diff = variance_homogeneity_test([g1, g2, g_wide], method="brown_forsythe")
    assert bf_diff["status"] == "VALID"
    assert bf_diff["variances_differ"] is True

    lev_diff = variance_homogeneity_test([g1, g2, g_wide], method="levene")
    assert lev_diff["status"] == "VALID"

    norm = normality_test([4.1, 4.2, 4.15, 4.18, 4.22, 4.19])
    assert norm["status"] == "VALID"
    assert norm["normality_rejected"] is False


def test_outlier_methods_and_prediction_interval():
    data = [10.0, 10.1, 9.9, 10.0, 10.05, 9.95, 10.0, 11.8]
    tf = tukey_fences(data, multiplier=1.5)
    assert tf["status"] == "VALID"
    assert 7 in tf["outlier_indices"]

    mz = modified_z_scores(data)
    assert mz["status"] == "VALID"
    assert abs(mz["scores"][7]) > 3.5

    # MAD = 0 fallback to MeanAD
    mad_zero_data = [5.0, 5.0, 5.0, 5.0, 5.0, 8.0]
    mz_fallback = modified_z_scores(mad_zero_data)
    assert mz_fallback["status"] == "VALID"
    assert "MeanAD" in mz_fallback["scale_estimator"]
    assert abs(mz_fallback["scores"][-1]) > 2.0

    gr = grubbs_test(data, alpha=0.05)
    assert gr["status"] == "VALID"
    assert gr["is_outlier"] is True
    assert gr["suspect_index"] == 7

    pi = prediction_interval([10.0, 10.1, 9.9, 10.0, 10.05, 9.95], confidence_level=99.0)
    assert pi["status"] == "VALID"
    assert pi["lower"] < 10.0 < pi["upper"]
    assert 11.8 > pi["upper"]


def test_imr_control_chart_and_correlation():
    base_vals = [4.20, 4.19, 4.21, 4.20, 4.18, 4.22, 4.20, 4.19]
    all_vals = base_vals + [4.21, 4.20, 4.45]  # last point is a 3-sigma excursion
    labels = [f"B{i:02d}" for i in range(1, len(all_vals) + 1)]

    chart = individuals_moving_range_chart(all_vals, labels=labels, reference_values=base_vals, sigma_multiplier=3.0)
    assert chart["status"] == "VALID"
    assert chart["phase"] == "PHASE_II_BASELINE_LIMITS"
    assert chart["points"][-1]["beyond_limits"] is True
    assert any(s["label"] == labels[-1] and s["rule"] == 1 for s in chart["signals"])

    # Correlation and BH FDR
    x = [18.0, 19.0, 20.0, 21.0, 22.0, 23.0, 24.0]
    y = [95.0, 93.2, 91.5, 89.8, 88.0, 86.1, 84.5]
    corr = correlation_analysis(x, y)
    assert corr["status"] == "VALID"
    assert corr["pearson_r"] < -0.98
    assert corr["pearson_p"] < 0.001

    const_corr = correlation_analysis([1.0, 1.0, 1.0, 1.0], [2.0, 3.0, 4.0, 5.0])
    assert const_corr["status"] == "CONSTANT_INPUT"

    adj = benjamini_hochberg([0.001, 0.02, None, 0.04])
    assert adj[2] is None
    assert adj[0] <= adj[1] <= adj[3]


def test_full_batch_variability_engine_and_tabular_parser():
    ref_datasets = build_reference_multi_batch_datasets()
    met_ds = ref_datasets[0]
    obs = [
        {**o, "value": o["observed_value"]}
        for o in met_ds["observations"]
    ]
    cfg = merge_config({"equivalence_margin_mode": "percent_of_baseline", "equivalence_margin_value": 2.0})
    assert validate_config(cfg) == []

    res = run_variability_analysis(
        observations=obs,
        current_batch_ids=met_ds["current_batch_ids"],
        baseline_batch_ids=met_ds["baseline_batch_ids"],
        config=cfg,
    )
    assert res["overview"]["parameters_analysed"] == 8
    assert res["overview"]["batches_analysed"] == 16
    assert res["overview"]["alerts_total"] > 0
    assert len(res["input_data_hash"]) == 64

    # Verify Batch MET-2612 or MET-2614 is flagged with statistical evidence and navigation target
    batch_alerts = [a for a in res["alerts"] if a.get("batch_id") in ("MET-2612", "MET-2614")]
    assert len(batch_alerts) >= 2
    for a in batch_alerts:
        assert a["evidence"]
        assert a["navigation"]["parameter_name"] == a["parameter_name"]
        assert "not classify the batch as defective" in a["disposition_note"]

    # Verify QbD correlation matrix includes CPP x CQA pairs
    assert res["correlation"]["status"] == "VALID"
    assert len(res["correlation"]["pairs"]) == 5 * 3  # 5 CPPs x 3 CQAs

    # Overlapping batch IDs must raise ValueError
    with pytest.raises(ValueError, match="both current and baseline"):
        run_variability_analysis(obs, current_batch_ids=["MET-2601"], baseline_batch_ids=["MET-2601"])

    # Tabular CSV parser test
    csv_bytes = (
        "batch_id,parameter_name,parameter_type,unit,manufacturing_date,replicate_1,replicate_2,replicate_3\n"
        "B-101,Tablet Thickness,CPP,mm,2026-08-01,4.20,4.21,4.19\n"
        "B-102,Tablet Thickness,CPP,mm,2026-08-02,4.22,4.20,4.21\n"
    ).encode("utf-8")
    parsed = parse_tabular_observations(csv_bytes, "batches.csv")
    assert len(parsed) == 6
    assert {p["batch_id"] for p in parsed} == {"B-101", "B-102"}
    assert [p["replicate_no"] for p in parsed[:3]] == [1, 2, 3]


def test_bmr_pdf_automated_extraction_fields_and_confidence():
    from backend.app.services.pdf_ingestion_service import extract_bmr_batch_observations

    sample_bmr_text = (
        "BATCH MANUFACTURING RECORD\n"
        "Product Name: Metformin 500mg ER Tablets\n"
        "Product ID: TAB-MET-500\n"
        "Batch No: MET-2699\n"
        "Manufacturing Date: 2026-09-14\n"
        "Manufacturing Stage: Compression\n"
        "Equipment ID: EQ-COMP-04\n"
        "Recorded At: 2026-09-14T10:25:00\n"
        "Tablet Thickness: 4.52 mm (Operating Limit: 4.00 - 4.40 mm)\n"
        "--- PAGE BREAK ---\n"
        "Section: Compression\n"
        "Equipment ID: EQ-COMP-04\n"
        "Compression Force: 21.4 (ocr uncertain)\n"
        "Assay: 99.4 % (Limit: 95.0 - 105.0 %)\n"
    )
    ext = extract_bmr_batch_observations(sample_bmr_text, "BMR_MET_2699.pdf")
    assert ext["batch_no"] == "MET-2699"
    assert ext["product_id"] == "TAB-MET-500"
    assert ext["product_name"] == "Metformin 500mg ER Tablets"
    assert ext["manufacturing_date"] == "2026-09-14"

    obs = ext["observations"]
    thick = next(o for o in obs if o["parameter_name"] == "Tablet Thickness")
    assert thick["batch_id"] == "MET-2699"
    assert thick["product_id"] == "TAB-MET-500"
    assert thick["process_step"] == "Compression"
    assert thick["equipment_id"] == "EQ-COMP-04"
    assert thick["observed_value"] == 4.52
    assert thick["unit"] == "mm"
    assert thick["lower_limit"] == 4.00 and thick["upper_limit"] == 4.40
    # Manufacturing parameter excursion must be OOL, NEVER analytical OOS
    assert thick["is_ool"] is True
    assert thick["is_oos"] is False
    assert "Page 1" in thick["source_page_ref"]
    assert thick["extraction_confidence"] >= 0.85
    assert thick["verification_status"] == "AUTO_VERIFIED"

    force = next(o for o in obs if o["parameter_name"] == "Compression Force")
    assert "Page 2" in force["source_page_ref"]
    assert force["extraction_confidence"] < 0.85
    assert force["verification_status"] == "UNCERTAIN"


def test_incompatible_units_and_unrelated_stages_are_not_compared():
    obs = [
        {"batch_id": "B-01", "parameter_name": "Tablet Thickness", "parameter_type": "CPP", "process_step": "Compression", "value": 4.20, "unit": "mm"},
        {"batch_id": "B-02", "parameter_name": "Tablet Thickness", "parameter_type": "CPP", "process_step": "Compression", "value": 4.21, "unit": "mm"},
        {"batch_id": "B-03", "parameter_name": "Tablet Thickness", "parameter_type": "CPP", "process_step": "Compression", "value": 4.19, "unit": "mm"},
        # Incompatible unit (kN instead of mm)
        {"batch_id": "B-04", "parameter_name": "Tablet Thickness", "parameter_type": "CPP", "process_step": "Compression", "value": 20.5, "unit": "kN"},
        # Unrelated manufacturing stage (Coating instead of Compression)
        {"batch_id": "B-05", "parameter_name": "Tablet Thickness", "parameter_type": "CPP", "process_step": "Coating", "value": 4.35, "unit": "mm"},
    ]
    res = run_variability_analysis(obs, current_batch_ids=["B-01", "B-02", "B-03", "B-04", "B-05"])
    param = res["parameters"][0]
    analysed_batches = [b["batch_id"] for b in param["batches"]]
    assert analysed_batches == ["B-01", "B-02", "B-03"]
    assert len(param["excluded_incompatible"]) == 2
    assert any("incompatible unit" in w for w in param["warnings"])
    assert any("unrelated manufacturing stage" in w for w in param["warnings"])


def test_analytical_report_extraction_and_oos_oot_evaluation():
    from backend.app.services.pdf_ingestion_service import extract_analytical_report_observations
    from backend.app.services.statistical_analysis_service import evaluate_analytical_oos_oot

    sample_lab_pdf_text = (
        "QUALITY CONTROL ANALYTICAL LABORATORY REPORT\n"
        "Product Name: Paracetamol 500mg Tablets\n"
        "Product ID: PRD-PCM-500\n"
        "Batch No: BTH-2026-910\n"
        "Testing Date: 2026-03-29\n"
        "Stability Time Point: T12M\n"
        "Test Method: HPLC (STP-PCM-001)\n"
        "Analyst: Sneha Roy\n"
        "Assay: 96.4 % (Spec Limits: 95.0 - 105.0 %)\n"
        "Dissolution Q(45): 77.2 % (Method: USP Apparatus II <711>, Spec: NLT 80.0 %)\n"
        "In-Process Blend Uniformity: 93.8 % (Method: HPLC In-Process Lab, Spec: 95.0 - 105.0 %)\n"
    )
    parsed = extract_analytical_report_observations(sample_lab_pdf_text, "PCM_Lab_Stability_910.pdf")
    assert parsed["batch_no"] == "BTH-2026-910"
    assert parsed["product_id"] == "PRD-PCM-500"
    assert parsed["product_name"] == "Paracetamol 500mg Tablets"
    assert parsed["testing_date"] == "2026-03-29"
    assert parsed["stability_time_point"] == "T12M"

    obs = parsed["observations"]
    assert len(obs) == 3

    assay_obs = next(o for o in obs if o["test_name"] == "Assay")
    assert assay_obs["observed_value"] == 96.4
    assert assay_obs["unit"] == "%"
    assert assay_obs["lower_limit"] == 95.0 and assay_obs["upper_limit"] == 105.0
    assert assay_obs["is_oos"] is False  # Within specification 95.0 - 105.0%

    diss_obs = next(o for o in obs if o["test_name"] == "Dissolution")
    assert diss_obs["observed_value"] == 77.2
    assert diss_obs["lower_limit"] == 80.0
    assert diss_obs["is_oos"] is True  # Below NLT 80.0%

    ipc_obs = next(o for o in obs if o["test_name"] == "In-Process Blend Uniformity")
    assert ipc_obs["stability_time_point"] == "In-Process Lab"
    assert ipc_obs["is_oos"] is True  # In-process lab test outside 95.0 - 105.0%

    # Now evaluate OOS & OOT with historical baseline & T0 stability points
    cohort = [
        {"product_id": "PRD-PCM-500", "product_name": "Paracetamol 500mg Tablets", "batch_no": "BTH-2026-908", "parameter_type": "CQA", "test_name": "Assay", "observed_value": 100.0, "unit": "%", "lower_limit": 95.0, "upper_limit": 105.0, "stability_time_point": "T0"},
        {"product_id": "PRD-PCM-500", "product_name": "Paracetamol 500mg Tablets", "batch_no": "BTH-2026-909", "parameter_type": "CQA", "test_name": "Assay", "observed_value": 99.9, "unit": "%", "lower_limit": 95.0, "upper_limit": 105.0, "stability_time_point": "T0"},
        {"product_id": "PRD-PCM-500", "product_name": "Paracetamol 500mg Tablets", "batch_no": "BTH-2026-910", "parameter_type": "CQA", "test_name": "Assay", "observed_value": 100.1, "unit": "%", "lower_limit": 95.0, "upper_limit": 105.0, "stability_time_point": "T0"},
        {"product_id": "PRD-PCM-500", "product_name": "Paracetamol 500mg Tablets", "batch_no": "BTH-2026-910", "parameter_type": "CQA", "test_name": "Dissolution", "observed_value": 94.5, "unit": "%", "lower_limit": 80.0, "upper_limit": 100.0, "stability_time_point": "T0"},
    ] + obs

    evaluated = evaluate_analytical_oos_oot(
        cohort,
        oot_stability_pct_threshold=5.0,
        oot_assay_pct_threshold=2.5,
        oot_z_threshold=2.0,
    )
    eval_recs = evaluated["records"]

    # 1. Within-specification result can still be OOT (Assay 96.4% at T12M vs T0 100.1% -> -3.7% drift >= 2.5%)
    assay_t12 = next(r for r in eval_recs if r["batch_no"] == "BTH-2026-910" and r["test_name"] == "Assay" and r["stability_time_point"] == "T12M")
    assert assay_t12["is_oos"] is False
    assert assay_t12["is_oot"] is True
    assert assay_t12["type"] == "OOT"
    assert assay_t12["pct_change_from_t0"] == pytest.approx(-3.7, abs=0.05)

    # 2. A result can be BOTH OOS and OOT (Dissolution 77.2% at T12M vs Spec NLT 80% AND vs T0 94.5% -> -18.31% shift)
    diss_t12 = next(r for r in eval_recs if r["batch_no"] == "BTH-2026-910" and r["test_name"] == "Dissolution" and r["stability_time_point"] == "T12M")
    assert diss_t12["is_oos"] is True
    assert diss_t12["is_oot"] is True
    assert diss_t12["type"] == "OOS+OOT"
    assert "OOS" in diss_t12["classifications"] and "OOT" in diss_t12["classifications"]

    # 3. Alerts include full investigation_prefill and non-defective disposition disclaimer
    alerts = evaluated["alerts"]
    assert len(alerts) >= 3
    for alt in alerts:
        assert "not automatically declare" in alt["disclaimer"]
        prefill = alt["investigation_prefill"]
        assert prefill["batch_no"] == "BTH-2026-910"
        assert prefill["product_id"] == "PRD-PCM-500"
        assert prefill["source_document"] == "PCM_Lab_Stability_910.pdf"


def test_ai_investigation_6m_adaptive_why_hypotheses_and_statuses():
    from backend.app.services.ai_investigation_service import (
        AIInvestigationEngine,
        VALID_ROOT_CAUSE_STATUSES,
    )

    engine = AIInvestigationEngine()

    # 1. Source understanding across origins without auto-declaring root cause
    understanding = engine.generate_source_understanding(
        source_type="Variant Analysis Alert",
        record_id="VAR-RUN-2026-08",
        title="High Hardness RSD on Batch BTH-2026-884",
        description="Compression hardness RSD reached 3.85% with force spikes to 26.8 kN.",
        product="Metformin 500mg ER Tablets",
        batch="BTH-2026-884",
    )
    assert understanding["source_type"] == "Variant Analysis Alert"
    assert "does not automatically declare a root cause" in understanding["governance_note"]

    # 2. Interactive 6M analysis (Man, Machine, Material, Method, Measurement, Milieu)
    six_m = engine.generate_6m_suggestions(
        "Compression hardness RSD reached 3.85% with force spikes to 26.8 kN.",
        product="Metformin 500mg ER Tablets",
        batch="BTH-2026-884",
    )
    assert {c["category"] for c in six_m} == {"Man", "Machine", "Material", "Method", "Measurement", "Milieu"}
    for c in six_m:
        assert c["human_status"] == "PROPOSED"
        assert "AI Reasoning:" in c["confidence_explanation"]
        assert "Missing Evidence:" in c["additional_checks_needed"]

    # 3. Adaptive 5-Why with contradiction & insufficient-evidence detection + multi-branch + >5 turns
    contradict_eval = engine.evaluate_why_response(
        ai_question="Why did the force transducer spike?",
        investigator_response="The sensor was uncalibrated and out of calibration during the run.",
        supporting_evidence="Daily check passed calibration within tolerance (0.0% drift).",
    )
    assert contradict_eval["contradiction_flag"] is True
    assert contradict_eval["sufficiency_assessment"] == "CONTRADICTORY_EVIDENCE"

    insufficient_eval = engine.evaluate_why_response(
        ai_question="Why did the feeder clearance widen?",
        investigator_response="Maybe a bolt was loose.",
        supporting_evidence="",
    )
    assert insufficient_eval["sufficiency_assessment"] == "FURTHER_CHECKS_NEEDED"

    sufficient_eval = engine.evaluate_why_response(
        ai_question="Why did the pre-run checklist miss the 0.42 mm gap?",
        investigator_response="SOP-MFG-014 lacked a quantitative feeler-gauge verification step during setup.",
        supporting_evidence="SOP-MFG-014 Rev 3 Section 5.2 & BMR Page 4.",
    )
    assert sufficient_eval["sufficiency_assessment"] == "SUFFICIENT"
    assert sufficient_eval["is_systemic_root_cause_candidate"] is True

    # Verify non-fixed depth (e.g. Turn 6 on MAIN branch and Turn 1 on BRANCH-MATERIAL)
    six_turns_history = [
        {"turn_number": i, "branch_id": "MAIN", "ai_question": f"Q{i}", "investigator_response": f"Mechanical clearance step {i}"}
        for i in range(1, 6)
    ]
    next_q6 = engine.generate_next_why_question("Hardness excursion", six_turns_history, new_answer="Feeder clearance drifted", branch_id="MAIN")
    assert next_q6["turn_number"] == 6
    assert next_q6["branch_id"] == "MAIN"

    branch_q1 = engine.generate_next_why_question("Hardness excursion", six_turns_history, branch_id="BRANCH-MATERIAL")
    assert branch_q1["turn_number"] == 1
    assert branch_q1["branch_id"] == "BRANCH-MATERIAL"

    # 4. Practical Hypothesis Testing (all 5 required pharma verification types)
    hyps = engine.recommend_hypothesis_tests(batch_no="BTH-2026-884")
    assert len(hyps) >= 5
    test_types = {h["test_type"] for h in hyps}
    assert "Suspect vs. Reference Instrument Comparison" in test_types
    assert "Calibration History Review" in test_types
    assert "Equipment Maintenance Review" in test_types
    assert "Raw Material Lot Comparison" in test_types
    assert "Operator Training & Qualification Verification" in test_types
    for h in hyps:
        assert h["hypothesis"]
        assert h["recommended_procedure"]
        assert h["required_observations"]
        assert h["supporting_criteria"]

    # 5. Root cause status lifecycle values
    assert set(VALID_ROOT_CAUSE_STATUSES) == {
        "Suspected",
        "Under Investigation",
        "Hypothesis Tested",
        "Root Cause Proposed",
        "Root Cause Verified",
        "Inconclusive",
        "Closed",
    }




