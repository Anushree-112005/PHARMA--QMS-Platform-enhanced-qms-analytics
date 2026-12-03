import time
import asyncio
from typing import Dict, Any, Optional, List
from backend.app.core.config import settings
from backend.app.llm.usage_meter import usage_meter

class ModelRouter:
    """
    Task-to-model router configured dynamically via settings.
    Enforces primary and fallback progression, capped exponential backoff, and retry handling.
    """
    def __init__(self):
        self.routing_table = settings.MODEL_ROUTING
        
    def get_candidate_models(self, task_class: str) -> List[str]:
        mapping = self.routing_table.get(task_class, self.routing_table.get("agent_reasoning"))
        models = [mapping.get("primary")]
        if mapping.get("fallback_1"):
            models.append(mapping.get("fallback_1"))
        if mapping.get("fallback_2"):
            models.append(mapping.get("fallback_2"))
        return [m for m in models if m]

    async def execute_with_fallback(self, task_class: str, call_fn, *args, **kwargs) -> Dict[str, Any]:
        candidates = self.get_candidate_models(task_class)
        last_exception = None
        
        for attempt_idx, model_name in enumerate(candidates):
            start_t = time.perf_counter()
            try:
                # Attempt execution with model
                result = await call_fn(model_name, *args, **kwargs)
                duration = time.perf_counter() - start_t
                usage_meter.record_call(model=model_name, duration=duration, tokens=len(str(result)) // 4, success=True)
                return {
                    "success": True,
                    "model_used": model_name,
                    "duration_s": round(duration, 3),
                    "result": result,
                    "fallback_level": attempt_idx
                }
            except Exception as e:
                duration = time.perf_counter() - start_t
                is_429 = "429" in str(e)
                usage_meter.record_call(model=model_name, duration=duration, success=False, is_429=is_429)
                last_exception = e
                # Backoff before attempting next fallback
                backoff_time = min(2.0 ** attempt_idx, 8.0)
                await asyncio.sleep(backoff_time)
                continue
                
        # If all candidates fail:
        return {
            "success": False,
            "error": str(last_exception),
            "model_used": candidates[-1] if candidates else "none"
        }

model_router = ModelRouter()
