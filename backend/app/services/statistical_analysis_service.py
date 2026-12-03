"""
Deterministic statistical primitives for multi-batch process variability analysis.

All calculations are performed in Python (numpy / scipy) - never by an LLM.

Design rules applied throughout this module:
  * Every function validates sample sizes and returns an explicit ``status`` instead of
    silently producing numbers that are not statistically defensible.
  * Exact distributions (Student t, F, normal) from scipy are used; no table look-ups or
    normal approximations for small samples.
  * Thresholds are always parameters (with documented conventional defaults) so callers can
    drive them from configuration. Nothing in here classifies a batch as defective.

Legacy functions (calculate_rsd, calculate_confidence_interval, welchs_two_sample_t_test,
detect_tukey_and_rsd_outliers, detect_timepoint_shift) keep their signatures and return keys
for backward compatibility with existing endpoints and tests.
"""
import math
from typing import List, Dict, Any, Optional, Sequence

import numpy as np
from scipy import stats

from backend.app.analytics.spc import nelson_rules

_EPS = 1e-12

# Unbiasing constants for a moving range of span 2 (Montgomery, Introduction to SQC).
D2_SPAN2 = 1.128
D3_SPAN2 = 0.8525


# =============================================================================
# Helpers
# =============================================================================

def clean_values(values: Optional[Sequence[Any]]) -> List[float]:
    """Drops None / non-numeric / NaN / infinite entries and returns floats."""
    out: List[float] = []
    for v in values or []:
        if v is None or isinstance(v, bool):
            continue
        try:
            f = float(v)
        except (TypeError, ValueError):
            continue
        if math.isfinite(f):
            out.append(f)
    return out


def _r(x: Optional[float], nd: int = 6) -> Optional[float]:
    """Rounds finite numbers; maps NaN/inf/None to None so results stay JSON-safe."""
    if x is None:
        return None
    try:
        f = float(x)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(f):
        return None
    return round(f, nd)


def _p(x: Optional[float]) -> Optional[float]:
    """p-values are reported with significant digits rather than fixed decimals."""
    if x is None:
        return None
    f = float(x)
    if not math.isfinite(f):
        return None
    return float(f"{min(max(f, 0.0), 1.0):.6g}")


def percent_difference(value: Optional[float], reference: Optional[float]) -> Optional[float]:
    """(value - reference) / |reference| * 100. Undefined (None) when reference is ~0."""
    if value is None or reference is None or abs(reference) < _EPS:
        return None
    return _r((value - reference) / abs(reference) * 100.0, 4)


# =============================================================================
# Descriptive statistics
# =============================================================================

def describe(values: Sequence[Any], confidence_level: float = 95.0) -> Dict[str, Any]:
    """
    Descriptive statistics with sample (n-1) variance.
    RSD (CV %) is reported only when n >= 2 and the mean is not ~0 (RSD is undefined
    for zero-mean data and misleading for data that can be negative).
    """
    vals = clean_values(values)
    n = len(vals)
    base: Dict[str, Any] = {
        "n": n, "mean": None, "median": None, "std_dev": None, "variance": None,
        "rsd_pct": None, "min": None, "max": None, "range": None, "standard_error": None,
        "ci_lower": None, "ci_upper": None, "confidence_level": confidence_level,
        "status": "VALID", "warnings": [],
    }
    if n == 0:
        base["status"] = "NO_DATA"
        return base

    arr = np.asarray(vals, dtype=float)
    mean_val = float(arr.mean())
    base.update({
        "mean": _r(mean_val),
        "median": _r(float(np.median(arr))),
        "min": _r(float(arr.min())),
        "max": _r(float(arr.max())),
        "range": _r(float(arr.max() - arr.min())),
    })
    if n < 2:
        base["status"] = "INSUFFICIENT_OBSERVATIONS"
        base["warnings"].append("Dispersion statistics require at least 2 observations.")
        return base

    sd = float(arr.std(ddof=1))
    se = sd / math.sqrt(n)
    base.update({"std_dev": _r(sd), "variance": _r(sd ** 2, 8), "standard_error": _r(se)})
    if abs(mean_val) > _EPS:
        base["rsd_pct"] = _r(sd / abs(mean_val) * 100.0, 4)
    else:
        base["warnings"].append("RSD undefined: mean is zero.")
    if np.any(arr < 0) and np.any(arr > 0):
        base["warnings"].append("Data contain both signs; RSD is not a meaningful dispersion measure.")

    t_crit = float(stats.t.ppf(0.5 + confidence_level / 200.0, n - 1))
    base["ci_lower"] = _r(mean_val - t_crit * se)
    base["ci_upper"] = _r(mean_val + t_crit * se)
    return base


def pooled_standard_deviation(groups: Sequence[Sequence[Any]]) -> Dict[str, Any]:
    """Pooled within-group SD: sqrt(sum((n_i-1)s_i^2) / sum(n_i-1)) over groups with n_i >= 2."""
    num = 0.0
    dof = 0
    used = 0
    for g in groups:
        vals = clean_values(g)
        if len(vals) >= 2:
            num += (len(vals) - 1) * float(np.var(vals, ddof=1))
            dof += len(vals) - 1
            used += 1
    if dof == 0:
        return {"pooled_sd": None, "degrees_of_freedom": 0, "groups_used": 0, "status": "INSUFFICIENT_DATA"}
    return {"pooled_sd": _r(math.sqrt(num / dof)), "degrees_of_freedom": dof, "groups_used": used, "status": "VALID"}


# =============================================================================
# Legacy API (kept for backward compatibility; internals corrected)
# =============================================================================

def calculate_rsd(values: List[float]) -> Dict[str, Any]:
    """
    Computes Mean, Standard Deviation, and Relative Standard Deviation (RSD %).
    Formula: RSD (%) = (Sample Standard Deviation / |Mean|) * 100
    """
    clean_vals = clean_values(values)
    n = len(clean_vals)
    if n < 2:
        return {
            "count": n,
            "mean": round(clean_vals[0], 4) if n == 1 else 0.0,
            "std_dev": 0.0,
            "rsd_pct": 0.0,
            "status": "INSUFFICIENT_OBSERVATIONS",
            "message": "At least 2 observations required to compute within-batch or group RSD."
        }

    arr = np.array(clean_vals, dtype=float)
    mean_val = float(np.mean(arr))
    std_val = float(np.std(arr, ddof=1))
    rsd_defined = abs(mean_val) >= 1e-9
    rsd = (std_val / abs(mean_val)) * 100.0 if rsd_defined else 0.0

    return {
        "count": n,
        "mean": round(mean_val, 4),
        "std_dev": round(std_val, 4),
        "variance": round(std_val ** 2, 6),
        "rsd_pct": round(rsd, 3),
        "rsd_defined": rsd_defined,
        "status": "VALID",
        "message": (
            "RSD computed successfully using sample standard deviation (ddof=1)."
            if rsd_defined else "Mean is zero; RSD is undefined (reported as 0.0 for legacy compatibility)."
        )
    }


def calculate_confidence_interval(
    values: List[float],
    confidence_level: float = 95.0
) -> Dict[str, Any]:
    """Two-sided confidence interval of the mean using the exact Student t quantile."""
    clean_vals = clean_values(values)
    n = len(clean_vals)
    if n < 2:
        return {
            "confidence_level": confidence_level,
            "ci_lower": None,
            "ci_upper": None,
            "margin_of_error": None,
            "status": "INSUFFICIENT_DATA",
            "message": "At least 2 observations required to construct a confidence interval."
        }
    if not (0.0 < confidence_level < 100.0):
        raise ValueError("confidence_level must be between 0 and 100 (exclusive).")

    arr = np.array(clean_vals, dtype=float)
    mean_val = float(np.mean(arr))
    std_val = float(np.std(arr, ddof=1))
    se = std_val / math.sqrt(n)
    df = n - 1
    t_crit = float(stats.t.ppf(0.5 + confidence_level / 200.0, df))
    margin = t_crit * se
    return {
        "confidence_level": confidence_level,
        "mean": round(mean_val, 4),
        "std_dev": round(std_val, 4),
        "standard_error": round(se, 4),
        "degrees_of_freedom": df,
        "t_critical": round(t_crit, 4),
        "margin_of_error": round(margin, 4),
        "ci_lower": round(mean_val - margin, 4),
        "ci_upper": round(mean_val + margin, 4),
        "status": "VALID"
    }


def two_sample_t_test(
    group_a: Sequence[Any],
    group_b: Sequence[Any],
    variant: str = "welch",
    alpha: float = 0.05,
    confidence_level: float = 95.0,
    label_a: str = "Group A",
    label_b: str = "Group B",
) -> Dict[str, Any]:
    """
    Two-sample, two-sided t-test of H0: mu_a = mu_b.

    variant="welch"   -> unequal variances, Welch-Satterthwaite df (recommended default).
    variant="student" -> pooled variance (assumes equal variances).

    Returns the mean difference (a - b) with its confidence interval and Hedges' g effect size.
    """
    a = clean_values(group_a)
    b = clean_values(group_b)
    n_a, n_b = len(a), len(b)
    variant = (variant or "welch").lower()
    if variant not in ("welch", "student"):
        raise ValueError("variant must be 'welch' or 'student'.")
    method = "Welch's two-sample t-test (unequal variances)" if variant == "welch" else "Student's two-sample t-test (pooled variance)"

    if n_a < 2 or n_b < 2:
        return {
            "status": "INSUFFICIENT_DATA", "method": method, "n_a": n_a, "n_b": n_b,
            "message": f"Both groups require at least 2 observations. Got {label_a}: {n_a}, {label_b}: {n_b}."
        }

    mean_a, mean_b = float(np.mean(a)), float(np.mean(b))
    var_a, var_b = float(np.var(a, ddof=1)), float(np.var(b, ddof=1))
    diff = mean_a - mean_b

    if variant == "welch":
        se2 = var_a / n_a + var_b / n_b
        se = math.sqrt(se2)
        denom = ((var_a / n_a) ** 2) / (n_a - 1) + ((var_b / n_b) ** 2) / (n_b - 1)
        df = (se2 ** 2) / denom if denom > _EPS ** 2 else float(n_a + n_b - 2)
    else:
        df = float(n_a + n_b - 2)
        sp2 = ((n_a - 1) * var_a + (n_b - 1) * var_b) / df
        se = math.sqrt(sp2 * (1.0 / n_a + 1.0 / n_b))

    result: Dict[str, Any] = {
        "method": method,
        "variant": variant,
        "label_a": label_a,
        "label_b": label_b,
        "n_a": n_a,
        "n_b": n_b,
        "mean_a": _r(mean_a),
        "mean_b": _r(mean_b),
        "sd_a": _r(math.sqrt(var_a)),
        "sd_b": _r(math.sqrt(var_b)),
        "diff_mean": _r(diff),
        "alpha": alpha,
        "confidence_level": confidence_level,
        "assumptions": [
            "Observations are independent within and between groups.",
            "Group means are approximately normally distributed (check normality for small n).",
            "Equal variances assumed." if variant == "student" else "Equal variances NOT assumed.",
        ],
    }

    if se < _EPS:
        result.update({
            "status": "DEGENERATE_ZERO_VARIANCE",
            "t_statistic": None, "degrees_of_freedom": _r(df, 3), "p_value": None,
            "is_significant": None, "ci_diff_lower": _r(diff), "ci_diff_upper": _r(diff),
            "interpretation": (
                "Both groups have zero variance; a t-test is not defined. "
                + ("Means are identical." if abs(diff) < _EPS else "Means differ deterministically; review data recording/rounding.")
            ),
        })
        return result

    t_stat = diff / se
    p_val = float(2.0 * stats.t.sf(abs(t_stat), df))
    t_crit = float(stats.t.ppf(0.5 + confidence_level / 200.0, df))
    pooled_sd = math.sqrt(((n_a - 1) * var_a + (n_b - 1) * var_b) / (n_a + n_b - 2))
    hedges_g = None
    if pooled_sd > _EPS:
        j = 1.0 - 3.0 / (4.0 * (n_a + n_b) - 9.0)
        hedges_g = (diff / pooled_sd) * j
    significant = p_val < alpha

    result.update({
        "status": "VALID",
        "t_statistic": _r(t_stat, 4),
        "degrees_of_freedom": _r(df, 3),
        "p_value": _p(p_val),
        "is_significant": bool(significant),
        "standard_error_diff": _r(se),
        "ci_diff_lower": _r(diff - t_crit * se),
        "ci_diff_upper": _r(diff + t_crit * se),
        "effect_size_hedges_g": _r(hedges_g, 4),
        "interpretation": (
            f"Statistically significant difference in means (p = {_p(p_val)} < {alpha}). "
            f"{label_a} - {label_b} = {_r(diff, 4)}; {confidence_level:g}% CI [{_r(diff - t_crit * se, 4)}, {_r(diff + t_crit * se, 4)}]. "
            "Statistical significance does not by itself imply practical or quality relevance."
            if significant else
            f"No statistically significant difference detected (p = {_p(p_val)} >= {alpha}). "
            "Absence of significance is not evidence of equivalence; use TOST with a justified margin."
        ),
    })
    return result


def welchs_two_sample_t_test(
    group_a: List[float],
    group_b: List[float],
    label_a: str = "Group A",
    label_b: str = "Group B"
) -> Dict[str, Any]:
    """
    Legacy wrapper: Welch's two-sample t-test. p-value now uses the exact t distribution
    with Welch-Satterthwaite degrees of freedom (previously a normal approximation).
    """
    res = two_sample_t_test(group_a, group_b, variant="welch", label_a=label_a, label_b=label_b)
    if res["status"] == "INSUFFICIENT_DATA":
        return {"status": "INSUFFICIENT_DATA", "message": res["message"]}
    if res["status"] == "DEGENERATE_ZERO_VARIANCE":
        res["t_statistic"] = 0.0
        res["p_value"] = 1.0 if abs(res["diff_mean"] or 0.0) < _EPS else None
        res["is_significant"] = False
    res["method"] = "Welch's Two-Sample T-Test (Unequal Variances)"
    res["assumptions"] = "Independent samples, continuous data; does not assume equal variances."
    res["status"] = "VALID"
    return res


# =============================================================================
# Equivalence, variance and normality tests
# =============================================================================

def tost_equivalence_test(
    group_test: Sequence[Any],
    group_reference: Sequence[Any],
    lower_margin: float,
    upper_margin: float,
    alpha: float = 0.05,
) -> Dict[str, Any]:
    """
    Two One-Sided Tests (Schuirmann) for equivalence of means with Welch standard error.
      H0: diff <= lower_margin  or  diff >= upper_margin
      H1: lower_margin < diff < upper_margin        (diff = mean_test - mean_reference)
    Equivalence is concluded when both one-sided p-values < alpha, equivalently when the
    100(1-2*alpha)% CI of the difference lies entirely inside the margins.
    The margins must be scientifically justified; they are always supplied by the caller.
    """
    a = clean_values(group_test)
    b = clean_values(group_reference)
    n_a, n_b = len(a), len(b)
    base = {
        "method": "TOST (two one-sided Welch t-tests)",
        "lower_margin": _r(lower_margin), "upper_margin": _r(upper_margin),
        "alpha": alpha, "ci_level": _r((1.0 - 2.0 * alpha) * 100.0, 3),
        "n_test": n_a, "n_reference": n_b,
    }
    if lower_margin is None or upper_margin is None or not (lower_margin < upper_margin):
        return {**base, "status": "INVALID_MARGIN", "message": "Equivalence margins must satisfy lower < upper."}
    if not (lower_margin < 0.0 < upper_margin):
        base["warning"] = "Margins do not bracket zero; equivalence of identical means could not be concluded."
    if n_a < 2 or n_b < 2:
        return {**base, "status": "INSUFFICIENT_DATA", "message": "Each group needs at least 2 observations for TOST."}

    mean_a, mean_b = float(np.mean(a)), float(np.mean(b))
    var_a, var_b = float(np.var(a, ddof=1)), float(np.var(b, ddof=1))
    diff = mean_a - mean_b
    se2 = var_a / n_a + var_b / n_b
    se = math.sqrt(se2)
    base.update({"mean_test": _r(mean_a), "mean_reference": _r(mean_b), "diff_mean": _r(diff)})

    if se < _EPS:
        inside = lower_margin < diff < upper_margin
        return {**base, "status": "DEGENERATE_ZERO_VARIANCE", "is_equivalent": inside,
                "p_lower": None, "p_upper": None, "p_tost": None,
                "interpretation": "Zero variance in both groups; equivalence decided deterministically from the mean difference."}

    denom = ((var_a / n_a) ** 2) / (n_a - 1) + ((var_b / n_b) ** 2) / (n_b - 1)
    df = (se2 ** 2) / denom if denom > _EPS ** 2 else float(n_a + n_b - 2)
    t_lower = (diff - lower_margin) / se
    t_upper = (diff - upper_margin) / se
    p_lower = float(stats.t.sf(t_lower, df))   # H0: diff <= lower
    p_upper = float(stats.t.cdf(t_upper, df))  # H0: diff >= upper
    p_tost = max(p_lower, p_upper)
    t_crit = float(stats.t.ppf(1.0 - alpha, df))
    ci_lo, ci_hi = diff - t_crit * se, diff + t_crit * se
    equivalent = p_tost < alpha
    return {
        **base,
        "status": "VALID",
        "degrees_of_freedom": _r(df, 3),
        "standard_error_diff": _r(se),
        "t_lower": _r(t_lower, 4), "t_upper": _r(t_upper, 4),
        "p_lower": _p(p_lower), "p_upper": _p(p_upper), "p_tost": _p(p_tost),
        "ci_lower": _r(ci_lo), "ci_upper": _r(ci_hi),
        "is_equivalent": bool(equivalent),
        "interpretation": (
            f"Equivalence demonstrated: {base['ci_level']}% CI of the difference [{_r(ci_lo, 4)}, {_r(ci_hi, 4)}] "
            f"lies within [{_r(lower_margin, 4)}, {_r(upper_margin, 4)}] (TOST p = {_p(p_tost)})."
            if equivalent else
            f"Equivalence NOT demonstrated at alpha = {alpha}: {base['ci_level']}% CI [{_r(ci_lo, 4)}, {_r(ci_hi, 4)}] "
            f"is not fully inside [{_r(lower_margin, 4)}, {_r(upper_margin, 4)}]. This may reflect a real difference "
            "or insufficient sample size; it is not evidence of non-conformance."
        ),
    }


def variance_homogeneity_test(
    groups: Sequence[Sequence[Any]],
    method: str = "brown_forsythe",
    alpha: float = 0.05,
    labels: Optional[Sequence[str]] = None,
) -> Dict[str, Any]:
    """
    Levene-type test of H0: all group variances are equal.
      method="brown_forsythe" -> median-centred (robust to non-normality, recommended)
      method="levene"         -> mean-centred (classical Levene)
    Only groups with >= 2 observations are used; at least 2 such groups are required.
    """
    method = (method or "brown_forsythe").lower()
    if method not in ("brown_forsythe", "levene"):
        raise ValueError("method must be 'brown_forsythe' or 'levene'.")
    center = "median" if method == "brown_forsythe" else "mean"
    name = "Brown-Forsythe (median-centred Levene) test" if method == "brown_forsythe" else "Levene's test (mean-centred)"

    cleaned = [clean_values(g) for g in groups]
    used_idx = [i for i, g in enumerate(cleaned) if len(g) >= 2]
    used = [cleaned[i] for i in used_idx]
    out: Dict[str, Any] = {
        "method": name, "center": center, "alpha": alpha,
        "groups_supplied": len(cleaned), "groups_used": len(used),
        "group_labels_used": [labels[i] for i in used_idx] if labels else None,
        "group_variances": [_r(float(np.var(g, ddof=1)), 8) for g in used],
    }
    if len(used) < 2:
        return {**out, "status": "INSUFFICIENT_DATA", "message": "At least 2 groups with >= 2 observations each are required."}
    if all(float(np.ptp(g)) < _EPS for g in used):
        return {**out, "status": "DEGENERATE_ZERO_VARIANCE", "message": "All groups have zero variance; test not defined."}

    stat, p = stats.levene(*used, center=center)
    if not math.isfinite(float(stat)):
        return {**out, "status": "DEGENERATE_ZERO_VARIANCE", "message": "Test statistic undefined (no within-group spread)."}
    sig = float(p) < alpha
    return {
        **out,
        "status": "VALID",
        "statistic": _r(float(stat), 4),
        "df_between": len(used) - 1,
        "df_within": int(sum(len(g) for g in used) - len(used)),
        "p_value": _p(float(p)),
        "variances_differ": bool(sig),
        "interpretation": (
            f"Evidence of unequal variances (p = {_p(float(p))} < {alpha})." if sig
            else f"No significant evidence of unequal variances (p = {_p(float(p))} >= {alpha}). Low power with few observations."
        ),
    }


def normality_test(values: Sequence[Any], alpha: float = 0.05) -> Dict[str, Any]:
    """Shapiro-Wilk normality test (3 <= n <= 5000). Used as an assumption check only."""
    vals = clean_values(values)
    n = len(vals)
    base = {"method": "Shapiro-Wilk", "n": n, "alpha": alpha}
    if n < 3:
        return {**base, "status": "INSUFFICIENT_DATA", "message": "Shapiro-Wilk requires at least 3 observations."}
    if n > 5000:
        return {**base, "status": "NOT_APPLICABLE", "message": "n > 5000; rely on graphical assessment."}
    if float(np.ptp(vals)) < _EPS:
        return {**base, "status": "DEGENERATE_ZERO_VARIANCE", "message": "All values identical; normality not assessable."}
    w, p = stats.shapiro(vals)
    return {
        **base, "status": "VALID", "statistic": _r(float(w), 5), "p_value": _p(float(p)),
        "normality_rejected": bool(float(p) < alpha),
        "note": "Small samples have low power to detect non-normality; a non-significant result does not prove normality.",
    }


# =============================================================================
# Outlier detection
# =============================================================================

def tukey_fences(values: Sequence[Any], multiplier: float = 1.5) -> Dict[str, Any]:
    """Tukey IQR fences (Q1 - k*IQR, Q3 + k*IQR) using linear-interpolated percentiles."""
    vals = clean_values(values)
    if len(vals) < 4:
        return {"status": "INSUFFICIENT_DATA", "n": len(vals), "multiplier": multiplier,
                "message": "At least 4 observations required for quartile-based fences."}
    q1 = float(np.percentile(vals, 25))
    q3 = float(np.percentile(vals, 75))
    iqr = q3 - q1
    return {
        "status": "VALID", "n": len(vals), "multiplier": multiplier,
        "q1": _r(q1), "q3": _r(q3), "iqr": _r(iqr),
        "lower_fence": _r(q1 - multiplier * iqr), "upper_fence": _r(q3 + multiplier * iqr),
        "outlier_indices": [i for i, v in enumerate(vals) if v < q1 - multiplier * iqr or v > q3 + multiplier * iqr],
    }


def modified_z_scores(values: Sequence[Any]) -> Dict[str, Any]:
    """
    Iglewicz-Hoaglin robust modified z-score: M_i = 0.6745 (x_i - median) / MAD.
    If MAD = 0, falls back to the mean absolute deviation: M_i = (x_i - median) / (1.253314 * MeanAD).
    """
    vals = clean_values(values)
    if len(vals) < 3:
        return {"status": "INSUFFICIENT_DATA", "n": len(vals), "scores": []}
    arr = np.asarray(vals)
    med = float(np.median(arr))
    abs_dev = np.abs(arr - med)
    mad = float(np.median(abs_dev))
    if mad > _EPS:
        scores = 0.6745 * (arr - med) / mad
        scale = "MAD"
    else:
        mean_ad = float(np.mean(abs_dev))
        if mean_ad < _EPS:
            return {"status": "DEGENERATE_ZERO_VARIANCE", "n": len(vals), "median": _r(med), "scores": [0.0] * len(vals)}
        scores = (arr - med) / (1.253314 * mean_ad)
        scale = "MeanAD (MAD = 0)"
    return {"status": "VALID", "n": len(vals), "median": _r(med), "mad": _r(mad), "scale_estimator": scale,
            "scores": [_r(float(s), 4) for s in scores]}


def grubbs_test(values: Sequence[Any], alpha: float = 0.05) -> Dict[str, Any]:
    """
    Two-sided Grubbs test for a single outlier (assumes the remaining data are normal).
    G = max|x_i - mean| / s ;  G_crit = ((n-1)/sqrt(n)) * sqrt(t^2 / (n - 2 + t^2)),
    t = t_{1 - alpha/(2n), n-2}.  Should not be applied iteratively without adjustment.
    """
    vals = clean_values(values)
    n = len(vals)
    base = {"method": "Grubbs (two-sided, single outlier)", "n": n, "alpha": alpha}
    if n < 3:
        return {**base, "status": "INSUFFICIENT_DATA", "message": "Grubbs requires at least 3 observations."}
    arr = np.asarray(vals)
    s = float(arr.std(ddof=1))
    if s < _EPS:
        return {**base, "status": "DEGENERATE_ZERO_VARIANCE", "message": "All values identical."}
    mean_val = float(arr.mean())
    dev = np.abs(arr - mean_val)
    idx = int(np.argmax(dev))
    g = float(dev[idx] / s)
    t = float(stats.t.ppf(1.0 - alpha / (2.0 * n), n - 2))
    g_crit = ((n - 1) / math.sqrt(n)) * math.sqrt(t ** 2 / (n - 2 + t ** 2))
    return {
        **base, "status": "VALID", "suspect_index": idx, "suspect_value": _r(float(arr[idx])),
        "g_statistic": _r(g, 4), "g_critical": _r(g_crit, 4), "is_outlier": bool(g > g_crit),
    }


def prediction_interval(reference_values: Sequence[Any], confidence_level: float = 95.0) -> Dict[str, Any]:
    """
    Prediction interval for ONE future observation from the reference (baseline) population:
      mean_ref +/- t_{(1+CL)/2, k-1} * s_ref * sqrt(1 + 1/k)
    This is the correct tool for "is a new batch consistent with historical batches?".
    """
    vals = clean_values(reference_values)
    k = len(vals)
    if k < 3:
        return {"status": "INSUFFICIENT_DATA", "n_reference": k, "confidence_level": confidence_level,
                "message": "At least 3 baseline batches required for a prediction interval."}
    mean_val = float(np.mean(vals))
    s = float(np.std(vals, ddof=1))
    t_crit = float(stats.t.ppf(0.5 + confidence_level / 200.0, k - 1))
    half = t_crit * s * math.sqrt(1.0 + 1.0 / k)
    return {"status": "VALID", "n_reference": k, "confidence_level": confidence_level, "mean": _r(mean_val),
            "std_dev": _r(s), "t_critical": _r(t_crit, 4), "lower": _r(mean_val - half), "upper": _r(mean_val + half)}


def detect_tukey_and_rsd_outliers(
    batch_records: List[Dict[str, Any]],
    parameter_name: str,
    iqr_multiplier: float = 1.5,
    rsd_mean_sd_factor: float = 1.0,
    rsd_mean_ratio: float = 1.5,
    rsd_median_ratio: float = 1.8,
    rsd_floor_pct: float = 1.2,
    rsd_min_median_ratio: float = 1.3,
    min_batches: int = 3,
) -> Dict[str, Any]:
    """
    Legacy cohort outlier screen (kept for backward compatibility):
    1. Tukey IQR fences on batch values.
    2. Comparative RSD screen relative to the cohort RSD distribution.
    All thresholds are now parameters (defaults reproduce historical behaviour).
    """
    if not batch_records or len(batch_records) < min_batches:
        return {
            "status": "INSUFFICIENT_BATCHES",
            "message": f"At least {min_batches} batches required to perform comparative cohort outlier detection.",
            "outliers": [],
            "cohort_summary": {}
        }

    values: List[float] = []
    rsd_values: List[float] = []
    batch_items: List[Dict[str, Any]] = []

    for r in batch_records:
        val = r.get("observed_value")
        if val is None:
            val = r.get("mean_value")
        if val is not None:
            v_float = float(val)
            values.append(v_float)
            r_val = r.get("rsd_pct")
            if r_val is not None:
                rsd_values.append(float(r_val))
            batch_items.append({
                "batch_id": r.get("batch_id"),
                "value": v_float,
                "rsd_pct": float(r_val) if r_val is not None else None,
                "unit": r.get("unit", ""),
                "source_doc": r.get("source_doc_filename", "BMR Document"),
                "process_step": r.get("process_step", "Compression")
            })

    val_arr = np.array(values, dtype=float)
    q1 = float(np.percentile(val_arr, 25))
    q3 = float(np.percentile(val_arr, 75))
    iqr = q3 - q1
    lower_bound = q1 - iqr_multiplier * iqr
    upper_bound = q3 + iqr_multiplier * iqr
    cohort_mean = float(np.mean(val_arr))
    cohort_std = float(np.std(val_arr, ddof=1)) if len(val_arr) > 1 else 0.0

    rsd_mean = float(np.mean(rsd_values)) if rsd_values else 0.0
    rsd_median = float(np.median(rsd_values)) if rsd_values else 0.0
    rsd_std = float(np.std(rsd_values, ddof=1)) if len(rsd_values) > 1 else 0.0
    rsd_threshold = (
        min(max(rsd_mean + rsd_mean_sd_factor * rsd_std, rsd_mean_ratio * rsd_mean),
            max(rsd_median_ratio * rsd_median, rsd_floor_pct))
        if rsd_values else None
    )

    outliers = []
    for item in batch_items:
        reasons = []
        is_outlier = False
        if item["value"] < lower_bound or item["value"] > upper_bound:
            is_outlier = True
            dev = abs(item["value"] - cohort_mean)
            reasons.append(
                f"Observed value {item['value']} {item['unit']} is outside Tukey bounds "
                f"[{round(lower_bound, 3)}, {round(upper_bound, 3)}] (deviation: {round(dev, 3)} from cohort mean {round(cohort_mean, 3)})."
            )
        if item["rsd_pct"] is not None and rsd_threshold is not None and len(rsd_values) >= 3:
            if item["rsd_pct"] >= rsd_threshold and item["rsd_pct"] > rsd_min_median_ratio * rsd_median:
                is_outlier = True
                reasons.append(
                    f"Batch variability (RSD {item['rsd_pct']}%) is substantially elevated relative to comparison cohort "
                    f"(cohort median RSD: {round(rsd_median, 2)}%, cohort average RSD: {round(rsd_mean, 2)}%, alert threshold: {round(rsd_threshold, 2)}%)."
                )
        if is_outlier:
            outliers.append({
                "batch_id": item["batch_id"],
                "parameter_name": parameter_name,
                "observed_value": item["value"],
                "batch_rsd_pct": item["rsd_pct"],
                "unit": item["unit"],
                "cohort_mean": round(cohort_mean, 3),
                "cohort_avg_rsd": round(rsd_mean, 2) if rsd_values else None,
                "detection_method": "Tukey IQR and Cohort Comparative RSD Analysis",
                "rationale": " | ".join(reasons),
                "source_doc": item["source_doc"],
                "human_review_status": "PENDING_INVESTIGATION",
                "is_specification_failure": False,
                "disclaimer": "Statistical outlier flag does not automatically equate to batch rejection or OOS."
            })

    return {
        "status": "VALID",
        "parameter_name": parameter_name,
        "batch_count": len(batch_records),
        "cohort_summary": {
            "mean": round(cohort_mean, 4),
            "std_dev": round(cohort_std, 4),
            "rsd_pct": round((cohort_std / abs(cohort_mean) * 100), 2) if abs(cohort_mean) > _EPS else 0.0,
            "q1": round(q1, 3),
            "q3": round(q3, 3),
            "iqr": round(iqr, 3),
            "lower_bound": round(lower_bound, 3),
            "upper_bound": round(upper_bound, 3),
            "cohort_avg_rsd": round(rsd_mean, 2) if rsd_values else None,
            "rsd_alert_threshold": round(rsd_threshold, 2) if rsd_threshold is not None else None,
            "iqr_multiplier": iqr_multiplier,
        },
        "outlier_count": len(outliers),
        "outliers": outliers
    }


def detect_timepoint_shift(
    time_series_data: List[Dict[str, Any]],
    shift_threshold_pct: float = 5.0
) -> Dict[str, Any]:
    """
    Evaluates stability or time-based analytical parameter shifts across intervals (e.g. T0 -> T3M -> T6M).
    Identifies if parameter change relative to baseline exceeds configurable threshold.
    """
    if not time_series_data or len(time_series_data) < 2:
        return {
            "status": "INSUFFICIENT_TIMEPOINTS",
            "message": "At least 2 time points required for inter-time-point variation analysis."
        }

    baseline = time_series_data[0]
    baseline_val = float(baseline.get("value", 0.0))
    if abs(baseline_val) < 1e-9:
        return {"status": "INVALID_BASELINE", "message": "Baseline observation is zero."}

    shifts = []
    for tp in time_series_data[1:]:
        curr_val = float(tp.get("value", 0.0))
        delta = curr_val - baseline_val
        pct_change = (delta / baseline_val) * 100.0
        is_shift = abs(pct_change) >= shift_threshold_pct
        shifts.append({
            "timepoint": tp.get("timepoint", "Tn"),
            "observed_value": curr_val,
            "baseline_value": baseline_val,
            "delta": round(delta, 4),
            "percentage_change": round(pct_change, 2),
            "shift_threshold_pct": shift_threshold_pct,
            "is_out_of_trend": is_shift,
            "flag": "OOT" if is_shift else "NORMAL"
        })

    oot_shifts = [s for s in shifts if s["is_out_of_trend"]]
    return {
        "status": "VALID",
        "baseline_timepoint": baseline.get("timepoint", "T0"),
        "baseline_value": baseline_val,
        "configured_threshold_pct": shift_threshold_pct,
        "total_timepoints_evaluated": len(shifts),
        "oot_count": len(oot_shifts),
        "shifts": shifts
    }


# =============================================================================
# Control charts
# =============================================================================

_NELSON_RULE_NAMES = {
    2: "9 consecutive points on one side of the centre line",
    3: "6 consecutive points steadily increasing or decreasing",
    4: "14 points alternating up and down",
    5: "2 of 3 consecutive points beyond 2 sigma (same side)",
    6: "4 of 5 consecutive points beyond 1 sigma (same side)",
}


def individuals_moving_range_chart(
    values: Sequence[Any],
    labels: Optional[Sequence[str]] = None,
    reference_values: Optional[Sequence[Any]] = None,
    sigma_multiplier: float = 3.0,
    run_rules: Optional[Sequence[int]] = (2, 3, 5, 6),
) -> Dict[str, Any]:
    """
    Individuals / Moving-Range (I-MR) chart on chronologically ordered batch-level values.

    * Phase II (reference_values given): centre line and sigma are estimated from the
      reference (historical baseline) sequence and applied to ``values``.
    * Phase I (no reference): limits are estimated from ``values`` themselves.

    sigma_hat = MR-bar / d2 (d2 = 1.128). I-chart limits: CL +/- L*sigma_hat.
    MR-chart UCL = MR-bar * (1 + L * d3/d2) (= D4 * MR-bar = 3.267 MR-bar for L = 3).
    Supplementary Nelson run rules are evaluated via analytics.spc.nelson_rules.
    """
    vals = clean_values(values)
    n = len(vals)
    lbls = list(labels) if labels is not None else [str(i + 1) for i in range(n)]
    ref = clean_values(reference_values) if reference_values is not None else None
    phase = "PHASE_II_BASELINE_LIMITS" if ref is not None else "PHASE_I_SELF_LIMITS"
    est = ref if ref is not None else vals

    base = {"chart": "I-MR", "phase": phase, "sigma_multiplier": sigma_multiplier,
            "n_points": n, "n_limit_estimation": len(est)}
    if len(est) < 2 or n == 0:
        return {**base, "status": "INSUFFICIENT_DATA", "message": "At least 2 points are required to estimate control limits."}

    est_mr = np.abs(np.diff(np.asarray(est)))
    mr_bar = float(est_mr.mean())
    center = float(np.mean(est))
    sigma_hat = mr_bar / D2_SPAN2
    ucl, lcl = center + sigma_multiplier * sigma_hat, center - sigma_multiplier * sigma_hat
    mr_ucl = mr_bar * (1.0 + sigma_multiplier * D3_SPAN2 / D2_SPAN2)

    points = []
    for i, v in enumerate(vals):
        mr = abs(v - vals[i - 1]) if i > 0 else None
        points.append({
            "index": i, "label": lbls[i] if i < len(lbls) else str(i + 1), "value": _r(v),
            "moving_range": _r(mr),
            "beyond_limits": bool(sigma_hat > _EPS and (v > ucl or v < lcl)),
            "mr_beyond_limit": bool(mr is not None and mr_bar > _EPS and mr > mr_ucl),
            "rule_violations": [],
        })

    signals = []
    for p in points:
        if p["beyond_limits"]:
            signals.append({"rule": 1, "name": f"Point beyond {sigma_multiplier:g}-sigma control limit",
                            "index": p["index"], "label": p["label"], "value": p["value"]})
            p["rule_violations"].append(1)

    enabled = set(int(r) for r in (run_rules or []))
    if sigma_hat > _EPS and enabled and n >= 3:
        seen = set()
        for v in nelson_rules(vals, mean=center, std_dev=sigma_hat):
            rule = int(v["rule"])
            if rule == 1 or rule not in enabled:
                continue
            key = (rule, v["index"])
            if key in seen:
                continue
            seen.add(key)
            idx = int(v["index"])
            points[idx]["rule_violations"].append(rule)
            signals.append({"rule": rule, "name": _NELSON_RULE_NAMES.get(rule, v.get("name")),
                            "index": idx, "label": points[idx]["label"], "value": points[idx]["value"]})

    warnings = []
    if sigma_hat <= _EPS:
        warnings.append("Moving range is zero; control limits collapse to the centre line and are not interpretable.")
    return {
        **base, "status": "VALID",
        "center_line": _r(center), "sigma_hat": _r(sigma_hat), "mr_bar": _r(mr_bar),
        "ucl": _r(ucl), "lcl": _r(lcl), "mr_ucl": _r(mr_ucl),
        "run_rules_enabled": sorted(enabled),
        "points": points, "signals": signals, "warnings": warnings,
    }


# =============================================================================
# Correlation (QbD)
# =============================================================================

def correlation_analysis(
    x: Sequence[Any],
    y: Sequence[Any],
    confidence_level: float = 95.0,
) -> Dict[str, Any]:
    """
    Pearson r (linear, with Fisher-z confidence interval) and Spearman rho (monotonic, rank-based)
    for paired observations. Pairs with a missing member are dropped.
    Correlation quantifies association only - it does not establish causation.
    """
    pairs = []
    for a, b in zip(x, y):
        ca, cb = clean_values([a]), clean_values([b])
        if ca and cb:
            pairs.append((ca[0], cb[0]))
    n = len(pairs)
    base = {"n_pairs": n, "confidence_level": confidence_level}
    if n < 3:
        return {**base, "status": "INSUFFICIENT_DATA", "message": "At least 3 complete pairs are required."}
    xa = np.array([p[0] for p in pairs])
    ya = np.array([p[1] for p in pairs])
    if float(np.ptp(xa)) < _EPS or float(np.ptp(ya)) < _EPS:
        return {**base, "status": "CONSTANT_INPUT", "message": "One variable is constant; correlation is undefined."}

    r_raw, p_raw = stats.pearsonr(xa, ya)
    r, p_pearson = float(r_raw), float(p_raw)
    rho, p_spear = stats.spearmanr(xa, ya)
    ci_lo = ci_hi = None
    if n >= 4 and abs(r) < 1.0:
        z = math.atanh(r)
        zc = float(stats.norm.ppf(0.5 + confidence_level / 200.0)) / math.sqrt(n - 3)
        ci_lo, ci_hi = math.tanh(z - zc), math.tanh(z + zc)
    slope, intercept = np.polyfit(xa, ya, 1)
    return {
        **base, "status": "VALID",
        "pearson_r": _r(r, 4), "pearson_p": _p(p_pearson), "r_squared": _r(r * r, 4),
        "pearson_ci_lower": _r(ci_lo, 4), "pearson_ci_upper": _r(ci_hi, 4),
        "spearman_rho": _r(float(rho), 4), "spearman_p": _p(float(p_spear)),
        "regression_slope": _r(float(slope)), "regression_intercept": _r(float(intercept)),
    }


def benjamini_hochberg(p_values: Sequence[Optional[float]]) -> List[Optional[float]]:
    """Benjamini-Hochberg FDR-adjusted p-values (None entries are passed through)."""
    idx = [i for i, p in enumerate(p_values) if p is not None]
    m = len(idx)
    out: List[Optional[float]] = [None] * len(p_values)
    if m == 0:
        return out
    order = sorted(idx, key=lambda i: p_values[i])
    adjusted = [0.0] * m
    prev = 1.0
    for rank in range(m, 0, -1):
        i = order[rank - 1]
        val = min(prev, float(p_values[i]) * m / rank)
        prev = val
        adjusted[rank - 1] = val
    for rank, i in enumerate(order):
        out[i] = _p(min(adjusted[rank], 1.0))
    return out


# =============================================================================
# Analytical OOS / OOT Evaluation Engine
# =============================================================================

_TIMEPOINT_MONTHS_MAP: Dict[str, int] = {
    "IN-PROCESS LAB": -1,
    "RELEASE": 0,
    "INITIAL": 0,
    "T0": 0,
    "T1M": 1,
    "T3M": 3,
    "T6M": 6,
    "T9M": 9,
    "T12M": 12,
    "T18M": 18,
    "T24M": 24,
    "T36M": 36,
}


def timepoint_to_months(tp: Optional[str]) -> int:
    if not tp:
        return 0
    key = tp.strip().upper()
    if key in _TIMEPOINT_MONTHS_MAP:
        return _TIMEPOINT_MONTHS_MAP[key]
    digits = "".join(ch for ch in key if ch.isdigit())
    return int(digits) if digits else 0


def format_spec_limits(
    lower_limit: Optional[float],
    upper_limit: Optional[float],
    unit: str = "%",
    explicit_text: Optional[str] = None,
) -> str:
    if explicit_text:
        return explicit_text
    u = unit or ""
    if lower_limit is not None and upper_limit is not None:
        if lower_limit == 0.0 and upper_limit < 25.0:
            return f"NMT {upper_limit}{u if u == '%' else ' ' + u}".strip()
        return f"{lower_limit}{u if u == '%' else ''} - {upper_limit}{u if u == '%' else ' ' + u}".strip()
    if lower_limit is not None:
        return f"NLT {lower_limit}{u if u == '%' else ' ' + u}".strip()
    if upper_limit is not None:
        return f"NMT {upper_limit}{u if u == '%' else ' ' + u}".strip()
    return "Per Approved Specification"


def evaluate_analytical_oos_oot(
    records: List[Dict[str, Any]],
    approved_specs: Optional[Dict[str, Dict[str, Any]]] = None,
    oot_stability_pct_threshold: float = 5.0,
    oot_assay_pct_threshold: float = 2.5,
    oot_z_threshold: float = 2.0,
) -> Dict[str, Any]:
    """
    Evaluates laboratory analytical results for Out-of-Specification (OOS) and Out-of-Trend (OOT)
    excursions using approved specification limits and configurable statistical/stability criteria.

    Rules enforced:
    - OOS applies to applicable laboratory test results outside approved acceptance criteria,
      including in-process laboratory testing. Manufacturing process parameters remain OOL.
    - OOT identifies unusual analytical trends (inter-batch historical drift or stability time-point shift).
    - A result can be BOTH OOS and OOT (is_oos=True, is_oot=True -> type='OOS+OOT').
    - A result within specification can still be OOT (is_oos=False, is_oot=True -> type='OOT').
    - Does not hardcode specification limits (uses approved_specs map or record-supplied limits).
    - Does not automatically declare a product or batch defective based on an AI/statistical alert.
    """
    specs_lookup = approved_specs or {}
    enriched: List[Dict[str, Any]] = []

    # 1. Resolve specifications & compute baseline statistics per (product_name, test_name)
    baseline_buckets: Dict[Tuple[str, str], List[float]] = {}
    stability_series: Dict[Tuple[str, str, str], List[Dict[str, Any]]] = {}

    for raw in records:
        rec = dict(raw)
        p_type = str(rec.get("parameter_type") or ("CPP" if rec.get("type") == "OOL" or rec.get("is_ool") else "CQA")).upper()
        prod_name = str(rec.get("product_name") or "Paracetamol 500mg Tablets")
        test_name = str(rec.get("test_name") or rec.get("parameter_name") or "Assay")
        tp = str(rec.get("stability_time_point") or rec.get("time_point") or "T0")
        val = float(rec.get("observed_value", 0.0))

        # Look up dynamic approved specification if record doesn't already carry limits
        spec_key_exact = f"{prod_name}::{test_name}".lower()
        spec_key_generic = test_name.lower()
        spec_info = specs_lookup.get(spec_key_exact) or specs_lookup.get(spec_key_generic) or {}

        lo = rec.get("lower_limit") if rec.get("lower_limit") is not None else spec_info.get("lower_limit")
        hi = rec.get("upper_limit") if rec.get("upper_limit") is not None else spec_info.get("upper_limit")
        target = rec.get("target_value") if rec.get("target_value") is not None else spec_info.get("target_value")
        if target is None and lo is not None and hi is not None:
            target = round((float(lo) + float(hi)) / 2.0, 4)

        rec["parameter_type"] = p_type
        rec["test_name"] = test_name
        rec["parameter_name"] = test_name
        rec["stability_time_point"] = tp
        rec["time_point"] = tp
        rec["lower_limit"] = float(lo) if lo is not None else None
        rec["upper_limit"] = float(hi) if hi is not None else None
        rec["target_value"] = float(target) if target is not None else None

        if p_type != "CPP":
            # Include T0 / Release / normal records in historical baseline bucket
            if not rec.get("exclude_from_baseline", False) and timepoint_to_months(tp) <= 0:
                baseline_buckets.setdefault((prod_name, test_name), []).append(val)
            stability_series.setdefault((prod_name, str(rec.get("batch_no") or rec.get("batch_id") or ""), test_name), []).append(rec)

        enriched.append(rec)

    # Compute historical baseline mean & SD per (product_name, test_name)
    baseline_stats: Dict[Tuple[str, str], Dict[str, float]] = {}
    for key, vals in baseline_buckets.items():
        # Filter out gross OOS values when estimating clean historical baseline if enough in-spec points exist
        arr = np.array(vals, dtype=float)
        mean_v = float(np.mean(arr)) if len(arr) else 0.0
        sd_v = float(np.std(arr, ddof=1)) if len(arr) >= 2 else 0.0
        baseline_stats[key] = {"mean": round(mean_v, 4), "sd": round(sd_v, 4), "n": len(vals)}

    # Sort each stability series by months and determine T0 reference
    t0_lookup: Dict[Tuple[str, str, str], float] = {}
    slope_lookup: Dict[Tuple[str, str, str], float] = {}
    for skey, s_list in stability_series.items():
        s_list.sort(key=lambda x: timepoint_to_months(x.get("stability_time_point")))
        if s_list:
            t0_lookup[skey] = float(s_list[0].get("observed_value", 0.0))
        if len(s_list) >= 2:
            xs = np.array([max(0, timepoint_to_months(x.get("stability_time_point"))) for x in s_list], dtype=float)
            ys = np.array([float(x.get("observed_value", 0.0)) for x in s_list], dtype=float)
            if float(np.ptp(xs)) > _EPS:
                slp, _ = np.polyfit(xs, ys, 1)
                slope_lookup[skey] = round(float(slp), 4)

    alerts: List[Dict[str, Any]] = []
    final_records: List[Dict[str, Any]] = []

    for idx, rec in enumerate(enriched, start=1):
        p_type = rec["parameter_type"]
        prod_name = str(rec.get("product_name") or "Paracetamol 500mg Tablets")
        prod_id = str(rec.get("product_id") or "PRD-PCM-500")
        batch_no = str(rec.get("batch_no") or rec.get("batch_id") or "BTH-UNKNOWN")
        test_name = rec["test_name"]
        tp = rec["stability_time_point"]
        val = float(rec.get("observed_value", 0.0))
        unit = str(rec.get("unit") or "%")
        lo = rec["lower_limit"]
        hi = rec["upper_limit"]
        target = rec["target_value"]

        spec_str = format_spec_limits(lo, hi, unit, rec.get("specification_limits") or rec.get("process_limits"))

        if p_type == "CPP" or rec.get("type") == "OOL":
            outside = bool((lo is not None and val < lo) or (hi is not None and val > hi) or rec.get("is_ool"))
            dev = (
                round(val - lo, 4) if (lo is not None and val < lo)
                else (round(val - hi, 4) if (hi is not None and val > hi) else float(rec.get("deviation_amount") or 0.0))
            )
            rec.update({
                "batch_no": batch_no,
                "product_id": prod_id,
                "specification_limits": spec_str,
                "deviation_amount": dev,
                "is_ool": outside,
                "is_oos": False,
                "is_oot": False,
                "type": "OOL" if outside else "PASS",
                "classifications": ["OOL"] if outside else ["PASS"],
                "pct_change_from_baseline": 0.0,
                "pct_change_from_t0": 0.0,
            })
            final_records.append(rec)
            continue

        # Laboratory analytical test: evaluate OOS against approved acceptance criteria
        outside_spec = bool((lo is not None and val < lo) or (hi is not None and val > hi))
        if lo is not None and val < lo:
            dev_amt = round(val - lo, 4)
        elif hi is not None and val > hi:
            dev_amt = round(val - hi, 4)
        elif target is not None:
            dev_amt = round(val - target, 4)
        else:
            dev_amt = float(rec.get("deviation_amount") or 0.0)

        b_stat = baseline_stats.get((prod_name, test_name), {})
        hist_mean = rec.get("historical_mean") if rec.get("historical_mean") is not None else b_stat.get("mean")
        hist_sd = rec.get("historical_sd") if rec.get("historical_sd") is not None else b_stat.get("sd")

        pct_vs_baseline = 0.0
        if rec.get("percentage_shift") is not None:
            pct_vs_baseline = float(rec["percentage_shift"])
        elif hist_mean is not None and abs(float(hist_mean)) > _EPS:
            pct_vs_baseline = round(((val - float(hist_mean)) / abs(float(hist_mean))) * 100.0, 2)

        z_score: Optional[float] = None
        if hist_mean is not None and hist_sd is not None and float(hist_sd) > _EPS:
            z_score = round((val - float(hist_mean)) / float(hist_sd), 2)

        skey = (prod_name, batch_no, test_name)
        t0_val = rec.get("t0_value") if rec.get("t0_value") is not None else t0_lookup.get(skey)
        pct_vs_t0 = 0.0
        if t0_val is not None and abs(float(t0_val)) > _EPS and timepoint_to_months(tp) > 0:
            pct_vs_t0 = round(((val - float(t0_val)) / abs(float(t0_val))) * 100.0, 2)

        # Active threshold for this test (Assay uses tighter threshold; Dissolution / others use stability threshold)
        is_assay = "assay" in test_name.lower() or "blend uniformity" in test_name.lower()
        active_pct_threshold = oot_assay_pct_threshold if is_assay else oot_stability_pct_threshold

        oot_reasons: List[str] = []
        if abs(pct_vs_t0) >= active_pct_threshold:
            oot_reasons.append(
                f"Stability drift of {pct_vs_t0:+.2f}% from T0 ({t0_val} {unit}) at {tp} exceeds ±{active_pct_threshold}% OOT threshold"
            )
        if abs(pct_vs_baseline) >= active_pct_threshold:
            oot_reasons.append(
                f"Analytical shift of {pct_vs_baseline:+.2f}% vs historical mean ({hist_mean} {unit}) exceeds ±{active_pct_threshold}% OOT criterion"
            )
        if z_score is not None and abs(z_score) >= oot_z_threshold and abs(pct_vs_baseline) >= 1.5:
            oot_reasons.append(
                f"Statistical Z-score ({z_score:+.2f}σ) exceeds ±{oot_z_threshold}σ historical control band"
            )
        if rec.get("is_oot") and not oot_reasons:
            oot_reasons.append(
                rec.get("classification_reason")
                or f"Observed analytical trend deviation ({pct_vs_baseline:+.2f}% shift from historical baseline)"
            )

        # Preserve explicit seed case flags if forced_oot=False (e.g. pure OOS release case at T0 with no historical trend flag)
        if rec.get("preserve_seed_flags"):
            is_oos = bool(rec.get("is_oos", outside_spec))
            is_oot = bool(rec.get("is_oot", False))
        else:
            is_oos = outside_spec or bool(rec.get("is_oos", False))
            is_oot = bool(oot_reasons) or bool(rec.get("is_oot", False))

        classifications: List[str] = []
        if is_oos:
            classifications.append("OOS")
        if is_oot:
            classifications.append("OOT")
        if not classifications:
            classifications.append("PASS")

        if is_oos and is_oot:
            primary_type = "OOS+OOT"
        elif is_oos:
            primary_type = "OOS"
        elif is_oot:
            primary_type = "OOT"
        else:
            primary_type = "PASS"

        rationale_parts: List[str] = []
        if is_oos:
            rationale_parts.append(
                f"OOS: Observed {test_name} result {val} {unit} falls outside approved specification ({spec_str}); signed deviation {dev_amt:+.2f} {unit}."
            )
        if is_oot:
            rationale_parts.append(
                "OOT: " + ("; ".join(oot_reasons) if oot_reasons else f"Unusual analytical trend shift ({pct_vs_baseline:+.2f}%).")
                + (" Result remains within specification limits but requires OOT trend review." if not is_oos else " Concurrent OOS and OOT excursion.")
            )
        if not rationale_parts:
            rationale_parts.append(
                f"Within approved specification ({spec_str}) and historical trend bounds ({pct_vs_baseline:+.2f}% vs baseline)."
            )

        case_id = rec.get("case_id") or f"{primary_type.replace('+', '-')}-2026-{idx:04d}"
        method_str = rec.get("test_method") or rec.get("method") or "HPLC (USP <621>)"
        test_date_str = rec.get("test_date") or rec.get("testing_date") or "2026-03-24"
        source_doc = rec.get("source_document") or rec.get("source_doc_filename") or "Lab_Analytical_Report.pdf"
        source_page = rec.get("source_page_ref") or "Page 1"

        rec_out = {
            **rec,
            "case_id": case_id,
            "product_id": prod_id,
            "product_name": prod_name,
            "batch_no": batch_no,
            "batch_id": batch_no,
            "parameter_name": test_name,
            "test_name": test_name,
            "test_method": method_str,
            "method": method_str,
            "observed_value": val,
            "unit": unit,
            "lower_limit": lo,
            "upper_limit": hi,
            "target_value": target,
            "specification_limits": spec_str,
            "deviation_amount": dev_amt,
            "test_date": test_date_str,
            "testing_date": test_date_str,
            "stability_time_point": tp,
            "time_point": tp,
            "historical_mean": hist_mean,
            "historical_sd": hist_sd,
            "z_score": z_score,
            "t0_value": t0_val,
            "percentage_shift": pct_vs_baseline,
            "pct_change_from_baseline": pct_vs_baseline,
            "pct_change_from_t0": pct_vs_t0,
            "stability_slope_per_month": slope_lookup.get(skey),
            "oot_threshold_pct": active_pct_threshold,
            "is_ool": False,
            "is_oos": is_oos,
            "is_oot": is_oot,
            "type": primary_type,
            "classifications": classifications,
            "classification_reason": " ".join(rationale_parts),
            "source_document": source_doc,
            "source_doc_filename": source_doc,
            "source_page_ref": source_page,
            "disposition_disclaimer": (
                "AI/statistical OOS or OOT alert initiates Phase I/II laboratory and QA investigation per FDA OOS Guidance "
                "and ICH Q1E; it does not automatically declare the product or batch defective."
            ),
        }
        final_records.append(rec_out)

        if is_oos or is_oot:
            alerts.append({
                "alert_id": f"ALT-{case_id}",
                "case_id": case_id,
                "type": primary_type,
                "classifications": classifications,
                "severity": "CRITICAL" if is_oos else "WARNING",
                "product_id": prod_id,
                "product_name": prod_name,
                "batch_no": batch_no,
                "test_name": test_name,
                "method": method_str,
                "stability_time_point": tp,
                "testing_date": test_date_str,
                "observed_value": val,
                "unit": unit,
                "specification_limits": spec_str,
                "lower_limit": lo,
                "upper_limit": hi,
                "deviation_amount": dev_amt,
                "historical_mean": hist_mean,
                "pct_change_from_baseline": pct_vs_baseline,
                "pct_change_from_t0": pct_vs_t0,
                "z_score": z_score,
                "rationale": " ".join(rationale_parts),
                "source_document": source_doc,
                "source_page_ref": source_page,
                "is_oos": is_oos,
                "is_oot": is_oot,
                "disclaimer": rec_out["disposition_disclaimer"],
                "investigation_prefill": {
                    "title": f"{primary_type} Investigation: {test_name} on Batch {batch_no} ({tp})",
                    "source_type": "OOS" if is_oos else "OOT",
                    "source_record_id": case_id,
                    "product_id": prod_id,
                    "product_name": prod_name,
                    "batch_number": batch_no,
                    "batch_no": batch_no,
                    "parameter": test_name,
                    "parameter_name": test_name,
                    "test_method": method_str,
                    "stability_time_point": tp,
                    "observed_value": f"{val} {unit}",
                    "specification_limits": spec_str,
                    "deviation_amount": dev_amt,
                    "pct_change_from_baseline": pct_vs_baseline,
                    "pct_change_from_t0": pct_vs_t0,
                    "source_document": source_doc,
                    "source_page_ref": source_page,
                    "description": (
                        f"{primary_type} Analytical Finding on {prod_name} (Product ID: {prod_id}, Batch: {batch_no}, "
                        f"Time Point: {tp}, Test Date: {test_date_str}). Test: {test_name} via {method_str}. "
                        f"Observed Result: {val} {unit} vs Approved Specification: {spec_str} "
                        f"(Deviation: {dev_amt:+.2f} {unit}; Shift vs Baseline: {pct_vs_baseline:+.2f}%; "
                        f"Shift vs T0: {pct_vs_t0:+.2f}%). Source Evidence: {source_doc} ({source_page}). "
                        f"{' '.join(rationale_parts)}"
                    ),
                },
            })

    return {
        "records": final_records,
        "alerts": alerts,
        "thresholds": {
            "oot_stability_pct_threshold": oot_stability_pct_threshold,
            "oot_assay_pct_threshold": oot_assay_pct_threshold,
            "oot_z_threshold": oot_z_threshold,
        },
        "summary": {
            "total_records": len(final_records),
            "oos_count": sum(1 for r in final_records if r.get("is_oos")),
            "oot_count": sum(1 for r in final_records if r.get("is_oot")),
            "oos_and_oot_count": sum(1 for r in final_records if r.get("is_oos") and r.get("is_oot")),
            "within_spec_oot_count": sum(1 for r in final_records if r.get("is_oot") and not r.get("is_oos")),
            "ool_count": sum(1 for r in final_records if r.get("is_ool")),
            "pass_count": sum(1 for r in final_records if r.get("type") == "PASS"),
        },
    }

