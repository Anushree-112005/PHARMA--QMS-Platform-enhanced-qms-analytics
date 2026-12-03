from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from pydantic import BaseModel, Field

class AIHealthResponse(BaseModel):
    """Health and runtime availability status for local AI service."""
    status: str = Field(description="'online', 'offline', or 'degraded'")
    ollama_available: bool = Field(description="Whether local Ollama HTTP server is reachable")
    configured_model: str = Field(description="Configured language model name (e.g. qwen2.5:1.5b)")
    model_available: bool = Field(description="Whether the language model is installed in local Ollama storage")
    configured_embedding_model: str = Field(description="Configured embedding model (e.g. nomic-embed-text)")
    embedding_model_available: bool = Field(description="Whether the embedding model is installed in local Ollama storage")
    concurrency_limit: int = Field(default=1, description="Maximum concurrent generation requests permitted")
    active_requests: int = Field(default=0, description="Currently running inference jobs")
    details: Optional[str] = Field(default=None, description="Human-readable status or safe error summary")
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class EvidenceItem(BaseModel):
    """Reference to an authorized source quality record supplied as evidence."""
    record_id: str = Field(description="Unique business record number (e.g., DEV-2026-088, CAPA-2026-012)")
    module: str = Field(description="Originating QMS module (deviation, investigation, capa, change_control)")
    title: Optional[str] = None
    summary_excerpt: Optional[str] = None

class Observation(BaseModel):
    """An analytical finding derived strictly from supplied quality evidence."""
    finding: str = Field(description="Concise description of the observed pattern or anomaly")
    evidence_ids: List[str] = Field(default_factory=list, description="List of record IDs directly supporting this finding")
    explanation: str = Field(description="Contextual explanation based on the supplied records")
    citation_status: Optional[str] = Field(default="VERIFIED", description="VERIFIED, PARTIAL, or UNVERIFIED_REMOVED")

class RiskSignal(BaseModel):
    """Potential risk or recurrence pattern flagged for QA awareness."""
    signal: str = Field(description="Description of the potential operational or compliance risk")
    evidence_ids: List[str] = Field(default_factory=list, description="Record IDs demonstrating this risk signal")
    confidence: str = Field(default="MEDIUM", description="Confidence level: HIGH, MEDIUM, or LOW")
    citation_status: Optional[str] = Field(default="VERIFIED", description="VERIFIED, PARTIAL, or UNVERIFIED_REMOVED")

class AIAnalysisRequest(BaseModel):
    """Inbound request payload for module-level AI analysis."""
    module_name: str = Field(description="Target QMS module: deviation, investigation, capa, change_control")
    analysis_type: str = Field(default="summary", description="Analysis mode: summary, trend_explanation, recurrence_audit, completeness_review, impact_summary")
    filters: Dict[str, Any] = Field(default_factory=dict, description="Active dashboard filter parameters (year, quarter, department, etc.)")
    evidence_records: List[Dict[str, Any]] = Field(default_factory=list, description="Authorized records retrieved from PostgreSQL")
    deterministic_metrics: Dict[str, Any] = Field(default_factory=dict, description="Pre-computed SQL/Python metrics (counts, percentages, deltas)")
    user_id: Optional[str] = Field(default="system", description="Requesting user identifier for GxP audit provenance")
    user_role: Optional[str] = Field(default="Quality Auditor", description="Requesting user role")

class RawLLMOutput(BaseModel):
    """Pydantic model validating raw JSON emitted by Qwen 2.5 1.5B."""
    summary: str = Field(default="No analytical summary generated.")
    observations: List[Observation] = Field(default_factory=list)
    risk_signals: List[RiskSignal] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    recommended_reviews: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)

class AIAnalysisResult(BaseModel):
    """Normalized, validated response presented to the frontend and persisted to audit log."""
    analysis_id: str = Field(description="Unique run tracking identifier (e.g., AI-RUN-A1B2C3D4)")
    module: str = Field(description="Target module (deviation, investigation, capa, change_control)")
    analysis_type: str = Field(description="Type of analysis executed")
    status: str = Field(description="COMPLETED, PARTIALLY_VALIDATED, INSUFFICIENT_EVIDENCE, UNAVAILABLE, or FAILED")
    validation_status: str = Field(description="PASSED, PARTIALLY_VALIDATED, or REJECTED")
    summary: str = Field(description="Concise evidence-grounded executive narrative")
    observations: List[Observation] = Field(default_factory=list)
    risk_signals: List[RiskSignal] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    recommended_reviews: List[str] = Field(default_factory=list)
    verified_evidence_ids: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    model_name: str = Field(description="Name of Ollama model utilized")
    prompt_version: str = Field(description="Version of prompt template utilized")
    execution_duration_ms: Optional[int] = Field(default=None, description="Inference latency in milliseconds")
    generated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

