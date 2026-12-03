from typing import List, Dict, Any, Tuple
import numpy as np
from scipy import stats

def compute_pearson_correlation(x: List[float], y: List[float]) -> Dict[str, Any]:
    """
    Computes Pearson correlation coefficient (r) and two-tailed p-value.
    Used for correlating drift with supplier lots, calibration status, humidity.
    """
    if len(x) != len(y) or len(x) < 3:
        return {"correlation": 0.0, "p_value": 1.0, "is_significant": False}
        
    arr_x = np.array(x, dtype=float)
    arr_y = np.array(y, dtype=float)
    
    if np.std(arr_x) < 1e-9 or np.std(arr_y) < 1e-9:
        return {"correlation": 0.0, "p_value": 1.0, "is_significant": False}
        
    r, p = stats.pearsonr(arr_x, arr_y)
    
    return {
        "correlation": round(float(r), 4),
        "p_value": round(float(p), 6),
        "is_significant": bool(p < 0.05),
        "sample_size": len(x)
    }

def rank_investigation_hypotheses(
    cqa_readings: List[float],
    candidate_factors: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """
    Ranks potential root cause hypotheses based on statistical correlation and significance.
    Each factor has: factor_name, factor_type ('material_lot', 'equipment', 'environment'), values (List[float]), details.
    """
    ranked = []
    for factor in candidate_factors:
        values = factor.get("values", [])
        if len(values) == len(cqa_readings):
            res = compute_pearson_correlation(cqa_readings, values)
            ranked.append({
                "factor_name": factor.get("factor_name"),
                "factor_type": factor.get("factor_type"),
                "details": factor.get("details"),
                "correlation": res["correlation"],
                "p_value": res["p_value"],
                "is_significant": res["is_significant"],
                "confidence": round(abs(res["correlation"]) * (1.0 - res["p_value"]), 3)
            })
            
    # Sort by absolute correlation and statistical significance
    ranked.sort(key=lambda item: abs(item["correlation"]), reverse=True)
    for idx, item in enumerate(ranked):
        item["rank"] = idx + 1
    return ranked
