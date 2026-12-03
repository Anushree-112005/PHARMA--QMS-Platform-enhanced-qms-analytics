from typing import List, Dict
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    PROJECT_NAME: str = "Pharma Intelligence Panel"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    SEED_DEMO_DATA: bool = False

    # Security
    SECRET_KEY: str = "demo-pharma-ai-secret-key-change-in-production-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database: PostgreSQL (Exclusive database)
    DATABASE_URL: str = "postgresql+asyncpg://postgres:root@localhost:5432/pharma_intel"
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]
    
    # Ollama Local Instance (Running on E:\Ollama with models in E:\Ollama\models)
    OLLAMA_API_BASE: str = "http://127.0.0.1:11434/api"
    OLLAMA_API_KEY: str = ""
    USE_FALLBACK_IF_NO_KEY: bool = False
    USE_MOCK_LLM_IF_NO_KEY: bool = False
    
    # Model routing table pointing to verified local Ollama models
    MODEL_ROUTING: Dict[str, Dict[str, str]] = {
        "bulk_extraction": {
            "primary": "qwen2.5:1.5b",
            "fallback_1": "qwen2.5:1.5b",
            "fallback_2": "qwen2.5:1.5b"
        },
        "agent_reasoning": {
            "primary": "qwen2.5:1.5b",
            "fallback_1": "qwen2.5:1.5b",
            "fallback_2": "qwen2.5:1.5b"
        },
        "long_synthesis": {
            "primary": "qwen2.5:1.5b",
            "fallback_1": "qwen2.5:1.5b",
            "fallback_2": "qwen2.5:1.5b"
        },
        "scanned_vision": {
            "primary": "qwen2.5:1.5b",
            "fallback_1": "qwen2.5:1.5b",
            "fallback_2": "qwen2.5:1.5b"
        }
    }
    
    # Free tier cloud quotas
    MAX_CONCURRENT_JOBS: int = 1
    SESSION_LIMIT_HOURS: int = 5
    WEEKLY_LIMIT_DAYS: int = 7
    REQUEST_TIMEOUT_SECONDS: int = 60
    MAX_RETRIES: int = 3
    
    # Capability Thresholds (configurable)
    CPK_ALERT_THRESHOLD: float = 1.00
    CPK_WATCH_THRESHOLD: float = 1.33
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

settings = Settings()
