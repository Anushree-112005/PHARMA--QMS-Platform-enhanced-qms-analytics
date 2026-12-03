import asyncio
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.ai.config import ai_settings
from backend.app.ai.ollama_client import OllamaClient, ollama_client
from backend.app.ai.prompt_manager import PromptManager, prompt_manager
from backend.app.ai.context_builder import ContextBuilder, context_builder
from backend.app.ai.output_validator import OutputValidator, output_validator
from backend.app.ai.citation_validator import CitationValidator, citation_validator
from backend.app.ai.audit_service import AIAuditService, ai_audit_service
from backend.app.ai.schemas.common import AIAnalysisRequest, AIAnalysisResult, AIHealthResponse

logger = logging.getLogger("pharma_ai.orchestrator")

class AIOrchestrator:
    """
    Central Orchestrator for all PharmaAI Core QMS Analytics modules.
    Enforces concurrency queueing (1 request on 8 GB laptop), schema validation,
    strict citation verification, and immutable audit logging.
    """
    def __init__(self, client: Optional[OllamaClient] = None):
        self.client = client or ollama_client
        self._lock = asyncio.Lock()
        self._active_requests = 0

    @property
    def active_requests(self) -> int:
        return self._active_requests

    async def get_health(self) -> AIHealthResponse:
        """Returns runtime availability and model health."""
        return await self.client.get_health(active_requests=self._active_requests)

    async def analyze(
        self,
        request: AIAnalysisRequest,
        db: Optional[AsyncSession] = None
    ) -> AIAnalysisResult:
        """
        Executes an end-to-end AI analytics workflow for a QMS module.
        """
        run_id = f"AI-RUN-{uuid.uuid4().hex[:8].upper()}"
        start_time = time.perf_counter()
        module_name = request.module_name.lower()
        prompt_ver = prompt_manager.get_version()
        model_name = self.client.model

        # 1. Edge Case: Empty Evidence and Metrics Check
        if not request.evidence_records and not request.deterministic_metrics:
            duration_ms = int((time.perf_counter() - start_time) * 1000)
            result = AIAnalysisResult(
                analysis_id=run_id,
                module=module_name,
                analysis_type=request.analysis_type,
                status="INSUFFICIENT_EVIDENCE",
                validation_status="PASSED",
                summary="Insufficient evidence to generate an analytical evaluation. No matching quality records found.",
                observations=[],
                risk_signals=[],
                missing_information=["No records or metrics were supplied for the selected filters."],
                recommended_reviews=["Verify filter criteria (Year, Quarter, Department)."],
                verified_evidence_ids=[],
                limitations=["Analysis skipped: zero input records provided."],
                model_name=model_name,
                prompt_version=prompt_ver,
                execution_duration_ms=duration_ms
            )
            await ai_audit_service.log_run(
                db=db,
                analysis_id=run_id,
                module_name=module_name,
                analysis_type=request.analysis_type,
                user_id=request.user_id or "system",
                user_role=request.user_role or "Quality Auditor",
                filters=request.filters,
                model_name=model_name,
                prompt_version=prompt_ver,
                status=result.status,
                validation_status=result.validation_status,
                verified_evidence_ids=[],
                duration_ms=duration_ms
            )
            return result

        # 2. Acquire Concurrency Lock with Bounded Timeout
        lock_acquired = False
        try:
            await asyncio.wait_for(
                self._lock.acquire(),
                timeout=ai_settings.AI_QUEUE_TIMEOUT_SECONDS
            )
            lock_acquired = True
            self._active_requests += 1

            # 3. Check Local AI Service Health
            health = await self.client.get_health(active_requests=self._active_requests)
            if not health.ollama_available or not health.model_available:
                err_detail = health.details or "Local Ollama server or model is offline."
                duration_ms = int((time.perf_counter() - start_time) * 1000)
                result = AIAnalysisResult(
                    analysis_id=run_id,
                    module=module_name,
                    analysis_type=request.analysis_type,
                    status="UNAVAILABLE",
                    validation_status="REJECTED",
                    summary="Local AI analytics engine is currently unavailable.",
                    observations=[],
                    risk_signals=[],
                    missing_information=[],
                    recommended_reviews=["Start Ollama via start_ollama.bat and verify qwen2.5:1.5b is loaded."],
                    verified_evidence_ids=[],
                    limitations=[f"Service offline: {err_detail}"],
                    model_name=model_name,
                    prompt_version=prompt_ver,
                    execution_duration_ms=duration_ms
                )
                await ai_audit_service.log_run(
                    db=db,
                    analysis_id=run_id,
                    module_name=module_name,
                    analysis_type=request.analysis_type,
                    user_id=request.user_id or "system",
                    user_role=request.user_role or "Quality Auditor",
                    filters=request.filters,
                    model_name=model_name,
                    prompt_version=prompt_ver,
                    status=result.status,
                    validation_status=result.validation_status,
                    verified_evidence_ids=[],
                    duration_ms=duration_ms,
                    error_message=err_detail
                )
                return result

            # 4. Build Prompts & Context
            sys_prompt = prompt_manager.get_system_prompt(module_name)
            user_prompt, supplied_record_ids = context_builder.build_user_prompt(
                module_name=module_name,
                analysis_type=request.analysis_type,
                filters=request.filters,
                metrics=request.deterministic_metrics,
                records=request.evidence_records
            )

            # 5. Call Local Ollama Engine
            try:
                raw_json = await self.client.generate_chat_json(
                    system_prompt=sys_prompt,
                    user_prompt=user_prompt
                )
            except Exception as e:
                duration_ms = int((time.perf_counter() - start_time) * 1000)
                err_msg = f"Inference execution failed: {type(e).__name__} - {str(e)}"
                result = AIAnalysisResult(
                    analysis_id=run_id,
                    module=module_name,
                    analysis_type=request.analysis_type,
                    status="FAILED",
                    validation_status="REJECTED",
                    summary="AI analytics could not be generated due to an inference error.",
                    observations=[],
                    risk_signals=[],
                    missing_information=[],
                    recommended_reviews=[],
                    verified_evidence_ids=[],
                    limitations=[err_msg],
                    model_name=model_name,
                    prompt_version=prompt_ver,
                    execution_duration_ms=duration_ms
                )
                await ai_audit_service.log_run(
                    db=db,
                    analysis_id=run_id,
                    module_name=module_name,
                    analysis_type=request.analysis_type,
                    user_id=request.user_id or "system",
                    user_role=request.user_role or "Quality Auditor",
                    filters=request.filters,
                    model_name=model_name,
                    prompt_version=prompt_ver,
                    status=result.status,
                    validation_status=result.validation_status,
                    verified_evidence_ids=[],
                    duration_ms=duration_ms,
                    error_message=err_msg
                )
                return result

        except asyncio.TimeoutError:
            duration_ms = int((time.perf_counter() - start_time) * 1000)
            err_msg = f"Request timed out waiting in AI concurrency queue ({ai_settings.AI_QUEUE_TIMEOUT_SECONDS}s)."
            return AIAnalysisResult(
                analysis_id=run_id,
                module=module_name,
                analysis_type=request.analysis_type,
                status="UNAVAILABLE",
                validation_status="REJECTED",
                summary="AI service is currently busy processing another quality analysis.",
                observations=[],
                risk_signals=[],
                missing_information=[],
                recommended_reviews=["Retry generation after the active analysis completes."],
                verified_evidence_ids=[],
                limitations=[err_msg],
                model_name=model_name,
                prompt_version=prompt_ver,
                execution_duration_ms=duration_ms
            )
        finally:
            if lock_acquired:
                self._active_requests = max(0, self._active_requests - 1)
                self._lock.release()

        # 6. Validate Output Schema via Pydantic
        parsed_output, val_status, val_issues = output_validator.validate_raw_json(raw_json)

        # 7. Strictly Verify Citations against Authorized Supplied IDs
        verified_obs, verified_risks, verified_ids, rejected_ids = citation_validator.verify(
            observations=parsed_output.observations,
            risk_signals=parsed_output.risk_signals,
            supplied_record_ids=supplied_record_ids
        )

        # 8. Compile Limitations and Final Quality Status
        limitations = list(parsed_output.limitations)
        if rejected_ids:
            limitations.append(
                f"Flagged unsupported citations removed: {', '.join(rejected_ids)}. IDs not found in authorized evidence."
            )
            val_status = "PARTIALLY_VALIDATED"

        final_status = "COMPLETED"
        if val_status == "REJECTED":
            final_status = "FAILED"
        elif val_status == "PARTIALLY_VALIDATED":
            final_status = "PARTIALLY_VALIDATED"

        duration_ms = int((time.perf_counter() - start_time) * 1000)

        result = AIAnalysisResult(
            analysis_id=run_id,
            module=module_name,
            analysis_type=request.analysis_type,
            status=final_status,
            validation_status=val_status,
            summary=parsed_output.summary,
            observations=verified_obs,
            risk_signals=verified_risks,
            missing_information=parsed_output.missing_information,
            recommended_reviews=parsed_output.recommended_reviews,
            verified_evidence_ids=verified_ids,
            limitations=limitations,
            model_name=model_name,
            prompt_version=prompt_ver,
            execution_duration_ms=duration_ms
        )

        # 9. Write GxP Audit Log
        await ai_audit_service.log_run(
            db=db,
            analysis_id=run_id,
            module_name=module_name,
            analysis_type=request.analysis_type,
            user_id=request.user_id or "system",
            user_role=request.user_role or "Quality Auditor",
            filters=request.filters,
            model_name=model_name,
            prompt_version=prompt_ver,
            status=result.status,
            validation_status=result.validation_status,
            verified_evidence_ids=verified_ids,
            duration_ms=duration_ms
        )

        return result

ai_orchestrator = AIOrchestrator()

