from datetime import datetime, timezone, timedelta
from typing import Dict, Any

class UsageMeter:
    """
    Session quota tracker for Ollama Cloud free tier.
    Tracks consumed calls, tokens, duration, and session reset intervals (every 5 hours).
    """
    def __init__(self):
        self.session_start = datetime.now(timezone.utc)
        self.total_calls = 0
        self.total_tokens = 0
        self.total_duration_sec = 0.0
        self.failed_calls = 0
        self.rate_limit_hits = 0
        self.call_history = []
        
    def check_and_reset_session(self):
        now = datetime.now(timezone.utc)
        if now - self.session_start > timedelta(hours=5):
            self.session_start = now
            self.total_calls = 0
            self.total_tokens = 0
            self.total_duration_sec = 0.0
            
    def record_call(self, model: str, duration: float, tokens: int = 150, success: bool = True, is_429: bool = False):
        self.check_and_reset_session()
        self.total_calls += 1
        self.total_duration_sec += duration
        self.total_tokens += tokens
        if not success:
            self.failed_calls += 1
        if is_429:
            self.rate_limit_hits += 1
            
        self.call_history.append({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "model": model,
            "duration": round(duration, 3),
            "tokens": tokens,
            "success": success
        })
        if len(self.call_history) > 100:
            self.call_history.pop(0)
            
    def get_stats(self) -> Dict[str, Any]:
        self.check_and_reset_session()
        reset_time = self.session_start + timedelta(hours=5)
        now = datetime.now(timezone.utc)
        time_until_reset_min = max(0, int((reset_time - now).total_seconds() / 60))
        
        # Free tier session limits (guidance estimate: ~100 calls or 500k tokens per 5h window)
        quota_used_pct = min(100.0, round((self.total_calls / 100.0) * 100.0, 1))
        
        return {
            "session_calls": self.total_calls,
            "session_tokens": self.total_tokens,
            "session_duration_sec": round(self.total_duration_sec, 2),
            "quota_used_pct": quota_used_pct,
            "minutes_until_session_reset": time_until_reset_min,
            "rate_limit_hits": self.rate_limit_hits,
            "session_start": self.session_start.isoformat(),
            "status": "NEAR_LIMIT" if quota_used_pct >= 85.0 else "HEALTHY"
        }

usage_meter = UsageMeter()
