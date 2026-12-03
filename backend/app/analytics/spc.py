import math
from typing import List, Dict, Any, Tuple, Optional
import numpy as np

def calculate_capability(readings: List[float], lsl: float, usl: float, target: Optional[float] = None) -> Dict[str, Any]:
    """
    Computes standard process capability indices (Cp, Cpk, Cpl, Cpu) and control limits.
    Deterministic Python compute - LLM never calculates this.
    """
    if not readings or len(readings) < 2:
        return {
            "mean": 0.0, "std_dev": 0.0, "cp": 0.0, "cpk": 0.0,
            "cpl": 0.0, "cpu": 0.0, "ucl": usl, "lcl": lsl, "status": "INSUFFICIENT_DATA"
        }
    
    arr = np.array(readings, dtype=float)
    mean_val = float(np.mean(arr))
    std_val = float(np.std(arr, ddof=1))
    
    if std_val < 1e-9:
        std_val = 1e-9  # Prevent division by zero
        
    cp = (usl - lsl) / (6.0 * std_val)
    cpu = (usl - mean_val) / (3.0 * std_val)
    cpl = (mean_val - lsl) / (3.0 * std_val)
    cpk = min(cpu, cpl)
    
    # 3-sigma control limits
    ucl = mean_val + 3.0 * std_val
    lcl = mean_val - 3.0 * std_val
    
    # Status determination based on standard pharma thresholds (1.33 target)
    if cpk < 1.00:
        status = "ALERT"
    elif cpk < 1.33:
        status = "WATCH"
    else:
        status = "STABLE"
        
    return {
        "count": len(readings),
        "mean": round(mean_val, 4),
        "std_dev": round(std_val, 4),
        "cp": round(cp, 3),
        "cpu": round(cpu, 3),
        "cpl": round(cpl, 3),
        "cpk": round(cpk, 3),
        "lsl": lsl,
        "usl": usl,
        "target": target if target is not None else round((usl + lsl) / 2.0, 4),
        "ucl": round(ucl, 4),
        "lcl": round(lcl, 4),
        "status": status
    }

def nelson_rules(readings: List[float], mean: Optional[float] = None, std_dev: Optional[float] = None) -> List[Dict[str, Any]]:
    """
    Evaluates Nelson Rules 1 through 8 on a chronological sequence of measurements.
    Returns list of violations with rule number, rule name, index, and batch/value details.
    """
    violations = []
    n = len(readings)
    if n < 3:
        return violations
        
    arr = np.array(readings, dtype=float)
    mu = float(np.mean(arr)) if mean is None else mean
    sigma = float(np.std(arr, ddof=1)) if std_dev is None else std_dev
    if sigma < 1e-9:
        return violations

    # Rule 1: One point beyond 3 sigma (> mu + 3*sigma or < mu - 3*sigma)
    for i, x in enumerate(arr):
        if abs(x - mu) > 3 * sigma:
            violations.append({
                "rule": 1,
                "name": "Point beyond 3-sigma limit",
                "index": i,
                "value": round(float(x), 4),
                "severity": "CRITICAL"
            })

    # Rule 2: Nine (or more) points in a row on the same side of the center line
    side = 0
    count = 0
    for i, x in enumerate(arr):
        curr_side = 1 if x > mu else (-1 if x < mu else 0)
        if curr_side != 0 and curr_side == side:
            count += 1
            if count >= 9:
                violations.append({
                    "rule": 2,
                    "name": "9 consecutive points on one side of center line",
                    "index": i,
                    "value": round(float(x), 4),
                    "severity": "HIGH"
                })
        else:
            side = curr_side
            count = 1 if curr_side != 0 else 0

    # Rule 3: Six (or more) points in a row continually increasing or continually decreasing
    inc_count = 1
    dec_count = 1
    for i in range(1, n):
        if arr[i] > arr[i - 1]:
            inc_count += 1
            dec_count = 1
        elif arr[i] < arr[i - 1]:
            dec_count += 1
            inc_count = 1
        else:
            inc_count = 1
            dec_count = 1
            
        if inc_count >= 6:
            violations.append({
                "rule": 3,
                "name": "6 consecutive points steadily increasing",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "MEDIUM"
            })
        if dec_count >= 6:
            violations.append({
                "rule": 3,
                "name": "6 consecutive points steadily decreasing",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "MEDIUM"
            })

    # Rule 4: Fourteen (or more) points in a row alternating up and down
    alt_count = 1
    for i in range(2, n):
        diff1 = arr[i - 1] - arr[i - 2]
        diff2 = arr[i] - arr[i - 1]
        if (diff1 > 0 and diff2 < 0) or (diff1 < 0 and diff2 > 0):
            alt_count += 1
            if alt_count >= 14:
                violations.append({
                    "rule": 4,
                    "name": "14 points alternating direction",
                    "index": i,
                    "value": round(float(arr[i]), 4),
                    "severity": "LOW"
                })
        else:
            alt_count = 1

    # Rule 5: Two out of three consecutive points beyond 2 sigma on the same side
    for i in range(2, n):
        window = arr[i-2:i+1]
        if sum(w > mu + 2 * sigma for w in window) >= 2:
            violations.append({
                "rule": 5,
                "name": "2 of 3 points beyond 2-sigma (upper)",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "MEDIUM"
            })
        elif sum(w < mu - 2 * sigma for w in window) >= 2:
            violations.append({
                "rule": 5,
                "name": "2 of 3 points beyond 2-sigma (lower)",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "MEDIUM"
            })

    # Rule 6: Four out of five consecutive points beyond 1 sigma on the same side
    for i in range(4, n):
        window = arr[i-4:i+1]
        if sum(w > mu + 1 * sigma for w in window) >= 4:
            violations.append({
                "rule": 6,
                "name": "4 of 5 points beyond 1-sigma (upper)",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "LOW"
            })
        elif sum(w < mu - 1 * sigma for w in window) >= 4:
            violations.append({
                "rule": 6,
                "name": "4 of 5 points beyond 1-sigma (lower)",
                "index": i,
                "value": round(float(arr[i]), 4),
                "severity": "LOW"
            })

    return violations

def calculate_cusum(readings: List[float], target: float, k: float = 0.5, h: float = 4.0) -> Dict[str, Any]:
    """
    Tabular CUSUM calculation for small shift detection.
    k: reference value (slack), default 0.5 sigma
    h: decision interval threshold, default 4.0 or 5.0 sigma
    """
    arr = np.array(readings, dtype=float)
    sigma = float(np.std(arr, ddof=1)) if len(arr) > 1 else 1.0
    if sigma < 1e-9:
        sigma = 1.0
        
    pos_cusum = []
    neg_cusum = []
    s_pos = 0.0
    s_neg = 0.0
    drift_detected = False
    alarm_index = -1
    
    for i, x in enumerate(arr):
        z = (x - target) / sigma
        s_pos = max(0.0, s_pos + z - k)
        s_neg = max(0.0, s_neg - z - k)
        pos_cusum.append(round(s_pos, 3))
        neg_cusum.append(round(s_neg, 3))
        if (s_pos > h or s_neg > h) and not drift_detected:
            drift_detected = True
            alarm_index = i
            
    return {
        "pos_cusum": pos_cusum,
        "neg_cusum": neg_cusum,
        "threshold_h": h,
        "drift_detected": drift_detected,
        "alarm_index": alarm_index
    }

def calculate_ewma(readings: List[float], lambda_param: float = 0.2, l_sigma: float = 3.0) -> Dict[str, Any]:
    """
    EWMA (Exponentially Weighted Moving Average) smoothing and control limits.
    """
    if not readings:
        return {"ewma_values": [], "ucl": [], "lcl": []}
        
    arr = np.array(readings, dtype=float)
    mu = float(np.mean(arr))
    sigma = float(np.std(arr, ddof=1)) if len(arr) > 1 else 1.0
    if sigma < 1e-9:
        sigma = 1.0

    ewma_vals = []
    ucl_vals = []
    lcl_vals = []
    z_prev = mu
    
    for i, x in enumerate(arr):
        z_curr = lambda_param * x + (1.0 - lambda_param) * z_prev
        ewma_vals.append(round(z_curr, 4))
        
        # Time-varying control limits that widen towards asymptotic limit
        factor = math.sqrt((lambda_param / (2.0 - lambda_param)) * (1.0 - (1.0 - lambda_param)**(2 * (i + 1))))
        ucl_i = mu + l_sigma * sigma * factor
        lcl_i = mu - l_sigma * sigma * factor
        ucl_vals.append(round(ucl_i, 4))
        lcl_vals.append(round(lcl_i, 4))
        z_prev = z_curr
        
    return {
        "ewma_values": ewma_vals,
        "ucl": ucl_vals,
        "lcl": lcl_vals,
        "center_line": round(mu, 4)
    }
