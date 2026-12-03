import asyncio
import json
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from httpx import AsyncClient, ASGITransport

from backend.app.main import app
from backend.app.ai.config import ai_settings
from backend.app.ai.ollama_client import OllamaClient
from backend.app.ai.ai_orchestrator import AIOrchestrator
from backend.app.ai.output_validator import OutputValidator
from backend.app.ai.citation_validator import CitationValidator
from backend.app.ai.context_builder import ContextBuilder
from backend.app.ai.prompt_manager import PromptManager
from backend.app.ai.audit_service import AIAuditService
from backend.app.ai.schemas.common import (
    AIAnalysisRequest,
    AIAnalysisResult,
    Observation,
    RiskSignal,
    RawLLMOutput
)

@pytest.fixture
def mock_evidence():
    return [
        {
            "record_no": "DEV-2026-088",
            "title": "Blister sealing temperature fluctuation",
            "description": "Temperature dropped below 145C during high-speed blister packing.",
            "department": "Packaging",
            "severity": "Major",
            "status": "Under Investigation",
            "reported_date": "2026-04-12"
        },
        {
            "record_no": "DEV-2026-104",
            "title": "Thermocouple TC-04 calibration drift",
            "description": "Thermocouple TC-04 on Blister Line 2 showed intermittent sensor drift.",
            "department": "Packaging",
            "severity": "Major",
            "status": "Closed",
            "reported_date": "2026-05-02"
        }
    ]

# -----------------------------------------------------------------------------
# 1. Test Ollama Online
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_ollama_online():
    """Verifies that the live local Ollama server is reachable and models are verified."""
    client = OllamaClient()
    health = await client.get_health()
    assert health.ollama_available is True
    assert health.status in ("online", "degraded")
    assert health.configured_model == "qwen2.5:1.5b"
    assert health.model_available is True
    assert health.configured_embedding_model == "nomic-embed-text"
    assert health.embedding_model_available is True

# -----------------------------------------------------------------------------
# 2. Test Ollama Offline
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_ollama_offline():
    """Verifies that client cleanly handles an offline/unreachable Ollama host."""
    offline_client = OllamaClient(base_url="http://127.0.0.1:59999")
    health = await offline_client.get_health()
    assert health.ollama_available is False
    assert health.status == "offline"
    assert "offline" in health.details.lower() or "connect" in health.details.lower()

# -----------------------------------------------------------------------------
# 3. Test Configured Model Unavailable
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_configured_model_unavailable():
    """Verifies behavior when the requested model is not in Ollama storage."""
    client = OllamaClient()
    client.model = "non_existent_pharma_model:70b"
    health = await client.get_health()
    assert health.model_available is False
    
    orchestrator = AIOrchestrator(client=client)
    req = AIAnalysisRequest(
        module_name="deviation",
        analysis_type="summary",
        filters={"year": 2026},
        evidence_records=[{"record_no": "DEV-101", "title": "Test"}]
    )
    result = await orchestrator.analyze(req)
    assert result.status == "UNAVAILABLE"
    assert result.validation_status == "REJECTED"
    assert any("offline" in lim.lower() or "not present" in lim.lower() for lim in result.limitations)

# -----------------------------------------------------------------------------
# 4. Successful Structured JSON Generation
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_successful_structured_generation(mock_evidence):
    """Verifies successful prompt assembly, LLM execution, schema validation, and citation matching."""
    client = OllamaClient()
    orchestrator = AIOrchestrator(client=client)

    # Use mock response to test full pipeline deterministically
    mock_llm_json = {
        "summary": "Equipment-related deviations increased due to recurring thermocouple temperature fluctuations.",
        "observations": [
            {
                "finding": "Repeated temperature drops on Blister Line 2.",
                "evidence_ids": ["DEV-2026-088", "DEV-2026-104"],
                "explanation": "Temperature fell below 145C during high-speed runs."
            }
        ],
        "risk_signals": [
            {
                "signal": "Thermocouple TC-04 wear",
                "evidence_ids": ["DEV-2026-104"],
                "confidence": "HIGH"
            }
        ],
        "missing_information": ["Calibration log for TC-04"],
        "recommended_reviews": ["Schedule maintenance on sealing jaws"],
        "limitations": []
    }

    with patch.object(client, "generate_chat_json", new_callable=AsyncMock) as mock_gen:
        mock_gen.return_value = mock_llm_json

        req = AIAnalysisRequest(
            module_name="deviation",
            analysis_type="summary",
            filters={"year": 2026, "department": "Packaging"},
            evidence_records=mock_evidence,
            deterministic_metrics={"total_deviations": 2, "open_deviations": 1}
        )
        res = await orchestrator.analyze(req)
        assert res.status == "COMPLETED"
        assert res.validation_status == "PASSED"
        assert len(res.observations) == 1
        assert "DEV-2026-088" in res.observations[0].evidence_ids
        assert "DEV-2026-104" in res.observations[0].evidence_ids
        assert res.observations[0].citation_status == "VERIFIED"
        assert len(res.verified_evidence_ids) == 2

# -----------------------------------------------------------------------------
# 5. Malformed JSON Handling
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_malformed_json_handling(mock_evidence):
    """Verifies that non-JSON or corrupted output from LLM is safely handled without crash."""
    raw_bad_data = "This is not valid JSON string at all"
    parsed, val_status, issues = OutputValidator.validate_raw_json(raw_bad_data)
    assert val_status == "REJECTED"
    assert "Expected JSON object" in issues[0]
    assert len(parsed.observations) == 0

    # Test via orchestrator when generate_chat_json raises ValueError
    client = OllamaClient()
    orchestrator = AIOrchestrator(client=client)
    with patch.object(client, "generate_chat_json", side_effect=ValueError("Model output did not adhere to valid JSON.")):
        req = AIAnalysisRequest(
            module_name="deviation",
            analysis_type="summary",
            evidence_records=mock_evidence
        )
        res = await orchestrator.analyze(req)
        assert res.status == "FAILED"
        assert res.validation_status == "REJECTED"
        assert any("valid JSON" in lim for lim in res.limitations)

# -----------------------------------------------------------------------------
# 6. Invalid Pydantic Response
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_invalid_pydantic_response():
    """Verifies that wrong field types trigger PARTIALLY_VALIDATED without silent fabrication."""
    malformed_types = {
        "summary": "Valid summary",
        "observations": "SHOULD_BE_A_LIST_NOT_A_STRING",  # Invalid type
        "risk_signals": []
    }
    parsed, val_status, issues = OutputValidator.validate_raw_json(malformed_types)
    assert val_status == "PARTIALLY_VALIDATED"
    assert any("observations" in issue for issue in issues)
    assert parsed.summary == "Valid summary"
    assert parsed.observations == []

# -----------------------------------------------------------------------------
# 7. Hallucinated Record ID Detection & Stripping
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_hallucinated_record_id():
    """Verifies that hallucinated record IDs are rejected and flagged in limitations."""
    observations = [
        Observation(
            finding="Test finding with fake citation",
            evidence_ids=["DEV-2026-088", "DEV-FAKE-9999"],  # DEV-FAKE-9999 was not in evidence
            explanation="Explanation"
        )
    ]
    risk_signals = [
        RiskSignal(
            signal="Test risk",
            evidence_ids=["DEV-HALLUCINATED-001"],
            confidence="HIGH"
        )
    ]
    supplied_ids = ["DEV-2026-088", "DEV-2026-104"]

    verified_obs, verified_risks, all_verified, rejected = CitationValidator.verify(
        observations=observations,
        risk_signals=risk_signals,
        supplied_record_ids=supplied_ids
    )

    assert "DEV-FAKE-9999" in rejected
    assert "DEV-HALLUCINATED-001" in rejected
    assert "DEV-2026-088" in all_verified
    assert verified_obs[0].evidence_ids == ["DEV-2026-088"]
    assert verified_obs[0].citation_status == "PARTIAL"
    assert verified_risks[0].evidence_ids == []
    assert verified_risks[0].citation_status == "UNVERIFIED_REMOVED"

# -----------------------------------------------------------------------------
# 8. Empty Evidence Handling
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_empty_evidence_handling():
    """Verifies that empty evidence returns INSUFFICIENT_EVIDENCE immediately."""
    orchestrator = AIOrchestrator()
    req = AIAnalysisRequest(
        module_name="deviation",
        analysis_type="summary",
        filters={"year": 2019},
        evidence_records=[],
        deterministic_metrics={}
    )
    res = await orchestrator.analyze(req)
    assert res.status == "INSUFFICIENT_EVIDENCE"
    assert res.validation_status == "PASSED"
    assert "insufficient evidence" in res.summary.lower()

# -----------------------------------------------------------------------------
# 9. Concurrent Requests Queueing
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_concurrent_requests_queueing(mock_evidence):
    """Verifies that concurrent requests acquire the lock sequentially without memory collision."""
    client = OllamaClient()
    orchestrator = AIOrchestrator(client=client)

    execution_order = []

    async def delayed_generate(system_prompt, user_prompt):
        execution_order.append("start")
        await asyncio.sleep(0.1)
        execution_order.append("finish")
        return {"summary": "OK", "observations": [], "risk_signals": []}

    with patch.object(client, "generate_chat_json", side_effect=delayed_generate):
        req1 = AIAnalysisRequest(module_name="deviation", evidence_records=mock_evidence)
        req2 = AIAnalysisRequest(module_name="capa", evidence_records=mock_evidence)

        t1 = asyncio.create_task(orchestrator.analyze(req1))
        t2 = asyncio.create_task(orchestrator.analyze(req2))

        r1, r2 = await asyncio.gather(t1, t2)

        assert r1.status == "COMPLETED"
        assert r2.status == "COMPLETED"
        # Verify strict sequential execution: start -> finish -> start -> finish
        assert execution_order == ["start", "finish", "start", "finish"]
        assert orchestrator.active_requests == 0

# -----------------------------------------------------------------------------
# 10. Request Timeout Handling
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_request_timeout_handling(mock_evidence):
    """Verifies that an inference timeout returns FAILED status with clear limitation."""
    client = OllamaClient()
    orchestrator = AIOrchestrator(client=client)

    with patch.object(client, "generate_chat_json", side_effect=TimeoutError("Inference request exceeded timeout of 60s.")):
        req = AIAnalysisRequest(module_name="deviation", evidence_records=mock_evidence)
        res = await orchestrator.analyze(req)
        assert res.status == "FAILED"
        assert res.validation_status == "REJECTED"
        assert any("timeout" in lim.lower() for lim in res.limitations)

# -----------------------------------------------------------------------------
# 11. Audit Logging Verification
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_audit_logging():
    """Verifies that AIAuditService logs immutable audit records with is_agent=True."""
    mock_db = AsyncMock()
    with patch("backend.app.ai.audit_service.log_audit_event", new_callable=AsyncMock) as mock_log:
        await AIAuditService.log_run(
            db=mock_db,
            analysis_id="AI-RUN-TEST01",
            module_name="deviation",
            analysis_type="summary",
            user_id="qa_specialist_1",
            user_role="Quality Lead",
            filters={"year": 2026},
            model_name="qwen2.5:1.5b",
            prompt_version="1.0.0",
            status="COMPLETED",
            validation_status="PASSED",
            verified_evidence_ids=["DEV-2026-088"],
            duration_ms=2500
        )
        mock_log.assert_called_once()
        call_kwargs = mock_log.call_args.kwargs
        assert call_kwargs["action"] == "AI_DEVIATION_ANALYZE"
        assert call_kwargs["entity_id"] == "AI-RUN-TEST01"
        assert call_kwargs["performed_by"] == "qa_specialist_1"
        assert call_kwargs["is_agent"] is True
        assert call_kwargs["agent_run_id"] == "AI-RUN-TEST01"

# -----------------------------------------------------------------------------
# 12. Unauthorized Access & Health API Verification
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_ai_status_api():
    """Verifies GET /api/v1/ai/status endpoint returns valid AIHealthResponse schema."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        response = await ac.get("/api/v1/ai/status")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert "ollama_available" in data
        assert "configured_model" in data
        assert data["configured_model"] == "qwen2.5:1.5b"
        assert data["ollama_available"] is True

# -----------------------------------------------------------------------------
# 13. End-to-End Module API Endpoints
# -----------------------------------------------------------------------------
@pytest.mark.anyio
async def test_module_ai_endpoints_integration():
    """Tests all four core QMS module analytics endpoints with real PostgreSQL database records."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        # 1. Deviations AI
        res_dev = await ac.post("/api/v1/ai/deviations/analyze", json={"year": 2026})
        assert res_dev.status_code == 200
        d_data = res_dev.json()
        assert d_data["module"] == "deviation"
        assert d_data["status"] in ("COMPLETED", "PARTIALLY_VALIDATED", "INSUFFICIENT_EVIDENCE")
        assert "summary" in d_data

        # 2. Investigations AI
        res_inv = await ac.post("/api/v1/ai/investigations/analyze", json={})
        assert res_inv.status_code == 200
        i_data = res_inv.json()
        assert i_data["module"] == "investigation"
        assert i_data["status"] in ("COMPLETED", "PARTIALLY_VALIDATED", "INSUFFICIENT_EVIDENCE")

        # 3. CAPAs AI
        res_capa = await ac.post("/api/v1/ai/capas/analyze", json={})
        assert res_capa.status_code == 200
        c_data = res_capa.json()
        assert c_data["module"] == "capa"
        assert c_data["status"] in ("COMPLETED", "PARTIALLY_VALIDATED", "INSUFFICIENT_EVIDENCE")

        # 4. Change Controls AI
        res_cc = await ac.post("/api/v1/ai/change-controls/analyze", json={})
        assert res_cc.status_code == 200
        cc_data = res_cc.json()
        assert cc_data["module"] == "change_control"
        assert cc_data["status"] in ("COMPLETED", "PARTIALLY_VALIDATED", "INSUFFICIENT_EVIDENCE")

        # 5. History API
        res_hist = await ac.get("/api/v1/ai/analyses")
        assert res_hist.status_code == 200
        assert isinstance(res_hist.json(), list)
