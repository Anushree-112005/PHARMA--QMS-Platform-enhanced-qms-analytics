from typing import Dict, Any, List

def calculate_oee(
    planned_production_time_min: float,
    operating_time_min: float,
    ideal_cycle_time_min_per_unit: float,
    total_units_produced: int,
    good_units_produced: int
) -> Dict[str, Any]:
    """
    Computes Overall Equipment Effectiveness (OEE) and loss accounting.
    OEE = Availability * Performance * Quality
    """
    if planned_production_time_min <= 0:
        return {"availability": 0.0, "performance": 0.0, "quality": 0.0, "oee": 0.0}
        
    # Availability = Operating Time / Planned Production Time
    availability = min(1.0, max(0.0, operating_time_min / planned_production_time_min))
    downtime_min = max(0.0, planned_production_time_min - operating_time_min)
    
    # Performance = (Ideal Cycle Time * Total Units) / Operating Time
    if operating_time_min > 0:
        performance = min(1.0, max(0.0, (ideal_cycle_time_min_per_unit * total_units_produced) / operating_time_min))
        speed_loss_min = max(0.0, operating_time_min - (ideal_cycle_time_min_per_unit * total_units_produced))
    else:
        performance = 0.0
        speed_loss_min = 0.0
        
    # Quality = Good Units / Total Units
    if total_units_produced > 0:
        quality = min(1.0, max(0.0, good_units_produced / total_units_produced))
        defect_units = total_units_produced - good_units_produced
    else:
        quality = 1.0
        defect_units = 0
        
    oee = availability * performance * quality
    
    return {
        "availability_pct": round(availability * 100.0, 2),
        "performance_pct": round(performance * 100.0, 2),
        "quality_pct": round(quality * 100.0, 2),
        "oee_pct": round(oee * 100.0, 2),
        "loss_breakdown": {
            "downtime_minutes": round(downtime_min, 1),
            "speed_loss_minutes": round(speed_loss_min, 1),
            "defect_units": defect_units
        }
    }
