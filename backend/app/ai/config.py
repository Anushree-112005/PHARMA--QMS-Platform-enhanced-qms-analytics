import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class AISettings(BaseSettings):
    """
    Configuration settings for local Ollama-powered AI foundation in PharmaAI.
    Optimized for Windows 11 with 8 GB physical RAM.
    """
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Ollama Local Service Configuration
    OLLAMA_BASE_URL: str = Field(default="http://127.0.0.1:11434", description="Base URL for local Ollama engine")
    OLLAMA_MODEL: str = Field(default="qwen2.5:1.5b", description="Default instruction-tuned language model")
    OLLAMA_EMBEDDING_MODEL: str = Field(default="nomic-embed-text", description="Default dense vector embedding model")
    
    # Feature Toggles & Concurrency Limits
    AI_ENABLED: bool = Field(default=True, description="Master toggle for AI-assisted analytical capabilities")
    AI_MAX_CONCURRENT_REQUESTS: int = Field(default=1, description="Strict concurrency limit to prevent RAM thrashing on 8 GB laptop")
    AI_QUEUE_TIMEOUT_SECONDS: float = Field(default=45.0, description="Max seconds a request can wait in queue for generation lock")
    AI_INFERENCE_TIMEOUT_SECONDS: float = Field(default=180.0, description="Max timeout for a single LLM generation request")
    
    # Token Boundaries & Hyperparameters
    AI_MAX_CONTEXT_TOKENS: int = Field(default=2048, description="Maximum context window passed to small language model")
    AI_MAX_OUTPUT_TOKENS: int = Field(default=1024, description="Maximum tokens generated in structured JSON response")
    AI_TEMPERATURE: float = Field(default=0.1, description="Low temperature for deterministic, reproducible QMS summaries")
    AI_KEEP_ALIVE: str = Field(default="5m", description="Ollama memory persistence duration between inference calls")
    
    # Prompt & Audit Metadata
    AI_PROMPT_VERSION: str = Field(default="1.0.0", description="Semantic prompt template version for GxP audit tracking")

ai_settings = AISettings()
