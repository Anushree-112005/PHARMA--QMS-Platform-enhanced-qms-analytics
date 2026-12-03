"""
Batch-to-Batch Process Variability Analysis engine.

Pure (DB-free) orchestration over ``statistical_analysis_service`` primitives. The API layer
loads ``BatchVariationObservation`` rows, converts them to plain dicts and calls
``run_variability_analysis``.

Statistical design decisions (documented in the result payload under ``methodology``):
  * The BATCH is the experimental unit for between-batch comparisons. Individual
    replicate readings within one batch are not independent samples of the batch population,
    so group comparisons (t-test, TOST, control charts, outlier screens, correlation) use
    batch-level means. Replicates are used for within-batch dispersion (SD / RSD) and for
    within-batch variance homogeneity tests.
  * A single new batch cannot be t-tested against history; it is assessed with a
    prediction interval derived from the baseline batch means.
  * Every statistical signal is reported as a signal requiring QA evaluation. No method in this
    engine assigns a disposition or classifies a batch as defective.
"""
import copy
import hashlib
import json
from collections import OrderedDict
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Sequence, Tuple

import numpy as np

from backend.app.services.statistical_analysis_service import (
    _r,
    benjamini_hochberg,
    clean_values,
    correlation_analysis,
    describe,
    grubbs_test,
    individuals_moving_range_chart,
    modified_z_scores,
    normality_test,
    percent_difference,
    pooled_standard_deviation,
    prediction_interval,
    tost_equivalence_test,
    tukey_fences,
    two_sample_t_test,
    variance_homogeneity_test,
)

ENGINE_VERSION = "1.0.0"

DISPOSITION_NOTE = (
    "Statistical signal only. This does not classify the batch as defective, OOS or rejected; "
    "disposition requires documented QA evaluation against approved specifications."
)

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
# Defaults are conventional starting points, NOT product-specific acceptance criteria.
# They are persisted/overridden per product via BatchVariabilityConfig and per request.
DEFAULT_CONFIG: Dict[str, Any] = {
    "alpha": 0.05,
    "confidence_level": 95.0,
    "t_test_variant": "welch",               # welch | student | auto (auto: Student only if variance test non-significant)
    "variance_test": "brown_forsythe",       # brown_forsythe | levene
    "equivalence_margin_mode": "percent_of_baseline",  # percent_of_baseline | absolute
    "equivalence_margin_value": None,        # None -> TOST not run until a justified margin is configured
    "outlier_methods": ["tukey_iqr", "modified_z", "grubbs", "baseline_prediction_interval"],
    "tukey_iqr_multiplier": 1.5,
    "modified_z_threshold": 3.5,
    "prediction_interval_level": 99.0,
    "control_chart_sigma_multiplier": 3.0,
    "control_chart_run_rules": [2, 3, 5, 6],
    "rsd_ratio_alert": 2.0,                  # batch within-batch SD / pooled baseline within-batch SD
    "mean_shift_pct_alert": None,            # optional |% difference from baseline mean| alert; None disables
    "min_batches_for_group_tests": 3,
    "min_batches_for_outlier_tests": 5,
    "min_replicates_for_variance_tests": 3,
    "min_baseline_batches_for_limits": 5,
    "recommended_baseline_batches_for_limits": 20,
    "min_pairs_for_correlation": 5,
    "correlation_min_abs_r": 0.5,
    "correlation_multiplicity_correction": "benjamini_hochberg",  # benjamini_hochberg | none
    "check_normality": True,
    "parameter_overrides": {},               # {"Tablet Thickness": {"equivalence_margin_mode": "absolute", "equivalence_margin_value": 0.1}}
}

_ENUMS = {
    "t_test_variant": {"welch", "student", "auto"},
    "variance_test": {"brown_forsythe", "levene"},
    "equivalence_margin_mode": {"percent_of_baseline", "absolute"},
    "correlation_multiplicity_correction": {"benjamini_hochberg", "none"},
}
_OUTLIER_METHODS = {"tukey_iqr", "modified_z", "grubbs", "baseline_prediction_interval"}


def merge_config(*layers: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Merges config layers left-to-right on top of DEFAULT_CONFIG (parameter_overrides merged per parameter)."""
    cfg = copy.deepcopy(DEFAULT_CONFIG)
    for layer in layers:
        if not layer:
            continue
        for k, v in layer.items():
            if k == "parameter_overrides" and isinstance(v, dict):
                po = cfg.setdefault("parameter_overrides", {})
                for p, ov in v.items():
                    po[p] = {**po.get(p, {}), **(ov or {})}
            elif k in DEFAULT_CONFIG:
                cfg[k] = copy.deepcopy(v)
    return cfg


def validate_config(cfg: Dict[str, Any]) -> List[str]:
    """Returns a list of validation errors (empty when valid). Also validates parameter overrides."""
    errors: List[str] = []

    def _check(c: Dict[str, Any], prefix: str = "") -> None:
        def num(key, lo, hi, lo_incl=False, hi_incl=False, allow_none=False):
            if key not in c:
                return
            v = c[key]
            if v is None and allow_none:
                return
            if not isinstance(v, (int, float)) or isinstance(v, bool):
                errors.append(f"{prefix}{key} must be numeric.")
                return
            ok_lo = v >= lo if lo_incl else v > lo
            ok_hi = v <= hi if hi_incl else v < hi
            if not (ok_lo and ok_hi):
                errors.append(f"{prefix}{key}={v} out of range ({lo}, {hi}).")

        num("alpha", 0.0, 0.5)
        num("confidence_level", 50.0, 100.0)
        num("prediction_interval_level", 50.0, 100.0)
        num("tukey_iqr_multiplier", 0.0, 10.0)
        num("modified_z_threshold", 0.0, 20.0)
        num("control_chart_sigma_multiplier", 0.0, 10.0)
        num("rsd_ratio_alert", 1.0, 100.0)
        num("mean_shift_pct_alert", 0.0, 1000.0, allow_none=True)
        num("equivalence_margin_value", 0.0, 1e12, allow_none=True)
        num("correlation_min_abs_r", 0.0, 1.0, lo_incl=True)
        for key, lo in (("min_batches_for_group_tests", 2), ("min_batches_for_outlier_tests", 4),
                        ("min_replicates_for_variance_tests", 2), ("min_baseline_batches_for_limits", 2),
                        ("recommended_baseline_batches_for_limits", 2), ("min_pairs_for_correlation", 3)):
            if key in c and (not isinstance(c[key], int) or isinstance(c[key], bool) or c[key] < lo):
                errors.append(f"{prefix}{key} must be an integer >= {lo}.")
        for key, allowed in _ENUMS.items():
            if key in c and c[key] not in allowed:
                errors.append(f"{prefix}{key} must be one of {sorted(allowed)}.")
        if "outlier_methods" in c:
            om = c["outlier_methods"]
            if not isinstance(om, list) or any(m not in _OUTLIER_METHODS for m in om):
                errors.append(f"{prefix}outlier_methods must be a list drawn from {sorted(_OUTLIER_METHODS)}.")
        if "control_chart_run_rules" in c:
            rr = c["control_chart_run_rules"]
            if not isinstance(rr, list) or any(r not in (2, 3, 4, 5, 6) for r in rr):
                errors.append(f"{prefix}control_chart_run_rules must be a list drawn from [2, 3, 4, 5, 6].")

    _check(cfg)
    for p, ov in (cfg.get("parameter_overrides") or {}).items():
        if not isinstance(ov, dict):
            errors.append(f"parameter_overrides[{p}] must be an object.")
            continue
        unknown = [k for k in ov if k not in DEFAULT_CONFIG or k == "parameter_overrides"]
        if unknown:
            errors.append(f"parameter_overrides[{p}] has unknown keys: {unknown}.")
        _check(ov, prefix=f"parameter_overrides[{p}].")
    return errors


def _param_cfg(cfg: Dict[str, Any], parameter: str) -> Dict[str, Any]:
    eff = {k: v for k, v in cfg.items() if k != "parameter_overrides"}
    eff.update((cfg.get("parameter_overrides") or {}).get(parameter, {}))
    return eff


# -----------------------------------------------------------------------------
# Traceability helpers
# -----------------------------------------------------------------------------

def _json_default(o: Any) -> Any:
    if isinstance(o, (date, datetime)):
        return o.isoformat()
    if isinstance(o, (np.floating, np.integer)):
        return o.item()
    if isinstance(o, np.bool_):
        return bool(o)
    return str(o)


def compute_input_hash(observations: Sequence[Dict[str, Any]], config: Dict[str, Any],
                       current: Sequence[str], baseline: Sequence[str]) -> str:
    """SHA-256 over the canonicalised input observations, selection and effective configuration."""
    canon = sorted(
        (
            str(o.get("observation_id") or ""), str(o.get("batch_id")), str(o.get("parameter_name")),
            o.get("value"), o.get("replicate_no"), str(o.get("manufacturing_date") or ""),
        )
        for o in observations
    )
    payload = {"observations": canon, "config": config, "current": sorted(current), "baseline": sorted(baseline),
               "engine_version": ENGINE_VERSION}
    return hashlib.sha256(json.dumps(payload, sort_keys=True, default=_json_default).encode("utf-8")).hexdigest()


def _to_date(v: Any) -> Optional[date]:
    if v is None or v == "":
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def _alert_id(*parts: Any) -> str:
    return "ALR-" + hashlib.sha1("|".join(str(p) for p in parts).encode("utf-8")).hexdigest()[:10].upper()


# -----------------------------------------------------------------------------
# Core engine
# -----------------------------------------------------------------------------

_UNIT_CANON = {
    "mm": "mm", "millimeter": "mm", "millimeters": "mm",
    "kn": "kN", "kilonewton": "kN", "kilonewtons": "kN",
    "kp": "kP", "kilopond": "kP", "kiloponds": "kP",
    "n": "N", "newton": "N", "newtons": "N",
    "%": "%", "percent": "%", "percentage": "%",
    "mg": "mg", "milligram": "mg", "milligrams": "mg",
    "g": "g", "gram": "g", "grams": "g",
    "um": "um", "micrometer": "um", "micrometers": "um",
    "rpm": "rpm", "min": "min", "minutes": "min",
    "c": "°C", "°c": "°C", "degc": "°C", "bar": "bar",
}


def _canon_unit(u: Any) -> str:
    raw = str(u or "").strip()
    return _UNIT_CANON.get(raw.lower(), raw)


def _canon_stage(s: Any) -> str:
    raw = str(s or "").strip()
    return raw.title() if raw.lower() != "final qc release" else "Final QC Release"


def _group_observations(observations: Sequence[Dict[str, Any]]) -> "OrderedDict[str, Dict[str, Any]]":
    """
    parameter -> {meta, batches: {batch_id -> {values, dates, limits, trace}}, compatibility_warnings, excluded_incompatible}
    Enforces that observations with incompatible units or unrelated manufacturing stages are never pooled.
    Also enforces that manufacturing process parameters (CPP) are never classified as analytical OOS.
    """
    params: "OrderedDict[str, Dict[str, Any]]" = OrderedDict()
    for o in observations:
        pname = str(o.get("parameter_name") or "").strip()
        bid = str(o.get("batch_id") or "").strip()
        vals = clean_values([o.get("value") if o.get("value") is not None else o.get("observed_value")])
        if not pname or not bid or not vals:
            continue
        obs_unit = _canon_unit(o.get("unit"))
        obs_stage = _canon_stage(o.get("process_step"))
        ptype = (o.get("parameter_type") or "CPP").upper()
        if ptype not in ("CPP", "CQA"):
            ptype = "CPP"

        p = params.setdefault(pname, {
            "parameter_name": pname,
            "parameter_type": ptype,
            "unit": obs_unit,
            "process_step": obs_stage or None,
            "batches": OrderedDict(),
            "compatibility_warnings": [],
            "excluded_incompatible": [],
        })

        # Guard: Do not compare incompatible units or unrelated manufacturing stages
        expected_unit = p["unit"]
        expected_stage = p["process_step"]
        unit_mismatch = bool(expected_unit and obs_unit and expected_unit.lower() != obs_unit.lower())
        stage_mismatch = bool(expected_stage and obs_stage and expected_stage.lower() != obs_stage.lower())
        if unit_mismatch or stage_mismatch:
            reason_parts = []
            if unit_mismatch:
                reason_parts.append(f"incompatible unit '{obs_unit}' vs expected '{expected_unit}'")
            if stage_mismatch:
                reason_parts.append(f"unrelated manufacturing stage '{obs_stage}' vs expected '{expected_stage}'")
            reason_str = " and ".join(reason_parts)
            warn_msg = (
                f"Excluded batch {bid} observation ({vals[0]} {obs_unit or 'unitless'}, stage='{obs_stage or 'N/A'}') "
                f"from '{pname}' comparison due to {reason_str}."
            )
            p["compatibility_warnings"].append(warn_msg)
            p["excluded_incompatible"].append({
                "batch_id": bid,
                "parameter_name": pname,
                "observed_value": vals[0],
                "unit": obs_unit,
                "process_step": obs_stage,
                "reason": reason_str,
            })
            continue

        if not p["unit"] and obs_unit:
            p["unit"] = obs_unit
        if not p["process_step"] and obs_stage:
            p["process_step"] = obs_stage

        b = p["batches"].setdefault(bid, {
            "values": [], "dates": [], "lower_limit": None, "upper_limit": None, "target_value": None,
            "recorded_ool": 0, "recorded_oos": 0, "observation_ids": [], "source_documents": set(), "dataset_ids": set(),
            "equipment_ids": set(), "source_page_refs": set(), "recorded_timestamps": [],
            "confidences": [], "verification_statuses": [], "observations_detail": [],
        })
        val0 = vals[0]
        b["values"].append(val0)
        d = _to_date(o.get("manufacturing_date"))
        if d:
            b["dates"].append(d)
        for lim in ("lower_limit", "upper_limit", "target_value"):
            if b[lim] is None and o.get(lim) is not None:
                b[lim] = clean_values([o.get(lim)])[0] if clean_values([o.get(lim)]) else None

        lo_lim = b["lower_limit"]
        hi_lim = b["upper_limit"]
        outside_lim = (lo_lim is not None and val0 < lo_lim) or (hi_lim is not None and val0 > hi_lim)
        # Constraint: Never classify manufacturing parameter (CPP) excursions as analytical OOS
        if p["parameter_type"] == "CPP":
            is_ool = bool(o.get("is_ool") or outside_lim)
            is_oos = False
        else:
            is_ool = False
            is_oos = bool(o.get("is_oos") or outside_lim)

        b["recorded_ool"] += 1 if is_ool else 0
        b["recorded_oos"] += 1 if is_oos else 0
        if o.get("observation_id"):
            b["observation_ids"].append(o["observation_id"])
        if o.get("source_doc_filename"):
            b["source_documents"].add(o["source_doc_filename"])
        if o.get("dataset_id"):
            b["dataset_ids"].add(o["dataset_id"])
        eq_id = str(o.get("equipment_id") or "").strip()
        if eq_id:
            b["equipment_ids"].add(eq_id)
        page_ref = str(o.get("source_page_ref") or "").strip()
        if page_ref:
            b["source_page_refs"].add(page_ref)
        rec_ts = str(o.get("recorded_timestamp") or "").strip()
        if rec_ts:
            b["recorded_timestamps"].append(rec_ts)
        conf_val = float(o.get("extraction_confidence") if o.get("extraction_confidence") is not None else 0.95)
        ver_stat = str(o.get("verification_status") or ("AUTO_VERIFIED" if conf_val >= 0.85 else "UNCERTAIN"))
        b["confidences"].append(conf_val)
        b["verification_statuses"].append(ver_stat)
        b["observations_detail"].append({
            "observation_id": o.get("observation_id"),
            "batch_id": bid,
            "product_id": o.get("product_id"),
            "parameter_name": pname,
            "parameter_type": p["parameter_type"],
            "process_step": p["process_step"],
            "equipment_id": eq_id or None,
            "replicate_no": o.get("replicate_no", len(b["values"])),
            "observed_value": _r(val0),
            "unit": p["unit"],
            "lower_limit": lo_lim,
            "upper_limit": hi_lim,
            "target_value": b["target_value"],
            "is_ool": is_ool,
            "is_oos": is_oos,
            "manufacturing_date": d.isoformat() if d else None,
            "recorded_timestamp": rec_ts or (f"{d.isoformat()}T08:30:00" if d else None),
            "source_doc_filename": o.get("source_doc_filename"),
            "source_page_ref": page_ref or "Page 1",
            "source_doc_id": o.get("source_doc_id"),
            "source_file_hash": o.get("source_file_hash"),
            "extraction_confidence": round(conf_val, 2),
            "verification_status": ver_stat,
            "verified_by": o.get("verified_by"),
        })
    return params


def _order_key(item: Tuple[str, Dict[str, Any]]) -> Tuple[int, str, str]:
    bid, b = item
    d = min(b["dates"]) if b["dates"] else None
    return (0 if d else 1, d.isoformat() if d else "", bid)


def _analyse_parameter(pname: str, pdata: Dict[str, Any], current: set, baseline: set,
                       cfg: Dict[str, Any]) -> Dict[str, Any]:
    alpha = cfg["alpha"]
    cl = cfg["confidence_level"]
    warnings: List[str] = list(pdata.get("compatibility_warnings") or [])
    alerts: List[Dict[str, Any]] = []
    unit = pdata["unit"]

    ordered = sorted(pdata["batches"].items(), key=_order_key)
    batch_rows: List[Dict[str, Any]] = []
    for bid, b in ordered:
        role = "current" if bid in current else ("baseline" if bid in baseline else "cohort")
        d = describe(b["values"], confidence_level=cl)
        lo, hi = b["lower_limit"], b["upper_limit"]
        outside_limits = sum(1 for v in b["values"] if (lo is not None and v < lo) or (hi is not None and v > hi))
        ver_list = b.get("verification_statuses") or []
        if "UNCERTAIN" in ver_list:
            b_ver_status = "UNCERTAIN"
        elif "USER_VERIFIED" in ver_list:
            b_ver_status = "USER_VERIFIED"
        else:
            b_ver_status = "AUTO_VERIFIED"
        batch_rows.append({
            "batch_id": bid, "role": role,
            "manufacturing_date": min(b["dates"]).isoformat() if b["dates"] else None,
            "recorded_timestamp": min(b["recorded_timestamps"]) if b.get("recorded_timestamps") else None,
            "process_step": pdata.get("process_step"),
            "equipment_ids": sorted(b.get("equipment_ids") or []),
            "source_page_refs": sorted(b.get("source_page_refs") or []),
            "min_confidence": round(min(b["confidences"]), 2) if b.get("confidences") else 0.95,
            "uncertain_count": sum(1 for s in ver_list if s == "UNCERTAIN"),
            "verification_status": b_ver_status,
            "n": d["n"], "mean": d["mean"], "std_dev": d["std_dev"], "variance": d["variance"], "rsd_pct": d["rsd_pct"],
            "min": d["min"], "max": d["max"], "median": d["median"], "ci_lower": d["ci_lower"], "ci_upper": d["ci_upper"],
            "values": [_r(v) for v in b["values"]],
            "lower_limit": lo, "upper_limit": hi, "target_value": b["target_value"],
            "values_outside_recorded_limits": outside_limits,
            "recorded_ool_flags": b["recorded_ool"], "recorded_oos_flags": b["recorded_oos"],
            "observation_ids": b["observation_ids"], "source_documents": sorted(b["source_documents"]),
            "dataset_ids": sorted(b["dataset_ids"]),
            "observations_detail": b.get("observations_detail") or [],
            "outlier_flags": [], "signals": [],
        })

    by_id = {r["batch_id"]: r for r in batch_rows}
    cur_rows = [r for r in batch_rows if r["role"] == "current"]
    base_rows = [r for r in batch_rows if r["role"] == "baseline"]
    cur_means = [r["mean"] for r in cur_rows]
    base_means = [r["mean"] for r in base_rows]
    all_means = [r["mean"] for r in batch_rows]
    has_baseline = len(base_rows) > 0

    # ---- Summaries --------------------------------------------------------------
    baseline_summary = describe(base_means, cl) if has_baseline else None
    current_summary = describe(cur_means, cl)
    cohort_summary = describe(all_means, cl)
    all_individual = describe([v for r in batch_rows for v in r["values"]], cl)
    reference_mean = baseline_summary["mean"] if has_baseline and baseline_summary["mean"] is not None else cohort_summary["mean"]
    reference_label = "baseline mean of batch means" if has_baseline else "cohort mean of batch means"

    pooled_base = pooled_standard_deviation([by_id[r["batch_id"]]["values"] for r in base_rows]) if has_baseline else None
    pooled_all = pooled_standard_deviation([r["values"] for r in batch_rows])
    reference_within_sd = (pooled_base or {}).get("pooled_sd") if has_baseline else pooled_all.get("pooled_sd")

    for r in batch_rows:
        r["pct_diff_from_reference"] = percent_difference(r["mean"], reference_mean)
        r["sd_ratio_to_reference"] = (_r(r["std_dev"] / reference_within_sd, 4)
                                      if r["std_dev"] is not None and reference_within_sd else None)
        for od in r.get("observations_detail") or []:
            od["pct_variation_vs_baseline"] = percent_difference(od.get("observed_value"), reference_mean)

    between_rsd = cohort_summary["rsd_pct"]
    range_pct = (_r((cohort_summary["max"] - cohort_summary["min"]) / abs(reference_mean) * 100.0, 4)
                 if reference_mean not in (None, 0) and cohort_summary["n"] >= 2 else None)

    replicated = [r for r in batch_rows if r["n"] >= 2]
    if not replicated:
        warnings.append("Each batch has a single reading; within-batch SD/RSD and within-batch variance tests are not available. "
                        "Upload individual replicate readings to enable them.")

    # ---- Normality (assumption check on batch means) ----------------------------
    normality = {}
    if cfg["check_normality"]:
        if has_baseline:
            normality["baseline"] = normality_test(base_means, alpha)
        normality["current"] = normality_test(cur_means, alpha)
        normality["cohort"] = normality_test(all_means, alpha)
        for k, v in normality.items():
            if v.get("normality_rejected"):
                warnings.append(f"Normality of {k} batch means rejected (Shapiro-Wilk p = {v['p_value']}); "
                                "interpret t-test/TOST/Grubbs with caution or rely on robust methods.")

    # ---- Group comparison: current vs baseline (batch means) --------------------
    comparison: Dict[str, Any] = {"performed": False}
    min_g = cfg["min_batches_for_group_tests"]
    if has_baseline and len(cur_means) >= min_g and len(base_means) >= min_g:
        var_means = variance_homogeneity_test([cur_means, base_means], cfg["variance_test"], alpha, ["current", "baseline"])
        variant = cfg["t_test_variant"]
        variant_reason = f"configured ({variant})"
        if variant == "auto":
            if var_means.get("status") == "VALID" and not var_means.get("variances_differ"):
                variant, variant_reason = "student", "auto: variance test non-significant -> pooled Student's t"
            else:
                variant, variant_reason = "welch", "auto: variance test significant or not assessable -> Welch's t"
        ttest = two_sample_t_test(cur_means, base_means, variant, alpha, cl, "Current batches", "Baseline batches")
        ttest["variant_selection"] = variant_reason
        comparison = {"performed": True, "unit_of_analysis": "batch mean", "t_test": ttest, "variance_test_between_groups": var_means}

        margin_val = cfg.get("equivalence_margin_value")
        if margin_val is not None and margin_val > 0:
            if cfg["equivalence_margin_mode"] == "percent_of_baseline":
                if baseline_summary["mean"] and abs(baseline_summary["mean"]) > 0:
                    m = abs(baseline_summary["mean"]) * margin_val / 100.0
                    tost = tost_equivalence_test(cur_means, base_means, -m, m, alpha)
                    tost["margin_definition"] = f"+/-{margin_val}% of baseline mean ({_r(m, 6)} {unit})"
                else:
                    tost = {"status": "INVALID_MARGIN", "message": "Baseline mean is zero; percent margin undefined."}
            else:
                tost = tost_equivalence_test(cur_means, base_means, -margin_val, margin_val, alpha)
                tost["margin_definition"] = f"+/-{margin_val} {unit} (absolute)"
            comparison["tost"] = tost
        else:
            comparison["tost"] = {"status": "NOT_CONFIGURED",
                                  "message": "No equivalence margin configured for this parameter. TOST requires a scientifically "
                                             "justified margin (configure equivalence_margin_value)."}

        if ttest.get("status") == "VALID" and ttest.get("is_significant"):
            alerts.append({
                "type": "GROUP_MEAN_SHIFT", "severity": "WATCH", "batch_id": None,
                "observed_value": ttest["mean_a"], "baseline_value": ttest["mean_b"],
                "message": f"Mean of current batches differs from baseline for {pname} "
                           f"(diff {ttest['diff_mean']} {unit}, p = {ttest['p_value']}).",
                "evidence": [{"method": ttest["method"], "statistic": ttest["t_statistic"], "p_value": ttest["p_value"],
                              "threshold": f"alpha = {alpha}",
                              "detail": f"{cl:g}% CI of difference [{ttest['ci_diff_lower']}, {ttest['ci_diff_upper']}]"}],
                "section": "comparison",
            })
        tost = comparison.get("tost", {})
        if tost.get("status") == "VALID" and not tost.get("is_equivalent"):
            alerts.append({
                "type": "EQUIVALENCE_NOT_DEMONSTRATED", "severity": "INFO", "batch_id": None,
                "observed_value": tost.get("mean_test"), "baseline_value": tost.get("mean_reference"),
                "message": f"Equivalence of current vs baseline means not demonstrated for {pname} ({tost.get('margin_definition')}).",
                "evidence": [{"method": tost["method"], "statistic": None, "p_value": tost.get("p_tost"),
                              "threshold": f"alpha = {alpha}",
                              "detail": f"{tost.get('ci_level')}% CI [{tost.get('ci_lower')}, {tost.get('ci_upper')}]"}],
                "section": "comparison",
            })
    elif has_baseline:
        comparison["reason"] = (f"Group t-test/TOST need >= {min_g} batches in each group "
                                f"(current: {len(cur_means)}, baseline: {len(base_means)}). "
                                "Single batches are assessed against the baseline prediction interval instead.")
    else:
        comparison["reason"] = "No historical baseline selected; cohort-only analysis performed."

    # ---- Within-batch variance homogeneity -------------------------------------
    min_rep = cfg["min_replicates_for_variance_tests"]
    var_groups = [r for r in batch_rows if r["n"] >= min_rep]
    within_var_test = variance_homogeneity_test([r["values"] for r in var_groups], cfg["variance_test"], alpha,
                                                [r["batch_id"] for r in var_groups])
    if within_var_test.get("status") == "VALID" and within_var_test.get("variances_differ"):
        alerts.append({
            "type": "VARIANCE_HETEROGENEITY", "severity": "WATCH", "batch_id": None,
            "observed_value": None, "baseline_value": None,
            "message": f"Within-batch variability differs across batches for {pname}.",
            "evidence": [{"method": within_var_test["method"], "statistic": within_var_test["statistic"],
                          "p_value": within_var_test["p_value"], "threshold": f"alpha = {alpha}",
                          "detail": f"{within_var_test['groups_used']} batches with >= {min_rep} replicates"}],
            "section": "variability",
        })

    # Per-batch elevated variability vs reference (current batches, or all batches in cohort mode)
    ratio_thr = cfg["rsd_ratio_alert"]
    targets = cur_rows if has_baseline else batch_rows
    ref_groups = base_rows if has_baseline else batch_rows
    for r in targets:
        if r["sd_ratio_to_reference"] is None or r["n"] < min_rep:
            continue
        if r["sd_ratio_to_reference"] >= ratio_thr:
            evidence = [{"method": "SD ratio vs pooled reference within-batch SD", "statistic": r["sd_ratio_to_reference"],
                         "p_value": None, "threshold": f">= {ratio_thr}",
                         "detail": f"batch SD {r['std_dev']} vs pooled reference SD {_r(reference_within_sd)} "
                                   f"(batch RSD {r['rsd_pct']}%)"}]
            # Brown-Forsythe style: abs deviations from each batch's own median, batch vs pooled reference.
            others = [g for g in ref_groups if g["batch_id"] != r["batch_id"] and g["n"] >= 2]
            if others:
                dev_batch = list(np.abs(np.array(r["values"]) - np.median(r["values"])))
                dev_ref = [float(abs(v - np.median(g["values"]))) for g in others for v in g["values"]]
                from scipy import stats as _st
                if np.ptp(dev_batch + dev_ref) > 0:
                    f_stat, p_bf = _st.f_oneway(dev_batch, dev_ref)
                    evidence.append({"method": "Brown-Forsythe (batch vs pooled reference, per-batch median centring)",
                                     "statistic": _r(float(f_stat), 4), "p_value": _r(float(p_bf), 6),
                                     "threshold": f"alpha = {alpha}", "detail": f"{len(others)} reference batches"})
            significant = any(e.get("p_value") is not None and e["p_value"] < alpha for e in evidence[1:])
            r["signals"].append("ELEVATED_WITHIN_BATCH_VARIABILITY")
            alerts.append({
                "type": "ELEVATED_WITHIN_BATCH_VARIABILITY", "severity": "ALERT" if significant else "WATCH",
                "batch_id": r["batch_id"], "observed_value": r["rsd_pct"],
                "baseline_value": (_r(reference_within_sd / abs(reference_mean) * 100.0, 4)
                                   if reference_within_sd and reference_mean else None),
                "value_kind": "RSD %",
                "message": f"Batch {r['batch_id']} shows elevated within-batch variability for {pname} "
                           f"(SD ratio {r['sd_ratio_to_reference']}x reference).",
                "evidence": evidence, "section": "variability",
            })

    # ---- Outlier screens on batch means -----------------------------------------
    methods = set(cfg["outlier_methods"])
    outlier_results: Dict[str, Any] = {}
    min_out = cfg["min_batches_for_outlier_tests"]
    outlier_evidence: Dict[str, List[Dict[str, Any]]] = {}

    def add_ev(bid: str, ev: Dict[str, Any]) -> None:
        outlier_evidence.setdefault(bid, []).append(ev)

    if len(all_means) >= min_out:
        if "tukey_iqr" in methods:
            tf = tukey_fences(all_means, cfg["tukey_iqr_multiplier"])
            outlier_results["tukey_iqr"] = {k: v for k, v in tf.items() if k != "outlier_indices"}
            for i in tf.get("outlier_indices", []):
                add_ev(batch_rows[i]["batch_id"], {"method": f"Tukey IQR fences (k = {cfg['tukey_iqr_multiplier']})",
                                                   "statistic": batch_rows[i]["mean"], "p_value": None,
                                                   "threshold": f"[{tf['lower_fence']}, {tf['upper_fence']}]"})
        if "modified_z" in methods:
            mz = modified_z_scores(all_means)
            outlier_results["modified_z"] = {"status": mz["status"], "median": mz.get("median"), "mad": mz.get("mad"),
                                             "threshold": cfg["modified_z_threshold"],
                                             "scale_estimator": mz.get("scale_estimator")}
            for i, s in enumerate(mz.get("scores") or []):
                batch_rows[i]["modified_z"] = s
                if s is not None and abs(s) > cfg["modified_z_threshold"]:
                    add_ev(batch_rows[i]["batch_id"], {"method": "Modified z-score (median/MAD)", "statistic": s,
                                                       "p_value": None, "threshold": f"|M| > {cfg['modified_z_threshold']}"})
        if "grubbs" in methods:
            gr = grubbs_test(all_means, alpha)
            norm_rej = (normality.get("cohort") or {}).get("normality_rejected")
            gr["assumption_note"] = ("Cohort normality rejected; Grubbs result reported but not used for alerts."
                                     if norm_rej else "Assumes approximately normal batch means.")
            outlier_results["grubbs"] = gr
            if gr.get("status") == "VALID" and gr.get("is_outlier") and not norm_rej:
                i = gr["suspect_index"]
                add_ev(batch_rows[i]["batch_id"], {"method": "Grubbs test (two-sided)", "statistic": gr["g_statistic"],
                                                   "p_value": None, "threshold": f"G > {gr['g_critical']} (alpha = {alpha})"})
    else:
        outlier_results["note"] = f"Cohort outlier screens need >= {min_out} batches (have {len(all_means)})."

    pi = None
    if "baseline_prediction_interval" in methods and has_baseline:
        pi = prediction_interval(base_means, cfg["prediction_interval_level"])
        outlier_results["baseline_prediction_interval"] = pi
        if pi.get("status") == "VALID":
            for r in cur_rows:
                if r["mean"] is not None and (r["mean"] < pi["lower"] or r["mean"] > pi["upper"]):
                    add_ev(r["batch_id"], {"method": f"{cfg['prediction_interval_level']:g}% baseline prediction interval",
                                           "statistic": r["mean"], "p_value": None,
                                           "threshold": f"[{pi['lower']}, {pi['upper']}]"})

    # ---- Control chart (I-MR on batch means, chronological) ---------------------
    min_lim = cfg["min_baseline_batches_for_limits"]
    use_phase2 = has_baseline and len(base_means) >= min_lim
    if has_baseline and not use_phase2:
        warnings.append(f"Baseline has {len(base_means)} batches (< {min_lim}); control limits estimated from all plotted batches (Phase I).")
    if use_phase2 and len(base_means) < cfg["recommended_baseline_batches_for_limits"]:
        warnings.append(f"Control limits based on {len(base_means)} baseline batches; >= "
                        f"{cfg['recommended_baseline_batches_for_limits']} recommended for stable limits.")
    chart = individuals_moving_range_chart(
        all_means, [r["batch_id"] for r in batch_rows],
        reference_values=base_means if use_phase2 else None,
        sigma_multiplier=cfg["control_chart_sigma_multiplier"],
        run_rules=cfg["control_chart_run_rules"],
    )
    for sig in chart.get("signals", []):
        bid = sig["label"]
        if sig["rule"] == 1:
            add_ev(bid, {"method": "I-MR control chart (rule 1)", "statistic": sig["value"], "p_value": None,
                         "threshold": f"[{chart['lcl']}, {chart['ucl']}]"})
        else:
            by_id[bid]["signals"].append(f"RUN_RULE_{sig['rule']}")
            alerts.append({
                "type": "CONTROL_CHART_SIGNAL", "severity": "WATCH", "batch_id": bid,
                "observed_value": sig["value"], "baseline_value": chart.get("center_line"),
                "message": f"Nelson rule {sig['rule']} signal at batch {bid} for {pname}: {sig['name']}.",
                "evidence": [{"method": f"I-MR chart, Nelson rule {sig['rule']}", "statistic": sig["value"], "p_value": None,
                              "threshold": sig["name"]}],
                "section": "control_chart",
            })

    # Consolidate outlier evidence into one alert per batch
    for bid, evs in outlier_evidence.items():
        r = by_id[bid]
        r["outlier_flags"] = [e["method"] for e in evs]
        n_methods = len({e["method"].split(" (")[0] for e in evs})
        beyond_limits = any(e["method"].startswith("I-MR") for e in evs)
        alerts.append({
            "type": "BATCH_MEAN_OUTLIER", "severity": "ALERT" if (n_methods >= 2 or beyond_limits) else "WATCH",
            "batch_id": bid, "observed_value": r["mean"], "baseline_value": reference_mean,
            "message": f"Batch {bid} mean for {pname} ({r['mean']} {unit}) is atypical relative to the {reference_label} "
                       f"({reference_mean} {unit}); flagged by {n_methods} method(s).",
            "evidence": evs, "section": "outliers",
        })

    # Optional practical % shift alert
    shift_thr = cfg.get("mean_shift_pct_alert")
    if shift_thr is not None:
        for r in targets:
            if r["pct_diff_from_reference"] is not None and abs(r["pct_diff_from_reference"]) >= shift_thr:
                alerts.append({
                    "type": "MEAN_SHIFT_PCT", "severity": "WATCH", "batch_id": r["batch_id"],
                    "observed_value": r["mean"], "baseline_value": reference_mean,
                    "message": f"Batch {r['batch_id']} mean differs by {r['pct_diff_from_reference']}% from the {reference_label}.",
                    "evidence": [{"method": "Percent difference from reference", "statistic": r["pct_diff_from_reference"],
                                  "p_value": None, "threshold": f"|%| >= {shift_thr}"}],
                    "section": "batches",
                })

    # Recorded limit excursions (data fact, not a statistical inference)
    is_cpp = pdata["parameter_type"] == "CPP"
    for r in batch_rows:
        n_ex = r["values_outside_recorded_limits"]
        if n_ex or r["recorded_ool_flags"] or (not is_cpp and r["recorded_oos_flags"]):
            ex_label = "OOL (Out of Operating Limit — Manufacturing Process Excursion, NOT Analytical OOS)" if is_cpp else "OOS (Analytical Specification Excursion)"
            alerts.append({
                "type": "RECORDED_LIMIT_EXCURSION", "severity": "ALERT", "batch_id": r["batch_id"],
                "observed_value": r["min"] if (r["lower_limit"] is not None and r["min"] is not None and r["min"] < r["lower_limit"]) else r["max"],
                "baseline_value": reference_mean,
                "excursion_classification": "OOL" if is_cpp else "OOS",
                "message": f"Batch {r['batch_id']}: {n_ex} reading(s) outside approved limits "
                           f"[{r['lower_limit']}, {r['upper_limit']}] {unit} for {pname} — classified as {ex_label}. "
                           f"Verify against original BMR evidence ({', '.join(r['source_documents']) or 'BMR'}, {', '.join(r['source_page_refs']) or 'Page 1'}).",
                "evidence": [{"method": "Comparison with approved operating limits in BMR", "statistic": n_ex, "p_value": None,
                              "threshold": f"[{r['lower_limit']}, {r['upper_limit']}] {unit}"}],
                "section": "batches",
            })

    # Finalise alerts and link every finding to its original BMR evidence
    all_docs = sorted({doc for r in batch_rows for doc in r["source_documents"]})
    all_pages = sorted({pg for r in batch_rows for pg in r["source_page_refs"]})
    all_eqs = sorted({eq for r in batch_rows for eq in r["equipment_ids"]})
    for a in alerts:
        a["parameter_name"] = pname
        a["parameter_type"] = pdata["parameter_type"]
        a["unit"] = unit
        a["process_step"] = pdata.get("process_step")
        a.setdefault("value_kind", "batch mean" if a.get("batch_id") else "group statistic")
        a["id"] = _alert_id(pname, a["type"], a.get("batch_id"))
        b_row = by_id.get(a.get("batch_id")) if a.get("batch_id") else None
        a["evidence_links"] = {
            "source_documents": b_row["source_documents"] if b_row else all_docs,
            "source_page_refs": b_row["source_page_refs"] if b_row else all_pages,
            "equipment_ids": b_row["equipment_ids"] if b_row else all_eqs,
            "observation_ids": b_row["observation_ids"] if b_row else [],
            "process_step": pdata.get("process_step"),
        }
        a["navigation"] = {"parameter_name": pname, "batch_id": a.get("batch_id"), "section": a.pop("section", "batches")}
        a["disposition_note"] = DISPOSITION_NOTE
        a["review_status"] = "PENDING_QA_REVIEW"

    limits = next(((r["lower_limit"], r["upper_limit"], r["target_value"]) for r in batch_rows
                   if r["lower_limit"] is not None or r["upper_limit"] is not None), (None, None, None))
    return {
        "parameter_name": pname,
        "parameter_type": pdata["parameter_type"],
        "unit": unit,
        "process_step": pdata.get("process_step"),
        "effective_config": cfg,
        "recorded_limits": {"lower_limit": limits[0], "upper_limit": limits[1], "target_value": limits[2]},
        "batch_count": {"current": len(cur_rows), "baseline": len(base_rows),
                        "cohort_only": len([r for r in batch_rows if r["role"] == "cohort"]), "total": len(batch_rows)},
        "summary": {
            "reference": reference_label,
            "reference_mean": reference_mean,
            "baseline_between_batch": baseline_summary,
            "current_between_batch": current_summary,
            "cohort_between_batch": cohort_summary,
            "all_individual_readings": all_individual,
            "between_batch_rsd_pct": between_rsd,
            "range_pct_of_reference": range_pct,
            "pooled_within_batch_sd_baseline": pooled_base,
            "pooled_within_batch_sd_all": pooled_all,
        },
        "batches": batch_rows,
        "excluded_incompatible": pdata.get("excluded_incompatible") or [],
        "normality": normality,
        "comparison": comparison,
        "within_batch_variance_test": within_var_test,
        "outliers": outlier_results,
        "control_chart": chart,
        "alerts": alerts,
        "warnings": warnings,
    }


def _correlations(param_results: List[Dict[str, Any]], cfg: Dict[str, Any]) -> Dict[str, Any]:
    cpps = [p for p in param_results if p["parameter_type"] == "CPP"]
    cqas = [p for p in param_results if p["parameter_type"] == "CQA"]
    out: Dict[str, Any] = {
        "unit_of_analysis": "batch mean",
        "disclaimer": "Correlation indicates association, not causation. Associations may be driven by confounders "
                      "(e.g., material lot, equipment, season) and must be confirmed through designed experiments or "
                      "mechanistic justification before any control-strategy change.",
        "pairs": [],
    }
    if not cpps or not cqas:
        out["status"] = "NOT_AVAILABLE"
        out["message"] = "QbD correlation requires at least one CPP and one CQA parameter in the selected data."
        return out

    pairs = []
    for x in cpps:
        xm = {b["batch_id"]: (b["mean"], b["role"]) for b in x["batches"]}
        for y in cqas:
            ym = {b["batch_id"]: b["mean"] for b in y["batches"]}
            common = [bid for bid in xm if bid in ym]
            res = correlation_analysis([xm[b][0] for b in common], [ym[b] for b in common], cfg["confidence_level"])
            if res["n_pairs"] < cfg["min_pairs_for_correlation"] and res["status"] == "VALID":
                res = {**res, "status": "INSUFFICIENT_DATA",
                       "message": f"{res['n_pairs']} paired batches (< {cfg['min_pairs_for_correlation']} configured minimum)."}
            pairs.append({
                "cpp": x["parameter_name"], "cpp_unit": x["unit"], "cqa": y["parameter_name"], "cqa_unit": y["unit"],
                **res,
                "points": [{"batch_id": b, "x": xm[b][0], "y": ym[b], "role": xm[b][1]} for b in common],
            })

    valid = [p for p in pairs if p["status"] == "VALID"]
    if cfg["correlation_multiplicity_correction"] == "benjamini_hochberg":
        adj = benjamini_hochberg([p["pearson_p"] for p in valid])
        for p, a in zip(valid, adj):
            p["pearson_p_adjusted"] = a
        out["multiplicity_correction"] = f"Benjamini-Hochberg FDR across {len(valid)} CPP x CQA tests"
    else:
        for p in valid:
            p["pearson_p_adjusted"] = p["pearson_p"]
        out["multiplicity_correction"] = "none"

    for p in pairs:
        if p["status"] != "VALID":
            p["association"] = "NOT_ASSESSED"
            continue
        strong = abs(p["pearson_r"]) >= cfg["correlation_min_abs_r"]
        sig = p["pearson_p_adjusted"] is not None and p["pearson_p_adjusted"] < cfg["alpha"]
        p["association"] = "POTENTIAL_ASSOCIATION" if (strong and sig) else (
            "WEAK_OR_NOT_SIGNIFICANT" if not sig else "SIGNIFICANT_BUT_BELOW_MIN_R")
        if abs((p.get("spearman_rho") or 0) - (p.get("pearson_r") or 0)) > 0.3:
            p["note"] = "Pearson and Spearman disagree; relationship may be non-linear or driven by influential points."
    pairs.sort(key=lambda p: (p["status"] != "VALID", -(abs(p.get("pearson_r") or 0))))
    out["pairs"] = pairs
    out["status"] = "VALID"
    out["criteria"] = {"alpha": cfg["alpha"], "min_abs_r": cfg["correlation_min_abs_r"],
                       "min_pairs": cfg["min_pairs_for_correlation"]}
    return out


def run_variability_analysis(
    observations: Sequence[Dict[str, Any]],
    current_batch_ids: Optional[Sequence[str]] = None,
    baseline_batch_ids: Optional[Sequence[str]] = None,
    parameter_names: Optional[Sequence[str]] = None,
    config: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Runs the full batch-to-batch variability analysis.

    observations: dicts with keys batch_id, parameter_name, parameter_type (CPP|CQA), value, unit,
        manufacturing_date, replicate_no, lower_limit, upper_limit, target_value, is_ool, is_oos,
        observation_id, dataset_id, source_doc_filename.
    current_batch_ids: batches under evaluation. If empty, every batch not in the baseline is "current".
    baseline_batch_ids: historical reference batches (may be empty -> cohort-only analysis).
    """
    cfg = merge_config(config)
    errors = validate_config(cfg)
    if errors:
        raise ValueError("Invalid analysis configuration: " + "; ".join(errors))

    baseline = {str(b) for b in (baseline_batch_ids or [])}
    current = {str(b) for b in (current_batch_ids or [])}
    overlap = current & baseline
    if overlap:
        raise ValueError(f"Batches cannot be both current and baseline: {sorted(overlap)}")

    obs = [o for o in observations if not parameter_names or o.get("parameter_name") in set(parameter_names)]
    present_batches = {str(o.get("batch_id")) for o in obs}
    selected = current | baseline
    if selected:
        obs = [o for o in obs if str(o.get("batch_id")) in selected]
    if not current:
        current = {str(o.get("batch_id")) for o in obs} - baseline

    global_warnings: List[str] = []
    missing = sorted(selected - present_batches)
    if missing:
        global_warnings.append(f"Selected batches without data for the chosen parameters: {missing}")
    if not baseline:
        global_warnings.append("No historical baseline selected: results describe the selected cohort only.")

    grouped = _group_observations(obs)
    for d in grouped.values():
        for cw in d.get("compatibility_warnings") or []:
            if cw not in global_warnings:
                global_warnings.append(cw)
    param_results = [_analyse_parameter(p, d, current, baseline, _param_cfg(cfg, p)) for p, d in grouped.items()]
    alerts = [a for p in param_results for a in p["alerts"]]
    sev_order = {"ALERT": 0, "WATCH": 1, "INFO": 2}
    alerts.sort(key=lambda a: (sev_order.get(a["severity"], 3), a["parameter_name"], str(a.get("batch_id") or "")))

    all_batches = sorted({b["batch_id"] for p in param_results for b in p["batches"]})
    return {
        "engine": "Batch-to-Batch Process Variability Engine",
        "engine_version": ENGINE_VERSION,
        "input_data_hash": compute_input_hash(obs, cfg, sorted(current), sorted(baseline)),
        "effective_config": cfg,
        "selection": {
            "current_batch_ids": sorted(current & set(all_batches)),
            "baseline_batch_ids": sorted(baseline & set(all_batches)),
            "parameters": [p["parameter_name"] for p in param_results],
            "observation_count": len(obs),
        },
        "overview": {
            "parameters_analysed": len(param_results),
            "batches_analysed": len(all_batches),
            "alerts_total": len(alerts),
            "alerts_by_severity": {s: sum(1 for a in alerts if a["severity"] == s) for s in ("ALERT", "WATCH", "INFO")},
            "batches_with_alerts": sorted({a["batch_id"] for a in alerts if a.get("batch_id")}),
        },
        "parameters": param_results,
        "alerts": alerts,
        "correlation": _correlations(param_results, cfg),
        "warnings": global_warnings,
        "methodology": METHODOLOGY,
        "limitations": LIMITATIONS,
        "disposition_note": DISPOSITION_NOTE,
    }


METHODOLOGY = [
    "Unit of analysis for between-batch statistics is the batch mean; replicate readings feed within-batch SD/RSD.",
    "Mean, sample SD (n-1), variance, RSD% = SD/|mean| x 100 (undefined for zero mean), t-based CI of the mean.",
    "Current vs baseline: two-sample t-test on batch means (Welch by default; Student only when configured or "
    "auto-selected after a non-significant variance test), CI of the difference, Hedges' g.",
    "Equivalence: TOST with Welch SE using a configured, justified margin; 100(1-2 alpha)% CI shown.",
    "Variance: Brown-Forsythe (median-centred Levene) by default, across batches (replicates) and between groups (batch means).",
    "Outliers: Tukey IQR fences, Iglewicz-Hoaglin modified z-score, Grubbs (only when normality is not rejected), "
    "and baseline prediction interval for single new batches.",
    "Control chart: I-MR on chronologically ordered batch means; Phase II limits from baseline when enough baseline batches exist; "
    "Nelson run rules as configured.",
    "QbD correlation: Pearson r (Fisher-z CI) and Spearman rho on batch means for every CPP x CQA pair, "
    "with Benjamini-Hochberg FDR correction.",
]

LIMITATIONS = [
    "Statistical signals are not specification failures and do not determine batch disposition.",
    "Tests on few batches have low power: non-significant results do not demonstrate equivalence or stability.",
    "Single-reading-per-batch data cannot support within-batch variability analysis.",
    "Batches are assumed independent; autocorrelated processes inflate false alarm rates on control charts.",
    "Multiple parameters are tested; per-parameter alpha is not adjusted for the number of parameters (correlations are FDR-adjusted).",
    "Correlation does not imply causation; confounding factors are not modelled.",
    "Results depend on the accuracy of source data extraction; verify flagged values against original records.",
]


def parse_tabular_observations(content: bytes, filename: str) -> List[Dict[str, Any]]:
    """
    Parses CSV or Excel (.xlsx) batch observation files into structured observation dicts.
    Supports both long format (one row per replicate reading) and multi-replicate columns
    (replicate_1..replicate_k or comma-separated values).
    """
    import csv
    import io

    lower_fn = (filename or "").lower()
    raw_rows: List[Dict[str, Any]] = []
    if lower_fn.endswith(".xlsx"):
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        ws = wb.active
        rows_iter = list(ws.iter_rows(values_only=True))
        if not rows_iter:
            return []
        headers = [str(h or "").strip().lower() for h in rows_iter[0]]
        for r in rows_iter[1:]:
            if not r or all(v is None or str(v).strip() == "" for v in r):
                continue
            raw_rows.append({headers[i]: r[i] for i in range(min(len(headers), len(r)))})
    else:
        text_content = content.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text_content))
        for r in reader:
            raw_rows.append({(k or "").strip().lower(): v for k, v in r.items()})

    def _pick(row: Dict[str, Any], *keys: str, default: Any = None) -> Any:
        for k in keys:
            if k in row and row[k] not in (None, ""):
                return row[k]
        return default

    def _float_or_none(v: Any) -> Optional[float]:
        vals = clean_values([v])
        return vals[0] if vals else None

    observations: List[Dict[str, Any]] = []
    rep_counter: Dict[Tuple[str, str], int] = {}

    for r in raw_rows:
        batch_id = str(_pick(r, "batch_id", "batch_no", "batch_number", "batch", default="")).strip()
        param_name = str(_pick(r, "parameter_name", "parameter", "cpp_cqa", "attribute", default="")).strip()
        if not batch_id or not param_name:
            continue
        p_type_raw = str(_pick(r, "parameter_type", "type", default="CPP")).strip().upper()
        if p_type_raw not in ("CPP", "CQA"):
            p_type_raw = "CQA" if any(x in param_name.lower() for x in ("assay", "dissolution", "uniformity", "impurity")) else "CPP"
        unit = _canon_unit(_pick(r, "unit", "uom", default="mm"))
        process_step = _canon_stage(_pick(r, "process_step", "step", "stage", "manufacturing_stage", default="Compression"))
        product_id = str(_pick(r, "product_id", "product_code", "material_code", default="")).strip() or None
        product_name = str(_pick(r, "product_name", "product", default="")).strip() or None
        equipment_id = str(_pick(r, "equipment_id", "equipment", "machine_id", "press_id", default="EQ-COMP-01")).strip().upper()
        mfg_date = _to_date(_pick(r, "manufacturing_date", "mfg_date", "date", "production_date"))
        rec_ts = str(_pick(r, "recorded_timestamp", "timestamp", "recorded_at", default="")).strip() or (f"{mfg_date.isoformat()}T08:30:00" if mfg_date else None)
        page_ref = str(_pick(r, "source_page_ref", "page_ref", "page", default="")).strip() or f"Row {len(observations) + 1}, Stage: {process_step}"
        conf_raw = _float_or_none(_pick(r, "extraction_confidence", "confidence"))
        conf = round(conf_raw, 2) if conf_raw is not None else 0.96
        ver_status = str(_pick(r, "verification_status", default=("AUTO_VERIFIED" if conf >= 0.85 else "UNCERTAIN"))).strip().upper()
        lo = _float_or_none(_pick(r, "lower_limit", "lsl", "min_limit"))
        hi = _float_or_none(_pick(r, "upper_limit", "usl", "max_limit"))
        target = _float_or_none(_pick(r, "target_value", "target"))

        # Check for replicate_1, replicate_2, ... columns
        rep_cols = sorted(
            [(int(k.split("_")[-1]), v) for k, v in r.items() if k.startswith("replicate_") and k.split("_")[-1].isdigit()],
            key=lambda x: x[0],
        )
        extracted_vals: List[Tuple[Optional[int], float]] = []
        if rep_cols:
            for rep_idx, rv in rep_cols:
                fv = _float_or_none(rv)
                if fv is not None:
                    extracted_vals.append((rep_idx, fv))
        else:
            raw_val = _pick(r, "observed_value", "value", "reading", "result", "values")
            if isinstance(raw_val, str) and (";" in raw_val or ("," in raw_val and raw_val.count(",") >= 1)):
                parts = [p.strip() for p in raw_val.replace(";", ",").split(",")]
                for idx_p, p in enumerate(parts, start=1):
                    fv = _float_or_none(p)
                    if fv is not None:
                        extracted_vals.append((idx_p, fv))
            else:
                fv = _float_or_none(raw_val)
                if fv is not None:
                    rep_explicit = _pick(r, "replicate_no", "replicate", "sample_no")
                    rep_int = int(float(rep_explicit)) if rep_explicit not in (None, "") and str(rep_explicit).strip().isdigit() else None
                    extracted_vals.append((rep_int, fv))

        for rep_idx, fv in extracted_vals:
            key = (batch_id, param_name)
            rep_counter[key] = rep_counter.get(key, 0) + 1
            final_rep = rep_idx if rep_idx is not None else rep_counter[key]
            outside = (lo is not None and fv < lo) or (hi is not None and fv > hi)
            mid = ((lo + hi) / 2.0) if (lo is not None and hi is not None) else (target or 0.0)
            observations.append({
                "batch_id": batch_id,
                "product_id": product_id,
                "product_name": product_name,
                "parameter_type": p_type_raw,
                "parameter_name": param_name,
                "process_step": process_step,
                "equipment_id": equipment_id,
                "observed_value": fv,
                "unit": unit,
                "target_value": target,
                "lower_limit": lo,
                "upper_limit": hi,
                "replicate_no": final_rep,
                "manufacturing_date": mfg_date,
                "recorded_timestamp": rec_ts,
                "is_ool": bool(outside and p_type_raw == "CPP"),
                "is_oos": bool(outside and p_type_raw == "CQA"),
                "deviation_amount": round(fv - mid, 4) if outside else 0.0,
                "source_doc_filename": filename,
                "source_page_ref": page_ref,
                "extraction_confidence": conf,
                "verification_status": ver_status,
            })

    return observations


def build_reference_multi_batch_datasets() -> List[Dict[str, Any]]:
    """
    Deterministic multi-batch datasets with replicate observations across CPPs and CQAs.
    Used to seed the database so multi-batch comparison, historical baseline vs current
    cohort evaluation, outlier/variability alerts, and QbD CPP-CQA correlations are
    backed by real database rows.
    """
    from datetime import timedelta

    rng = np.random.default_rng(20261103)
    base_date = date(2026, 5, 1)

    # Dataset 1: Metformin 500mg ER Tablets (16 batches: 10 historical baseline + 6 current campaign)
    met_batches = [f"MET-26{i:02d}" for i in range(1, 17)]
    met_obs: List[Dict[str, Any]] = []
    for idx, b_id in enumerate(met_batches):
        mfg_d = base_date + timedelta(days=idx * 6)
        is_current = idx >= 10
        # Introduce controlled process behavior:
        # - Batch MET-2612 (index 11): elevated within-batch variability on Tablet Thickness & Compression Force
        # - Batch MET-2614 (index 13): upward shift in Compression Force & Tablet Thickness, affecting Dissolution
        # - Subtle campaign shift in current batches on Compression Force (+0.75 kN)
        force_mean = 20.0 + (0.75 if is_current else 0.0) + (2.3 if idx == 13 else 0.0) + float(rng.normal(0, 0.22))
        force_sd = 0.85 if idx == 11 else 0.24

        thick_mean = 4.20 - 0.035 * (force_mean - 20.0) + (0.14 if idx == 13 else 0.0) + float(rng.normal(0, 0.008))
        thick_sd = 0.075 if idx == 11 else 0.015

        len_mean = 15.00 + float(rng.normal(0, 0.012))
        len_sd = 0.018

        diam_mean = 10.00 + float(rng.normal(0, 0.010))
        diam_sd = 0.014

        hard_mean = 11.5 + 0.55 * (force_mean - 20.0) + float(rng.normal(0, 0.15))
        hard_sd = 0.65 if idx == 11 else 0.18

        # CQAs correlated with CPPs (e.g. Dissolution negatively associated with excessive Compression Force; Assay stable)
        diss_mean = 92.5 - 1.85 * (force_mean - 20.0) + float(rng.normal(0, 0.6))
        diss_sd = 1.1
        assay_mean = 99.8 + 1.4 * (thick_mean - 4.20) + float(rng.normal(0, 0.35))
        assay_sd = 0.45
        wt_mean = 500.0 + 18.0 * (thick_mean - 4.20) + float(rng.normal(0, 1.2))
        wt_sd = 2.8 if idx == 11 else 1.4

        param_specs = [
            ("CPP", "Tablet Thickness", "Compression", "mm", 4.20, 4.00, 4.40, thick_mean, thick_sd),
            ("CPP", "Tablet Length", "Compression", "mm", 15.00, 14.80, 15.20, len_mean, len_sd),
            ("CPP", "Tablet Diameter", "Compression", "mm", 10.00, 9.85, 10.15, diam_mean, diam_sd),
            ("CPP", "Compression Force", "Compression", "kN", 20.0, 16.0, 24.0, force_mean, force_sd),
            ("CPP", "Tablet Hardness", "Compression", "kP", 11.5, 9.0, 15.0, hard_mean, hard_sd),
            ("CQA", "Assay", "Final QC Release", "%", 100.0, 95.0, 105.0, assay_mean, assay_sd),
            ("CQA", "Dissolution", "Final QC Release", "%", 92.0, 80.0, 100.0, diss_mean, diss_sd),
            ("CQA", "Weight Uniformity", "Compression", "mg", 500.0, 475.0, 525.0, wt_mean, wt_sd),
        ]
        for p_type, p_name, step, unit, target, lo, hi, mu, sd in param_specs:
            reps = rng.normal(mu, sd, size=6)
            for rep_i, val in enumerate(reps, start=1):
                v = round(float(val), 4)
                outside = v < lo or v > hi
                is_uncertain_sample = (idx in (11, 13) and rep_i == 1 and p_name in ("Tablet Thickness", "Compression Force"))
                conf_score = 0.74 if is_uncertain_sample else 0.96
                ver_stat = "UNCERTAIN" if is_uncertain_sample else "AUTO_VERIFIED"
                eq_code = "EQ-COMP-02" if idx >= 10 and step == "Compression" else ("EQ-COMP-01" if step == "Compression" else "EQ-QC-HPLC-01")
                page_no = 4 if step == "Compression" else 9
                met_obs.append({
                    "batch_id": b_id,
                    "product_id": "TAB-MET-500",
                    "parameter_type": p_type,
                    "parameter_name": p_name,
                    "process_step": step,
                    "equipment_id": eq_code,
                    "observed_value": v,
                    "unit": unit,
                    "target_value": target,
                    "lower_limit": lo,
                    "upper_limit": hi,
                    "replicate_no": rep_i,
                    "manufacturing_date": mfg_d,
                    "recorded_timestamp": f"{mfg_d.isoformat()}T0{8 + rep_i}:15:00",
                    "is_ool": bool(outside and p_type == "CPP"),
                    "is_oos": bool(outside and p_type == "CQA"),
                    "deviation_amount": round(v - target, 4) if outside else 0.0,
                    "source_doc_filename": f"eBMR_{b_id}_Metformin500ER.pdf",
                    "source_page_ref": f"Page {page_no}, Section 4.{rep_i} ({step})",
                    "extraction_confidence": conf_score,
                    "verification_status": ver_stat,
                })

    # Dataset 2: Paracetamol 500mg Tablets (12 batches: 8 baseline + 4 current)
    pcm_batches = [f"PCM-26{i:02d}" for i in range(1, 13)]
    pcm_obs: List[Dict[str, Any]] = []
    for idx, b_id in enumerate(pcm_batches):
        mfg_d = base_date + timedelta(days=idx * 7 + 3)
        force_mean = 18.5 + (1.6 if idx == 10 else 0.0) + float(rng.normal(0, 0.20))
        force_sd = 0.70 if idx == 9 else 0.22
        thick_mean = 4.15 - 0.025 * (force_mean - 18.5) + float(rng.normal(0, 0.009))
        thick_sd = 0.055 if idx == 9 else 0.013
        diam_mean = 11.00 + float(rng.normal(0, 0.011))
        len_mean = 16.00 + float(rng.normal(0, 0.013))
        assay_mean = 99.6 + 1.1 * (thick_mean - 4.15) + float(rng.normal(0, 0.30))
        diss_mean = 91.0 - 1.5 * (force_mean - 18.5) + float(rng.normal(0, 0.55))

        param_specs = [
            ("CPP", "Tablet Thickness", "Compression", "mm", 4.15, 3.95, 4.35, thick_mean, thick_sd),
            ("CPP", "Tablet Length", "Compression", "mm", 16.00, 15.80, 16.20, len_mean, 0.015),
            ("CPP", "Tablet Diameter", "Compression", "mm", 11.00, 10.85, 11.15, diam_mean, 0.012),
            ("CPP", "Compression Force", "Compression", "kN", 18.5, 15.0, 22.5, force_mean, force_sd),
            ("CQA", "Assay", "Final QC Release", "%", 100.0, 95.0, 105.0, assay_mean, 0.40),
            ("CQA", "Dissolution", "Final QC Release", "%", 90.0, 80.0, 100.0, diss_mean, 0.95),
        ]
        for p_type, p_name, step, unit, target, lo, hi, mu, sd in param_specs:
            reps = rng.normal(mu, sd, size=5)
            for rep_i, val in enumerate(reps, start=1):
                v = round(float(val), 4)
                outside = v < lo or v > hi
                is_uncertain_pcm = (idx in (9, 10) and rep_i == 1 and p_name in ("Tablet Thickness", "Compression Force"))
                conf_pcm = 0.76 if is_uncertain_pcm else 0.95
                ver_pcm = "UNCERTAIN" if is_uncertain_pcm else "AUTO_VERIFIED"
                eq_pcm = "EQ-COMP-03" if step == "Compression" else "EQ-QC-HPLC-02"
                page_pcm = 3 if step == "Compression" else 8
                pcm_obs.append({
                    "batch_id": b_id,
                    "product_id": "TAB-PCM-500",
                    "parameter_type": p_type,
                    "parameter_name": p_name,
                    "process_step": step,
                    "equipment_id": eq_pcm,
                    "observed_value": v,
                    "unit": unit,
                    "target_value": target,
                    "lower_limit": lo,
                    "upper_limit": hi,
                    "replicate_no": rep_i,
                    "manufacturing_date": mfg_d,
                    "recorded_timestamp": f"{mfg_d.isoformat()}T0{9 + rep_i}:00:00",
                    "is_ool": bool(outside and p_type == "CPP"),
                    "is_oos": bool(outside and p_type == "CQA"),
                    "deviation_amount": round(v - target, 4) if outside else 0.0,
                    "source_doc_filename": f"eBMR_{b_id}_Paracetamol500.pdf",
                    "source_page_ref": f"Page {page_pcm}, Section 3.{rep_i} ({step})",
                    "extraction_confidence": conf_pcm,
                    "verification_status": ver_pcm,
                })

    return [
        {
            "dataset_code": "BVD-2026-MET500",
            "title": "Metformin 500mg ER Campaign Cohort (16 Batches, 6 Replicates/Batch)",
            "product_name": "Metformin 500mg ER Tablets",
            "product_code": "TAB-MET-500",
            "batch_ids": met_batches,
            "baseline_batch_ids": met_batches[:10],
            "current_batch_ids": met_batches[10:],
            "notes": "Historical baseline (MET-2601..MET-2610) vs Current Campaign (MET-2611..MET-2616) with replicate CPP & CQA observations.",
            "observations": met_obs,
        },
        {
            "dataset_code": "BVD-2026-PCM500",
            "title": "Paracetamol 500mg Validation & Commercial Cohort (12 Batches, 5 Replicates/Batch)",
            "product_name": "Paracetamol 500mg Tablets",
            "product_code": "TAB-PCM-500",
            "batch_ids": pcm_batches,
            "baseline_batch_ids": pcm_batches[:8],
            "current_batch_ids": pcm_batches[8:],
            "notes": "Baseline batches (PCM-2601..PCM-2608) vs Current Campaign (PCM-2609..PCM-2612).",
            "observations": pcm_obs,
        },
    ]


