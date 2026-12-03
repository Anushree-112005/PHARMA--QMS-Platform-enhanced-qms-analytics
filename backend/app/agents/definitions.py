from typing import Dict, Any, List
from backend.app.agents.base_agent import BasePharmaAgent

class QualityInvestigatorAgent(BasePharmaAgent):
    def __init__(self):
        super().__init__(
            name="Quality Investigator",
            role="Quality",
            allowed_tools=[
                "query_cqa_measurements",
                "compute_cqa_capability",
                "correlate_lots_and_equipment",
                "find_similar_deviations",
                "check_equipment_calibration"
            ],
            task_class="agent_reasoning",
            prompt_version="v1.2"
        )

class ProcessIntelligenceAgent(BasePharmaAgent):
    def __init__(self):
        super().__init__(
            name="Process Intelligence Agent",
            role="Manufacturing",
            allowed_tools=[
                "query_manufacturing_telemetry",
                "calculate_oee",
                "calculate_yield_waterfall",
                "detect_nelson_drift"
            ],
            task_class="agent_reasoning",
            prompt_version="v1.1"
        )

class RegulatoryReadinessAgent(BasePharmaAgent):
    def __init__(self):
        super().__init__(
            name="Regulatory Readiness Agent",
            role="Regulatory",
            allowed_tools=[
                "check_ctd_completeness",
                "track_registration_renewals",
                "evaluate_commitments"
            ],
            task_class="long_synthesis",
            prompt_version="v1.0"
        )

class SupplyDemandAgent(BasePharmaAgent):
    def __init__(self):
        super().__init__(
            name="Supply & Demand Agent",
            role="Supply",
            allowed_tools=[
                "generate_sku_forecast",
                "calculate_inventory_metrics",
                "run_what_if_scenario"
            ],
            task_class="agent_reasoning",
            prompt_version="v1.0"
        )

# Factory helper
def get_agent_by_name(name: str) -> BasePharmaAgent:
    mapping = {
        "quality": QualityInvestigatorAgent(),
        "manufacturing": ProcessIntelligenceAgent(),
        "regulatory": RegulatoryReadinessAgent(),
        "supply": SupplyDemandAgent(),
    }
    return mapping.get(name.lower(), QualityInvestigatorAgent())
