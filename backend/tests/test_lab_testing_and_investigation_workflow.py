import json
import uuid
import asyncio
from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import NullPool
from sqlalchemy import text, select
from backend.app.main import app
from backend.app.core.database import Base, get_db, install_audit_protection
from backend.app.core.config import settings
from backend.app.models.quality import Product, Batch, Specification, Site, Line, Equipment
from backend.app.models.knowledge import KnowledgeDocument, DocumentChunk
from backend.app.seed.acceptance_scenario import ensure_acceptance_scenario_master_data

@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(settings, "SEED_DEMO_DATA", False)
    schema = f"test_{uuid.uuid4().hex[:8]}"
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
    
    # Run acceptance seed on this test schema
    async def seed():
        async with factory() as s:
            await ensure_acceptance_scenario_master_data(s)
    asyncio.run(seed())

    yield c
    app.dependency_overrides.clear()

    async def cleanup():
        async with engine.begin() as conn:
            await conn.execute(text(f"DROP SCHEMA IF EXISTS {schema} CASCADE"))
        await engine.dispose()

    asyncio.run(cleanup())


def auth(c, username="admin", password="adminpassword"):
    r = c.post("/api/v1/auth/token", data={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["access_token"]}


# -----------------------------------------------------------------------------
# Test 1: Master Data Availability for Acceptance Scenario
# -----------------------------------------------------------------------------
def test_master_data_acceptance_scenario(client):
    headers = auth(client)

    # 1. Master Products
    r = client.get("/api/v1/qms/master/products", headers=headers)
    assert r.status_code == 200
    products = r.json()
    pcm = next((p for p in products if p["name"] == "Paracetamol Tablet"), None)
    assert pcm is not None, "Paracetamol Tablet must exist in master products"

    # 2. Master Batches
    r = client.get(f"/api/v1/qms/master/batches?product_id={pcm['id']}", headers=headers)
    assert r.status_code == 200
    batches = r.json()
    batch = next((b for b in batches if b["batch_no"] == "PCM-2026-101"), None)
    assert batch is not None, "Batch PCM-2026-101 must exist for Paracetamol Tablet"

    # 3. Master Specifications
    r = client.get(f"/api/v1/qms/master/specifications?product_id={pcm['id']}", headers=headers)
    assert r.status_code == 200
    specs = r.json()
    assay_spec = next((s for s in specs if s["parameter_name"] == "Assay"), None)
    assert assay_spec is not None
    assert assay_spec["lsl"] == 95.0
    assert assay_spec["usl"] == 105.0
    assert assay_spec["unit"] == "%"

    # 4. Master Equipments
    r = client.get("/api/v1/qms/master/equipments", headers=headers)
    assert r.status_code == 200
    equipments = r.json()
    hplc = next((e for e in equipments if "HPLC-04" in e["name"]), None)
    assert hplc is not None
    assert hplc["status"] == "CALIBRATED"


# -----------------------------------------------------------------------------
# Test 2: Full End-to-End Acceptance Scenario:
# Paracetamol Tablet, PCM-2026-101, 92% -> Auto OOS -> Quality Event ->
# Phase I Investigation -> Physical Checks -> 6M RCA -> CAPA -> Full Traceability
# -----------------------------------------------------------------------------
def test_e2e_lab_testing_and_oos_investigation_workflow(client):
    headers = auth(client)

    # Step A: Retrieve Master IDs
    prod_res = client.get("/api/v1/qms/master/products", headers=headers).json()
    pcm = next(p for p in prod_res if p["name"] == "Paracetamol Tablet")
    batch_res = client.get(f"/api/v1/qms/master/batches?product_id={pcm['id']}", headers=headers).json()
    pcm_batch = next(b for b in batch_res if b["batch_no"] == "PCM-2026-101")
    spec_res = client.get(f"/api/v1/qms/master/specifications?product_id={pcm['id']}", headers=headers).json()
    assay_spec = next(s for s in spec_res if s["parameter_name"] == "Assay")

    # Step B: Record Lab Test Result: 92% (Acceptance Scenario: LSL=95.0, USL=105.0)
    test_payload = {
        "product_id": pcm["id"],
        "batch_id": pcm_batch["id"],
        "cqa_name": "Assay",
        "reading": 92.0,
        "sample_id": "SMP-PCM-01",
        "sample_type": "Finished Product",
        "specification_id": assay_spec["id"],
        "unit": "%",
        "lsl": 95.0,
        "usl": 105.0,
        "target_value": 100.0,
        "test_method": "HPLC Assay Method (IP/USP 2024)",
        "sop_number": "SOP-QC-701",
        "sop_version": "2.0",
        "analyst": "qc_analyst",
        "equipment_name": "HPLC-04 (Waters Alliance e2695)",
        "equipment_calibration_status": "CALIBRATED",
        "raw_data_summary": "Peak area: 452100 uV*s; RT: 4.12 min; Theoretical plates: 4200",
        "justification_reason": "Release testing for Paracetamol Tablets under Schedule M"
    }

    create_test_res = client.post("/api/v1/qms/lab-tests", json=test_payload, headers=headers)
    assert create_test_res.status_code == 200, create_test_res.text
    lab_test = create_test_res.json()
    test_id = lab_test["id"]

    # Verify Automatic OOS Flagging
    assert lab_test["status"] == "OOS", f"Expected OOS status for 92%, got {lab_test['status']}"
    assert "Below lower specification limit" in lab_test["violation_rule"]
    assert lab_test["reading"] == 92.0
    assert lab_test["unit"] == "%"

    # Step C: Also test a PASS result for comparison (e.g. 99.5%)
    pass_payload = dict(test_payload)
    pass_payload["reading"] = 99.5
    pass_payload["sample_id"] = "SMP-PCM-02"
    pass_res = client.post("/api/v1/qms/lab-tests", json=pass_payload, headers=headers)
    assert pass_res.status_code == 200
    assert pass_res.json()["status"] == "PASS"

    # Step D: Create Quality Event directly from the failed lab test (92%)
    oos_event_payload = {
        "title": "Out of Specification (OOS) - Assay 92% in Paracetamol Tablet (Batch PCM-2026-101)",
        "severity": "Major",
        "department": "Quality Control",
        "immediate_containment": "Batch quarantined; ERP electronic hold applied. Phase I lab investigation initiated.",
        "triage_assessment": "Assay result 92.0% is below lower specification limit (95.0%). Phase I lab checklist initiated.",
        "justification_reason": "21 CFR Part 11 electronic submission of confirmed laboratory OOS"
    }

    event_res = client.post(f"/api/v1/qms/lab-tests/{test_id}/create-oos-event", json=oos_event_payload, headers=headers)
    assert event_res.status_code == 200, event_res.text
    oos_result = event_res.json()
    q_event = oos_result["event"]
    q_inv = oos_result["investigation"]

    assert q_event["event_type"] == "OOS"
    assert q_event["product_name"] == "Paracetamol Tablet"
    assert q_event["batch_no"] == "PCM-2026-101"
    assert q_event["linked_measurement_id"] == test_id
    assert q_event["initial_result"] == "92.0 %"
    assert q_event["specification_limits"] == "95.0 - 105.0 %"

    assert "Phase I" in q_inv["investigation_type"]
    assert q_inv["measurement_id"] == test_id
    assert q_inv["batch_no"] == "PCM-2026-101"
    assert q_inv["product_name"] == "Paracetamol Tablet"
    assert q_inv["sop_number"] == "SOP-QC-701"
    assert q_inv["equipment_name"] == "HPLC-04 (Waters Alliance e2695)"

    # Step E: Prevent duplicate event creation for the same lab test
    dup_res = client.post(f"/api/v1/qms/lab-tests/{test_id}/create-oos-event", json=oos_event_payload, headers=headers)
    assert dup_res.status_code == 409
    assert "already linked" in dup_res.json()["detail"]

    # Step F: Access Investigation Dossier & Verify Traceability
    inv_id = q_inv["id"]
    dossier_res = client.get(f"/api/v1/qms/investigations/{inv_id}", headers=headers)
    assert dossier_res.status_code == 200
    dossier = dossier_res.json()

    # Original lab test data must be preserved and fully accessible
    assert dossier["linked_lab_test"] is not None
    assert dossier["linked_lab_test"]["reading"] == 92.0
    assert dossier["linked_lab_test"]["unit"] == "%"
    assert dossier["linked_lab_test"]["lsl"] == 95.0
    assert dossier["linked_lab_test"]["usl"] == 105.0
    assert dossier["linked_lab_test"]["equipment_calibration_status"] == "CALIBRATED"

    # Linked approved SOP from Knowledge Center must be accessible
    assert dossier["linked_sop_document"] is not None
    assert "SOP-QC-701" in dossier["linked_sop_document"]["file_name"]

    # Step G: Investigator records structured findings across sections
    sections_update_payload = {
        "physical_inspection_status": "COMPLETED",
        "physical_inspection_justification": "Visual and dimensional examination of 100 sample tablet cores from batch PCM-2026-101.",
        "physical_inspection_findings": "Tablet cores exhibit uniform off-white color, no mottling, no edge chipping, friability 0.12%, average weight 502 mg.",
        "lab_error_identified": False,
        "lab_investigation_findings": {
            "dilution_checked": True,
            "standard_purity_checked": True,
            "system_suitability_passed": True,
            "instrument_noise_checked": True,
            "notes": "Analyst calculations verified; working standard purity 99.8%; HPLC system suitability %RSD=0.65%. No lab error found."
        },
        "mfg_batch_record_checks": {
            "dispensing_checked": True,
            "granulation_lod_checked": True,
            "compression_logs_checked": True,
            "observations": "Granulation LOD 1.8% within limit. Sieve analysis showed minor API segregation during final bin transfer."
        },
        "conclusion_and_reviewer_comments": {
            "conclusion": "Phase I lab error ruled out. Phase II manufacturing investigation confirmed localized blend potency variation as root cause.",
            "reviewer_comments": "Proceed with 6M Fishbone root cause analysis and corrective/preventive actions."
        },
        "new_timeline_entry": "11:00 AM: QC Analyst notified QC Manager; Phase I laboratory investigation initiated.",
        "new_interview": {
            "person": "A. Verma",
            "role": "Lead QC Analyst",
            "statement": "Confirmed standard solution was prepared freshly; no volumetric flask contamination observed."
        },
        "status": "Phase I Complete",
        "reason": "Updated investigation dossier with Phase I & II findings"
    }

    update_res = client.put(f"/api/v1/qms/investigations/{inv_id}/sections", json=sections_update_payload, headers=headers)
    assert update_res.status_code == 200, update_res.text
    updated_inv = update_res.json()

    assert updated_inv["physical_inspection_status"] == "COMPLETED"
    assert updated_inv["lab_error_identified"] is False
    assert updated_inv["physical_inspection_recorded_by"] == "admin"
    assert updated_inv["status"] == "Phase I Complete"

    # Step H: Connect downstream Quality Workflow: Link Root Cause Analysis (RCA)
    rca_payload = {
        "title": "Root Cause Analysis: Paracetamol Tablet Batch PCM-2026-101 Assay OOS (92%)",
        "methodology": "Fishbone (6M)",
        "primary_category": "Method / Procedure",
        "root_cause_statement": "Localized blend segregation during IBC bin gravity discharge due to absence of flow-aid baffles.",
        "contributing_factors": ["Material flow velocity gradient", "Extended bin discharge duration"]
    }
    rca_res = client.post(f"/api/v1/qms/investigations/{inv_id}/link-rca", json=rca_payload, headers=headers)
    assert rca_res.status_code == 200, rca_res.text
    rca_record = rca_res.json()
    assert rca_record["root_cause_statement"] == rca_payload["root_cause_statement"]
    assert rca_record["investigation_id"] == inv_id

    # Step I: Connect downstream CAPA
    capa_payload = {
        "title": "CAPA: Install Discharge Baffles & Re-validate Blending Discharge for Paracetamol Line",
        "category": "Corrective & Preventive",
        "action_plan": "Retrofit IBC discharge hoppers with internal anti-segregation baffles and retrain formulation operators.",
        "effectiveness_check": "Assay verification across 3 consecutive commercial batches (PCM-2026-102 to 104) with zero OOS recurrence."
    }
    capa_res = client.post(f"/api/v1/qms/investigations/{inv_id}/link-capa", json=capa_payload, headers=headers)
    assert capa_res.status_code == 200, capa_res.text
    capa_record = capa_res.json()
    assert capa_record["action_plan"] == capa_payload["action_plan"]

    # Step J: Final Verification of Complete Linkage & Traceability
    final_dossier = client.get(f"/api/v1/qms/investigations/{inv_id}", headers=headers).json()
    assert final_dossier["linked_lab_test"]["reading"] == 92.0
    assert final_dossier["linked_rca"]["root_cause_statement"] == rca_payload["root_cause_statement"]
    assert final_dossier["linked_capa"]["action_plan"] == capa_payload["action_plan"]
    assert final_dossier["linked_sop_document"] is not None

    # Step K: Verify Quality Event record now reflects linked lab test and CAPA
    event_detail = client.get(f"/api/v1/qms/events/{q_event['id']}", headers=headers).json()
    assert event_detail["linked_lab_test"] is not None
    assert event_detail["linked_lab_test"]["reading"] == 92.0
    assert event_detail["linked_capa"] is not None
    assert event_detail["event"]["status"] == "CAPA In Progress"


# -----------------------------------------------------------------------------
# Test 3: Security & Validation Edge Cases
# -----------------------------------------------------------------------------
def test_validation_and_unauthorized_access(client):
    # 1. Unauthorized access (no bearer token)
    unauth_res = client.get("/api/v1/qms/lab-tests")
    assert unauth_res.status_code in (401, 403)

    headers = auth(client)

    # 2. Invalid lab test reading (non-numeric / missing required product)
    bad_payload = {
        "product_id": "",
        "reading": "invalid_number",
        "cqa_name": "Assay"
    }
    bad_res = client.post("/api/v1/qms/lab-tests", json=bad_payload, headers=headers)
    assert bad_res.status_code in (400, 422)

    # 3. Investigation sections update with non-existent investigation ID
    missing_inv_res = client.put(
        "/api/v1/qms/investigations/NON_EXISTENT_ID/sections",
        json={"physical_inspection_status": "COMPLETED"},
        headers=headers
    )
    assert missing_inv_res.status_code == 404
