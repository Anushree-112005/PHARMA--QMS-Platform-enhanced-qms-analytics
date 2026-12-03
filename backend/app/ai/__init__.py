"""
PharmaAI Shared AI Foundation Package.
Provides lightweight, local AI orchestration for Core QMS Analytics modules
(Deviations, Investigations, CAPA, and Change Control) powered by Ollama.
"""

from backend.app.ai.config import ai_settings
from backend.app.ai.ollama_client import OllamaClient, ollama_client
from backend.app.ai.ai_orchestrator import AIOrchestrator, ai_orchestrator

__all__ = [
    "ai_settings",
    "OllamaClient",
    "ollama_client",
    "AIOrchestrator",
    "ai_orchestrator"
]

