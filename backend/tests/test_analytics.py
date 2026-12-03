import pytest
import numpy as np
from backend.app.analytics.spc import calculate_capability, nelson_rules, calculate_cusum, calculate_ewma
from backend.app.analytics.oee import calculate_oee
from backend.app.analytics.yield_calc import calculate_yield_waterfall
from backend.app.analytics.correlation import compute_pearson_correlation
from backend.app.analytics.forecast import calculate_wape, generate_sku_forecast, calculate_inventory_metrics

def test_capability_calculation():
    # Known dataset: mean = 90, std dev approx
    readings = [89.5, 90.0, 90.5, 89.8, 90.2, 89.9, 90.1, 90.0]
    cap = calculate_capability(readings, lsl=80.0, usl=100.0, target=90.0)
    assert cap["mean"] == pytest.approx(90.0, abs=0.2)
    assert cap["cpk"] > 1.33
    assert cap["status"] == "STABLE"

def test_nelson_rule_1_violation():
    # Mean ~ 50, sigma ~ 2. Add an outlier at 70
    readings = [50.0] * 10 + [70.0]
    violations = nelson_rules(readings)
    r1 = [v for v in violations if v["rule"] == 1]
    assert len(r1) > 0

def test_nelson_rule_2_violation():
    # 9 points strictly above mean
    readings = [50.0] * 5 + [55.0] * 10
    violations = nelson_rules(readings)
    r2 = [v for v in violations if v["rule"] == 2]
    assert len(r2) > 0

def test_oee_calculation():
    res = calculate_oee(
        planned_production_time_min=480.0,
        operating_time_min=432.0,  # 90% availability
        ideal_cycle_time_min_per_unit=0.4,
        total_units_produced=1000, # 1000 * 0.4 = 400 min -> 400/432 = 92.6% performance
        good_units_produced=980    # 98% quality
    )
    assert res["availability_pct"] == 90.0
    assert res["quality_pct"] == 98.0
    assert res["oee_pct"] > 80.0

def test_yield_waterfall():
    steps = [
        {"step_name": "Granulation", "input_kg": 100.0, "output_kg": 99.0, "target_pct": 98.5},
        {"step_name": "Compression", "input_kg": 99.0, "output_kg": 98.0, "target_pct": 98.5}
    ]
    res = calculate_yield_waterfall(steps)
    assert res["initial_input_kg"] == 100.0
    assert res["final_output_kg"] == 98.0
    assert res["overall_yield_pct"] == 98.0

def test_wape_forecast():
    actuals = [100.0, 200.0, 300.0]
    forecasts = [110.0, 190.0, 310.0]
    # Errors: 10 + 10 + 10 = 30. Sum actuals = 600. WAPE = (30/600)*100 = 5.0%
    wape = calculate_wape(actuals, forecasts)
    assert wape == 5.0

def test_pearson_correlation():
    x = [1.0, 2.0, 3.0, 4.0, 5.0]
    y = [2.0, 4.0, 6.0, 8.0, 10.0]
    corr = compute_pearson_correlation(x, y)
    assert corr["correlation"] == 1.0
    assert corr["is_significant"] == True
