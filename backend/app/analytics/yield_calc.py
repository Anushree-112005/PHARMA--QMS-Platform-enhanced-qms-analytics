from typing import List, Dict, Any

def calculate_yield_waterfall(steps: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Computes step-by-step yield waterfall and cumulative loss for manufacturing steps.
    Each step has: name, input_kg, output_kg, target_pct
    """
    waterfall = []
    cumulative_yield = 1.0
    initial_input = steps[0]["input_kg"] if steps else 0.0
    current_input = initial_input
    
    for idx, step in enumerate(steps):
        inp = step.get("input_kg", current_input)
        out = step.get("output_kg", inp)
        step_yield = (out / inp) if inp > 0 else 0.0
        loss_kg = max(0.0, inp - out)
        cumulative_yield *= step_yield
        
        target = step.get("target_pct", 98.5) / 100.0
        deviation = round((step_yield - target) * 100.0, 2)
        
        waterfall.append({
            "step_index": idx + 1,
            "step_name": step.get("step_name", f"Step {idx+1}"),
            "input_kg": round(inp, 2),
            "output_kg": round(out, 2),
            "loss_kg": round(loss_kg, 2),
            "yield_pct": round(step_yield * 100.0, 2),
            "target_pct": round(target * 100.0, 2),
            "deviation_pct": deviation,
            "status": "PASS" if deviation >= 0.0 else "REVIEW",
            "loss_reason": step.get("loss_reason", None)
        })
        current_input = out
        
    final_output = steps[-1]["output_kg"] if steps else 0.0
    overall_yield_pct = (final_output / initial_input * 100.0) if initial_input > 0 else 0.0
    
    return {
        "initial_input_kg": round(initial_input, 2),
        "final_output_kg": round(final_output, 2),
        "overall_yield_pct": round(overall_yield_pct, 2),
        "steps": waterfall
    }
