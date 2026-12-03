import math
from typing import List, Dict, Any, Optional
import numpy as np

def calculate_wape(actuals: List[float], forecasts: List[float]) -> float:
    """
    Weighted Absolute Percentage Error (WAPE).
    WAPE = (sum |Actual - Forecast| / sum Actual) * 100
    """
    if not actuals or not forecasts or len(actuals) != len(forecasts):
        return 0.0
    sum_actual = sum(actuals)
    if sum_actual <= 0:
        return 0.0
    sum_abs_err = sum(abs(a - f) for a, f in zip(actuals, forecasts))
    return round((sum_abs_err / sum_actual) * 100.0, 2)

def generate_sku_forecast(
    historical_weekly_demand: List[float],
    horizon_weeks: int = 12,
    alpha: float = 0.3
) -> Dict[str, Any]:
    """
    Exponential smoothing forecast with prediction intervals.
    """
    if not historical_weekly_demand:
        return {"forecasts": [], "wape": 0.0}
        
    arr = np.array(historical_weekly_demand, dtype=float)
    mu = float(np.mean(arr))
    sigma = float(np.std(arr, ddof=1)) if len(arr) > 1 else 10.0
    
    # Back-tested fitted values for WAPE
    fitted = []
    level = arr[0]
    for x in arr:
        level = alpha * x + (1.0 - alpha) * level
        fitted.append(level)
    backtest_wape = calculate_wape(list(arr), fitted)
    
    # Forecast future weeks
    future_forecasts = []
    last_level = fitted[-1] if fitted else mu
    for w in range(1, horizon_weeks + 1):
        # Slightly widening interval over horizon
        z_score = 1.96  # 95% confidence
        interval_margin = z_score * sigma * math.sqrt(1 + 0.05 * w)
        pred = round(last_level, 1)
        future_forecasts.append({
            "week_ahead": w,
            "quantity_predicted": pred,
            "lower_bound": max(0.0, round(pred - interval_margin, 1)),
            "upper_bound": round(pred + interval_margin, 1)
        })
        
    return {
        "wape_pct": backtest_wape,
        "historical_mean": round(mu, 1),
        "weekly_forecasts": future_forecasts
    }

def calculate_inventory_metrics(
    current_stock: float,
    avg_weekly_demand: float,
    lead_time_days: int = 30,
    service_level_z: float = 1.65,  # 95% service level
    demand_std_dev_weekly: float = 15.0
) -> Dict[str, Any]:
    """
    Computes Days of Cover, Safety Stock, Reorder Point, and Stockout Risk status.
    """
    daily_demand = avg_weekly_demand / 7.0 if avg_weekly_demand > 0 else 1.0
    days_of_cover = round(current_stock / daily_demand, 1) if daily_demand > 0 else 999.0
    
    lead_time_weeks = lead_time_days / 7.0
    safety_stock = round(service_level_z * demand_std_dev_weekly * math.sqrt(lead_time_weeks), 1)
    reorder_point = round((avg_weekly_demand * lead_time_weeks) + safety_stock, 1)
    
    if days_of_cover < lead_time_days:
        status = "STOCKOUT_RISK"
    elif days_of_cover < (lead_time_days * 1.5):
        status = "WATCH"
    else:
        status = "HEALTHY"
        
    return {
        "current_stock": current_stock,
        "days_of_cover": days_of_cover,
        "lead_time_days": lead_time_days,
        "safety_stock_units": safety_stock,
        "reorder_point_units": reorder_point,
        "status": status,
        "suggested_replenishment": max(0.0, round(reorder_point + safety_stock - current_stock, 1))
    }

def run_what_if_scenario(
    base_demand_plan: List[Dict[str, Any]],
    demand_surge_pct: float = 0.0,
    supplier_delay_days: int = 0,
    line_downtime_days: int = 0
) -> Dict[str, Any]:
    """
    Calculates impact of demand shock, supplier delay, or line downtime within seconds.
    """
    results = []
    total_stockout_skus = 0
    total_unmet_units = 0.0
    
    for item in base_demand_plan:
        sku = item["sku"]
        current_stock = item["current_stock"]
        base_demand = item["weekly_demand"]
        lead_time = item.get("lead_time_days", 30) + supplier_delay_days
        
        adjusted_weekly_demand = base_demand * (1.0 + demand_surge_pct / 100.0)
        daily_demand = adjusted_weekly_demand / 7.0
        
        effective_stock = current_stock
        if line_downtime_days > 0:
            lost_production = (line_downtime_days / 7.0) * base_demand
            effective_stock = max(0.0, effective_stock - lost_production)
            
        doc = round(effective_stock / daily_demand, 1) if daily_demand > 0 else 999.0
        is_risk = doc < lead_time
        if is_risk:
            total_stockout_skus += 1
            unmet = max(0.0, (lead_time - doc) * daily_demand)
            total_unmet_units += unmet
            
        results.append({
            "sku": sku,
            "days_of_cover": doc,
            "effective_lead_time": lead_time,
            "is_stockout_risk": is_risk,
            "projected_deficit_units": round(max(0.0, (lead_time - doc) * daily_demand), 1)
        })
        
    return {
        "demand_surge_pct": demand_surge_pct,
        "supplier_delay_days": supplier_delay_days,
        "line_downtime_days": line_downtime_days,
        "affected_skus_count": total_stockout_skus,
        "total_projected_deficit_units": round(total_unmet_units, 1),
        "sku_impacts": results
    }
