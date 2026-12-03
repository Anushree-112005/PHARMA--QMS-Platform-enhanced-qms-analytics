import pytest
import uuid
import asyncio
from datetime import date, timedelta
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import NullPool
from sqlalchemy import text

from backend.app.main import app
from backend.app.core.database import Base, get_db, install_audit_protection
from backend.app.core.config import settings
from backend.app.services.statistical_analysis_service import (
    calculate_rsd,
    calculate_confidence_interval,
    welchs_two_sample_t_test,
    detect_tukey_and_rsd_outliers,
    detect_timepoint_shift
)
from backend.app.services.ai_investigation_service import AIInvestigationEngine
from backend.app.services.pdf_ingestion_service import extract_deviation_fields

@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(settings, "SEED_DEMO_DATA", False)
    schema = f"test_anl_{uuid.uuid4().hex[:8]}"
    engine = create_async_engine(
        settings.DATABASE_URL,
        poolclass=NullPool,
        connect_args={"server_settings": {"search_path": f"{schema},public"}},
    )

    async def init():
        async with engine.begin() as conn:
            await conn.execute(text(f"CREATE SCHEMA {schema}"))
            await conn.execute(text(f"SET search_path TO {schema}"))
            await conn.run_sync(Base.metadata.create_all)
            await install_audit_protection(conn)

    asyncio.run(init())
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def db():
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = db
    c = TestClient(app)
    yield c
    app.dependency_overrides.clear()

    async def cleanup():
        async with engine.begin() as conn:
            await conn.execute(text(f"DROP SCHEMA IF EXISTS {schema} CASCADE"))
        await engine.dispose()

    asyncio.run(cleanup())

def auth(client: TestClient, username: str = "admin", password: str = "adminpassword") -> dict:
    resp = client.post("/api/v1/auth/token", data={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

# -----------------------------------------------------------------------------
# Scenario 1: Deviation PDF Ingestion & Field Extraction
# -----------------------------------------------------------------------------
def test_scenario_1_deviation_pdf_ingestion():
    synthetic_text = (
        "PHARMACEUTICAL QUALITY MANAGEMENT REPORT\n"
        "Deviation ID: DEV-2026-8812\n"
        "Severity: Critical\n"
        "Department: Production / Manufacturing\n"
        "Product Name: Paracetamol 500mg Tablets\n"
        "Batch No: BTH-2026-904\n"
        "Reported Date: 2026-03-12\n"
        "Description: Differential pressure excursion observed on compression suite inlet HEPA filter.\n"
        "Probable Cause: Fan belt slippage resulting in 15% reduction in room differential pressure."
    )

    ext = extract_deviation_fields(synthetic_text, "DEV-2026-8812_Deviation_Report.pdf")
    assert ext["external_id"] == "DEV-2026-8812"
    assert ext["severity"] == "Critical"
    assert ext["batch_no"] == "BTH-2026-904"
    assert "Production" in ext["department"]

# -----------------------------------------------------------------------------
# Scenario 2: TrackWise Read-Only Integration & Duplicate Prevention
# -----------------------------------------------------------------------------
def test_scenario_2_trackwise_read_only_integration(client):
    headers = auth(client, "admin", "adminpassword")
    
    # 1. Connection test
    conn_resp = client.post("/api/v1/trackwise/test-connection", headers=headers)
    assert conn_resp.status_code == 200
    assert "TrackWise" in conn_resp.json().get("message", "")

    # 2. Sync execution
    sync_resp = client.post("/api/v1/trackwise/sync", headers=headers)
    assert sync_resp.status_code == 200
    data = sync_resp.json()
    assert data["status"] == "SYNC_SUCCESS"
    assert data["write_back_executed"] is False
    assert data["records_pulled"] > 0

    # 3. Repeated sync should update existing copies rather than create duplicates
    second_sync = client.post("/api/v1/trackwise/sync", headers=headers)
    assert second_sync.status_code == 200
    second_data = second_sync.json()
    assert second_data["newly_imported"] == 0
    assert second_data["analytical_copies_updated"] >= 0

# -----------------------------------------------------------------------------
# Scenario 3: Stage-Wise Deviation Chronology and SLA Analytics
# -----------------------------------------------------------------------------
def test_scenario_3_stage_wise_deviation_aging(client):
    headers = auth(client, "admin", "adminpassword")
    resp = client.get("/api/v1/analytics/deviation-stages?sla_days=3", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["configured_sla_days"] == 3
    assert data["total_average_elapsed_days"] > 0
    assert len(data["stages"]) >= 5
    assert len(data["department_bottlenecks"]) >= 3

# -----------------------------------------------------------------------------
# Scenario 5: RSD Outlier Comparative Assessment Example
# -----------------------------------------------------------------------------
def test_scenario_5_rsd_comparative_outlier_detection():
    # Demonstration values from client requirements:
    # Batch 1: 0.5% RSD
    # Batch 2: 2.0% RSD
    # Batch 3: 0.1% RSD
    batch_records = [
        {"batch_id": "BTH-001", "observed_value": 4.20, "rsd_pct": 0.5, "unit": "mm"},
        {"batch_id": "BTH-002", "observed_value": 4.22, "rsd_pct": 2.0, "unit": "mm"},
        {"batch_id": "BTH-003", "observed_value": 4.19, "rsd_pct": 0.1, "unit": "mm"}
    ]
    res = detect_tukey_and_rsd_outliers(batch_records, "Tablet Thickness")
    assert res["status"] == "VALID"
    # Batch 2 must be highlighted due to substantially higher variability relative to cohort
    outliers = res["outliers"]
    assert any(o["batch_id"] == "BTH-002" for o in outliers), f"Expected BTH-002 in outliers, got: {outliers}"
    bth2_outlier = next(o for o in outliers if o["batch_id"] == "BTH-002")
    assert "elevated relative to comparison cohort" in bth2_outlier["rationale"]
    assert bth2_outlier["is_specification_failure"] is False

# -----------------------------------------------------------------------------
# Scenario 6: OOL vs OOS vs OOT Classification Distinction
# -----------------------------------------------------------------------------
def test_scenario_6_ool_vs_oos_vs_oot_classification(client):
    headers = auth(client, "admin", "adminpassword")
    resp = client.get("/api/v1/analytical-review/records", headers=headers)
    assert resp.status_code == 200
    records = resp.json()
    
    types = {r["type"] for r in records}
    assert "OOL" in types
    assert "OOS" in types
    assert "OOT" in types
    
    ool_rec = next(r for r in records if r["type"] == "OOL")
    oos_rec = next(r for r in records if r["type"] == "OOS")
    oot_rec = next(r for r in records if r["type"] == "OOT")
    
    # Verify flags do not mix
    assert ool_rec["is_ool"] is True and ool_rec["is_oos"] is False
    assert oos_rec["is_oos"] is True and oos_rec["is_ool"] is False
    assert oot_rec["is_oot"] is True and oot_rec["is_oos"] is False

# -----------------------------------------------------------------------------
# Scenario 7: Standalone AI 6M and Dynamic 5-Why RCA Engine
# -----------------------------------------------------------------------------
def test_scenario_7_ai_investigation_and_dynamic_5whys(client):
    inv_headers = auth(client, "investigator", "invpassword")
    
    # 1. Create session
    create_resp = client.post(
        "/api/v1/ai-investigation/sessions",
        data={
            "title": "Investigation into High Hardness on Batch BTH-2026-904",
            "source_type": "OOL",
            "source_record_id": "OOL-2026-0009",
            "observed_issue": "High tablet hardness (13.5 kP vs limit 12.0 kP) resulting in dissolution retardation.",
            "product_name": "Paracetamol 500mg Tablets",
            "batch_no": "BTH-2026-904",
            "parameter_name": "Hardness"
        },
        headers=inv_headers
    )
    assert create_resp.status_code == 200, create_resp.text
    sess_data = create_resp.json()
    sess_id = sess_data["session_id"]
    assert sess_data["lifecycle_status"] == "Draft"
    assert len(sess_data["six_m_suggestions"]) == 6

    # 2. Dynamic Why Turn 1
    why1_resp = client.post(
        f"/api/v1/ai-investigation/sessions/{sess_id}/why-turn",
        json={
            "turn_number": 1,
            "response": "High tablet hardness occurred due to elevated compression force on rotary press station 4.",
            "evidence": "Machine PLC log recorded 26.8 kN average main force."
        },
        headers=inv_headers
    )
    assert why1_resp.status_code == 200
    w2 = why1_resp.json()["next_why_question"]
    assert w2["turn_number"] == 2
    # Verify dynamic generation (adaptive question referencing previous response)
    assert "adjusted to or left at this value" in w2["ai_question"] or "Why" in w2["ai_question"]

    # 3. Dynamic Why Turn 2
    why2_resp = client.post(
        f"/api/v1/ai-investigation/sessions/{sess_id}/why-turn",
        json={
            "turn_number": 2,
            "response": "The operator manually trimmed the punch penetration depth without dual verification.",
            "evidence": "Shift log audit trail confirms manual override."
        },
        headers=inv_headers
    )
    assert why2_resp.status_code == 200

    # 4. Submit for QA Review
    submit_resp = client.post(
        f"/api/v1/ai-investigation/sessions/{sess_id}/submit-qa",
        json={
            "confirmed_root_cause": "Manual punch penetration override due to lack of electronic recipe locking in SOP.",
            "conclusion_summary": "Implement HMI password lock on compression recipe parameters."
        },
        headers=inv_headers
    )
    assert submit_resp.status_code == 200
    assert submit_resp.json()["lifecycle_status"] == "Submitted for QA Review"

    # 5. Separation of Duties: Investigator CANNOT approve their own session
    self_review_resp = client.post(
        f"/api/v1/ai-investigation/sessions/{sess_id}/qa-review",
        json={"decision": "QA Validated", "comments": "Self validation attempt."},
        headers=inv_headers
    )
    assert self_review_resp.status_code == 403
    assert "Self-validation prohibited" in self_review_resp.json()["detail"] or "not authorized" in self_review_resp.json()["detail"]

    # 6. QA Manager / QA Analysis Reviewer signs off
    qa_headers = auth(client, "qa_manager", "mgrpassword")
    qa_review_resp = client.post(
        f"/api/v1/ai-investigation/sessions/{sess_id}/qa-review",
        json={"decision": "QA Validated", "comments": "Root cause confirmed by PLC logs. Proceed with electronic recipe lock CAPA."},
        headers=qa_headers
    )
    assert qa_review_resp.status_code == 200
    assert qa_review_resp.json()["qa_review_status"] == "QA Validated"

# -----------------------------------------------------------------------------
# Scenario 8: Executive Dashboard & Synchronized Global Filters
# -----------------------------------------------------------------------------
def test_scenario_8_executive_dashboard_filters(client):
    headers = auth(client, "admin", "adminpassword")
    resp = client.get("/api/v1/analytics/executive-summary?year=2026&quarter=Q1&department=ALL", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "pillars" in data
    pillars = data["pillars"]
    assert "deviations" in pillars
    assert "investigations_rca" in pillars
    assert "capa" in pillars
    assert "change_control" in pillars
    assert data["filters_applied"]["year"] == 2026
    assert data["filters_applied"]["quarter"] == "Q1"

# -----------------------------------------------------------------------------
# Scenario 4: Multi-Batch Variation Analysis (15–20 Batches)
# -----------------------------------------------------------------------------
def test_scenario_4_multi_batch_variation():
    # Simulate observations for 18 production batches
    batches_data = [
        {"batch_id": f"BTH-2026-{100+i}", "observed_value": 4.18 + (i * 0.01), "rsd_pct": 0.45 if i != 8 else 1.95, "unit": "mm"}
        for i in range(18)
    ]
    vals = [b["observed_value"] for b in batches_data]
    
    # 1. RSD calculation
    rsd_calc = calculate_rsd(vals)
    assert rsd_calc["status"] == "VALID"
    assert rsd_calc["count"] == 18
    assert rsd_calc["mean"] > 4.10
    
    # 2. 95% Confidence Interval
    ci_calc = calculate_confidence_interval(vals, 95.0)
    assert ci_calc["status"] == "VALID"
    assert ci_calc["ci_lower"] < rsd_calc["mean"] < ci_calc["ci_upper"]
    
    # 3. Welch's Two-Sample T-Test
    mid = len(vals) // 2
    t_test = welchs_two_sample_t_test(vals[:mid], vals[mid:], "Early Batches", "Late Batches")
    assert t_test["status"] == "VALID"
    assert t_test["n_a"] == 9 and t_test["n_b"] == 9
    
    # 4. Outlier detection
    outliers = detect_tukey_and_rsd_outliers(batches_data, "Tablet Thickness")
    assert outliers["status"] == "VALID"
    assert outliers["batch_count"] == 18
    # Batch with elevated RSD (BTH-2026-108) should be surfaced
    outlier_batch_ids = [o["batch_id"] for o in outliers["outliers"]]
    assert "BTH-2026-108" in outlier_batch_ids

# -----------------------------------------------------------------------------
# Scenario 10: Platform Roles and RBAC Authority Enforcement
# -----------------------------------------------------------------------------
def test_scenario_10_roles_and_security(client):
    auditor_headers = auth(client, "auditor", "auditorpassword")
    
    # Read-Only Auditor must be forbidden from initiating AI investigation or uploads
    forbidden_resp = client.post(
        "/api/v1/ai-investigation/sessions",
        data={"title": "Auditor Test", "observed_issue": "Test"},
        headers=auditor_headers
    )
    assert forbidden_resp.status_code == 403
    detail = forbidden_resp.json()["detail"].lower()
    assert "read-only" in detail or "auditor" in detail or "cannot" in detail

    # Auditor CAN read executive metrics
    read_resp = client.get("/api/v1/analytics/executive-summary", headers=auditor_headers)
    assert read_resp.status_code == 200


# -----------------------------------------------------------------------------
# AUDIT VERIFICATION TESTS: Mathematical Reconciliation, Filters, Auth & SLA
# -----------------------------------------------------------------------------

def test_audit_reconciliation_mathematical_consistency(client):
    """
    Validates that:
    1. total_quality_records strictly equals open + closed across all 4 pillars.
    2. Overdue records strictly belong to active open records.
    3. Drilldown records match the total records exactly.
    """
    headers = auth(client, "admin", "adminpassword")
    resp = client.get("/api/v1/analytics/executive-summary", headers=headers)
    assert resp.status_code == 200
    data = resp.json()

    overall = data["overall_summary"]
    reconciliation = data["reconciliation"]

    # 1. Strict mathematical reconciliation
    assert overall["total_quality_records"] == overall["total_open_records"] + overall["total_closed_records"]
    assert reconciliation["is_balanced"] is True
    assert reconciliation["status"] == "BALANCED"

    # 2. Overdue records must never exceed open records
    assert overall["total_overdue_records"] <= overall["total_open_records"]

    # 3. Drilldown records count matches total records
    assert len(data["drilldown_records"]) == overall["total_quality_records"]

    # 4. Each drilldown record has required audit fields
    for rec in data["drilldown_records"]:
        assert "id" in rec
        assert "record_no" in rec
        assert "module" in rec
        assert rec["module"] in ["Deviation", "Investigation", "CAPA", "Change Control"]
        assert "status" in rec
        assert "is_open" in rec
        assert "is_overdue" in rec
        assert "source" in rec
        if rec["is_overdue"]:
            assert rec["is_open"] is True, f"Closed record {rec['record_no']} cannot be flagged as overdue"


def test_audit_global_filter_matrix(client):
    """
    Validates that all 4 core analytical module endpoints correctly process
    multi-dimensional global filters (year, quarter, month, department).
    """
    headers = auth(client, "admin", "adminpassword")

    # 1. Deviations Analytics with Year + Quarter + Department
    dev_resp = client.get("/api/v1/qms/deviations/analytics?year=2026&quarter=Q1&department=Production", headers=headers)
    assert dev_resp.status_code == 200
    dev_data = dev_resp.json()
    assert "total_deviations" in dev_data
    assert "month_wise_deviations" in dev_data

    # 2. CAPA Analytics with Year + Quarter + Department
    capa_resp = client.get("/api/v1/qms/capas/analytics?year=2026&quarter=Q1&department=Production", headers=headers)
    assert capa_resp.status_code == 200
    capa_data = capa_resp.json()
    assert "total_capas" in capa_data
    assert "month_wise_trend" in capa_data

    # 3. Change Control Analytics with Year + Quarter + Department
    cc_resp = client.get("/api/v1/qms/change-controls/analytics?year=2026&quarter=Q1&department=Production", headers=headers)
    assert cc_resp.status_code == 200
    cc_data = cc_resp.json()
    assert "total_changes" in cc_data
    assert "monthly_trend" in cc_data

    # 4. Investigations List with Year + Quarter + Department
    inv_resp = client.get("/api/v1/qms/investigations?year=2026&quarter=Q1&department=Production", headers=headers)
    assert inv_resp.status_code == 200
    inv_data = inv_resp.json()
    assert "total" in inv_data
    assert "items" in inv_data


def test_audit_authentication_rejection(client):
    """
    Validates that unauthenticated and invalid token requests are strictly rejected.
    """
    # 1. Missing Authorization header
    unauth_resp = client.get("/api/v1/analytics/executive-summary")
    assert unauth_resp.status_code == 401

    # 2. Invalid Bearer token
    bad_token_resp = client.get(
        "/api/v1/analytics/executive-summary",
        headers={"Authorization": "Bearer invalid_tampered_token_xyz"}
    )
    assert bad_token_resp.status_code == 401


def test_audit_missing_dates_handling(client):
    """
    Validates that filtering by year or quarter never crashes on null dates
    and handles unscheduled/legacy records safely.
    """
    headers = auth(client, "admin", "adminpassword")

    # Test with past year filter
    resp_2025 = client.get("/api/v1/analytics/executive-summary?year=2025", headers=headers)
    assert resp_2025.status_code == 200
    data_2025 = resp_2025.json()
    assert data_2025["reconciliation"]["is_balanced"] is True

    # Test with month filter
    resp_month = client.get("/api/v1/analytics/executive-summary?year=2026&month=3", headers=headers)
    assert resp_month.status_code == 200
    data_month = resp_month.json()
    assert data_month["reconciliation"]["is_balanced"] is True
