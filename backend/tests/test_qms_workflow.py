import json
import uuid

"""Acceptance tests against isolated PostgreSQL records, with real API authentication."""

import asyncio
from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import NullPool
from sqlalchemy import text
from backend.app.main import app
from backend.app.core.database import Base, get_db, install_audit_protection
from backend.app.core.config import settings
from backend.app.services.variant_comparator import VariantComparator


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


def create(c, module, values, headers):
    r = c.post(
        "/api/v1/qms/workspace/" + module, json={"values": values}, headers=headers
    )
    assert r.status_code == 200, r.text
    return r.json()


def event_values():
    return dict(
        title="Paracetamol assay outside specification",
        event_type="OOS",
        reported_date=str(date.today()),
        department="QC",
        product_name="Paracetamol Tablets",
        batch_no="PCM-2026-101",
        description="Assay result 92% against 95–105%.",
        immediate_containment="Batch retained under quality hold.",
        severity="Major",
        triage_assessment="Potential potency impact; QA review required.",
        owner="qc_analyst",
        due_date=str(date.today() + timedelta(days=30)),
    )


def action(c, module, r, status, headers, password=None):
    return c.post(
        f'/api/v1/qms/workspace/{module}/{r["id"]}/transition',
        json={
            "status": status,
            "reason": "Reviewed quality evidence and next steps",
            "password": password,
            "version": r["version"],
        },
        headers=headers,
    )


def approve(c, module, r, submitter):
    res = action(c, module, r, "submit", submitter)
    assert res.status_code == 200, res.text
    reviews = c.get("/api/v1/qms/workspace/reviews", headers=submitter).json()
    review = next(
        x for x in reviews if x["record_id"] == r["id"] and x["status"] == "PENDING"
    )
    res = c.post(
        "/api/v1/qms/workspace/reviews/" + review["id"] + "/decision",
        json={
            "decision": "APPROVED",
            "reason": "Evidence reviewed against the defined acceptance criteria.",
            "password": "qualitypassword",
        },
        headers=auth(c, "quality_user", "qualitypassword"),
    )
    assert res.status_code == 200, res.text
    return c.get(f'/api/v1/qms/workspace/{module}/{r["id"]}', headers=submitter).json()[
        "record"
    ]


def test_authentication_never_grants_fallback_access(client):
    for token in [None, "null", "undefined", "malformed"]:
        headers = {"Authorization": "Bearer " + token} if token else {}
        assert (
            client.get("/api/v1/qms/workspace/events", headers=headers).status_code
            == 401
        )
        assert client.get("/api/v1/qms/events", headers=headers).status_code == 401
        assert (
            client.get("/api/v1/knowledge/documents", headers=headers).status_code
            == 401
        )
    assert (
        client.post(
            "/api/v1/auth/token", data={"username": "unknown", "password": "demo"}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/token", data={"username": "admin", "password": ""}
        ).status_code
        != 200
    )


def test_validation_and_readonly_role(client):
    h = auth(client)
    assert (
        client.post(
            "/api/v1/qms/workspace/events", json={"values": {}}, headers=h
        ).status_code
        == 422
    )
    values = event_values()
    values["severity"] = "Made up"
    assert (
        client.post(
            "/api/v1/qms/workspace/events", json={"values": values}, headers=h
        ).status_code
        == 422
    )
    values = event_values()
    values["reported_date"] = "9999-01-01"
    assert (
        client.post(
            "/api/v1/qms/workspace/events", json={"values": values}, headers=h
        ).status_code
        == 422
    )
    auditor = auth(client, "compliance_auditor", "auditorpassword")
    assert (
        client.post(
            "/api/v1/qms/workspace/events",
            json={"values": event_values()},
            headers=auditor,
        ).status_code
        == 403
    )
    assert (
        client.get("/api/v1/qms/workspace/events", headers=auditor).status_code == 200
    )
    assert (
        client.post("/api/v1/qms/events", json=event_values(), headers=h).status_code
        in (200, 201)
    )


def test_event_review_signature_and_closure(client):
    h = auth(client)
    values = event_values()
    values["event_type"] = "Complaint"
    r = create(client, "events", values, h)
    assert action(client, "events", r, "Closed", h, "adminpassword").status_code == 409
    assert action(client, "events", r, "submit", h).status_code == 200
    review = client.get("/api/v1/qms/workspace/reviews", headers=h).json()[0]
    path = "/api/v1/qms/workspace/reviews/" + review["id"] + "/decision"
    body = {
        "decision": "APPROVED",
        "reason": "Sufficient evidence reviewed by quality.",
        "password": "adminpassword",
    }
    assert client.post(path, json=body, headers=h).status_code == 403
    qh = auth(client, "quality_user", "qualitypassword")
    body["password"] = "wrong"
    assert client.post(path, json=body, headers=qh).status_code == 403
    body["password"] = "qualitypassword"
    assert client.post(path, json=body, headers=qh).status_code == 200
    assert client.post(path, json=body, headers=qh).status_code == 409
    assert (
        client.patch(
            "/api/v1/qms/workspace/events/" + r["id"],
            json={
                "values": {"title": "Changed"},
                "reason": "Attempt edit",
                "version": 1,
            },
            headers=h,
        ).status_code
        == 409
    )
    res = action(client, "events", r, "Closed", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    detail = client.get("/api/v1/qms/workspace/events/" + r["id"], headers=h).json()
    assert detail["record"]["status"] == "Closed"
    assert detail["record"]["values"]["closed_date"] == str(date.today())
    assert any(a["action"] == "REVIEW_APPROVED" for a in detail["history"])


def test_original_result_and_optimistic_version(client):
    h = auth(client)
    e = create(client, "events", event_values(), h)
    vals = dict(
        title="Phase I assay investigation",
        event_id=e["id"],
        investigation_type="Phase I Laboratory",
        department="QC",
        scope="Review original assay data",
        initial_result="92%",
        specification_limits="95–105%",
        owner="qc_analyst",
        due_date=str(date.today() + timedelta(days=15)),
    )
    r = create(client, "investigations", vals, h)
    url = "/api/v1/qms/workspace/investigations/" + r["id"]
    res = client.patch(
        url,
        json={
            "values": {"initial_result": "100%"},
            "version": 1,
            "reason": "Passing retest",
        },
        headers=h,
    )
    assert res.status_code == 422
    res = client.patch(
        url,
        json={
            "values": {"findings_summary": "Instrument checks complete"},
            "version": 1,
            "reason": "Record investigation findings",
        },
        headers=h,
    )
    assert res.status_code == 200, res.text
    assert res.json()["version"] == 2
    assert (
        client.patch(
            url,
            json={
                "values": {"findings_summary": "Old update"},
                "version": 1,
                "reason": "Stale edit",
            },
            headers=h,
        ).status_code
        == 409
    )
    detail = client.get("/api/v1/qms/workspace/events/" + e["id"], headers=h).json()
    assert any(x["id"] == r["id"] for x in detail["linked"])
    assert (
        client.get(url, headers=h).json()["record"]["values"]["initial_result"] == "92%"
    )


def test_extension_updates_investigation_only_after_independent_approval(client):
    h = auth(client)
    e = create(client, "events", event_values(), h)
    r = create(
        client,
        "investigations",
        dict(
            title="Investigation",
            event_id=e["id"],
            investigation_type="Phase I Laboratory",
            department="QC",
            scope="Original data assessment",
            owner="admin",
            due_date=str(date.today() + timedelta(days=10)),
        ),
        h,
    )
    vals = dict(
        record_module="investigations",
        record_id=r["id"],
        requested_due_date=str(date.today() + timedelta(days=20)),
        detailed_reason="Awaiting independent laboratory results",
        delay_impact="Batch remains on hold until reviewed",
    )
    ext = create(client, "extensions", vals, h)
    assert (
        client.get("/api/v1/qms/workspace/investigations/" + r["id"], headers=h).json()[
            "record"
        ]["due_date"]
        == r["due_date"]
    )
    review = client.get("/api/v1/qms/workspace/reviews", headers=h).json()[0]
    res = client.post(
        "/api/v1/qms/workspace/reviews/" + review["id"] + "/decision",
        json={
            "decision": "APPROVED",
            "reason": "Risk controlled through the documented batch hold.",
            "password": "qualitypassword",
        },
        headers=auth(client, "quality_user", "qualitypassword"),
    )
    assert res.status_code == 200, res.text
    current = client.get(
        "/api/v1/qms/workspace/investigations/" + r["id"], headers=h
    ).json()["record"]
    assert current["due_date"] == vals["requested_due_date"]
    assert current["values"]["original_due_date"] == r["due_date"]


def test_dashboard_matches_records_and_empty_rates(client):
    h = auth(client)
    s = client.get("/api/v1/qms/workspace/summary", headers=h).json()
    assert s["kpis"]["on_time_closure_rate"] is None
    assert s["kpis"]["capa_effectiveness_rate"] is None
    e = create(client, "events", event_values(), h)
    records = client.get(
        "/api/v1/qms/workspace/events?event_type=OOS", headers=h
    ).json()
    s = client.get("/api/v1/qms/workspace/summary?event_type=OOS", headers=h).json()
    assert records["total"] == s["kpis"]["total_events"] == 1
    assert sum(s["type_breakdown"].values()) == 1
    s = client.get("/api/v1/qms/workspace/summary?product=Absent", headers=h).json()
    assert s["kpis"]["total_events"] == s["kpis"]["open_investigations"] == 0


def test_evidence_original_and_locked_submission(client):
    h = auth(client)
    e = create(client, "events", event_values(), h)
    url = "/api/v1/qms/workspace/events/" + e["id"]
    r = client.post(
        url + "/evidence",
        files={"file": ("report.txt", b"Original result: 92%", "text/plain")},
        data={"description": "Original laboratory report"},
        headers=h,
    )
    assert r.status_code == 200, r.text
    detail = client.get(url, headers=h).json()
    e = detail["record"]
    assert e["version"] == 2
    eid = detail["evidence"][0]["id"]
    assert (
        client.get(url + "/evidence/" + eid, headers=h).content
        == b"Original result: 92%"
    )
    assert action(client, "events", e, "submit", h).status_code == 200
    assert (
        client.post(
            url + "/evidence",
            files={"file": ("changed.txt", b"changed", "text/plain")},
            data={"description": "New evidence"},
            headers=h,
        ).status_code
        == 409
    )


@pytest.mark.parametrize(
    "op,expected,observed,category",
    [
        ("RANGE", "95-105", "Assay: 95%", "Match"),
        ("RANGE", "95-105", "Assay: 105%", "Match"),
        ("RANGE", "95-105", "Assay: 92%", "Variation"),
        ("NMT", "5", "Assay: 5%", "Match"),
        ("LESS_THAN", "5", "Assay: 5%", "Variation"),
        ("GREATER_THAN", "5", "Assay: 5%", "Variation"),
        ("NLT", "5", "Assay: 5%", "Match"),
        ("RANGE", "-5 - -1", "Assay: -3%", "Match"),
        ("NMT", "5", "Assay: not tested", "Unable to determine"),
        ("NMT", "5", "Assay: 4 mg", "Unable to determine"),
        ("RANGE", "95-105", "Assay: 92%, retest 100%", "Conflicting statement"),
        ("EQUAL", "100", "Assay: 99%", "Variation"),
    ],
)
def test_numeric_acceptance_rules(op, expected, observed, category):
    result = VariantComparator()._evaluate_finding(
        "Assay", op, expected, "%", expected, observed
    )
    assert result[0] == category, result


def test_linked_investigation_rca_capa_and_effectiveness_lifecycle(client):
    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    e = create(client, "events", event_values(), h)
    due = str(date.today() + timedelta(days=15))
    inv = create(
        client,
        "investigations",
        dict(
            title="Investigate low potency",
            event_id=e["id"],
            investigation_type="Phase I Laboratory",
            department="QC",
            scope="Review assay method and raw data",
            initial_result="92%",
            specification_limits="95–105%",
            owner="admin",
            due_date=due,
            findings_summary="Confirmed incomplete mixing from batch timer log.",
            evidence_summary="Timer log BMR-001 and assay report LAB-001.",
            impact_assessment="Affected batch remains on hold.",
        ),
        h,
    )
    inv = approve(client, "investigations", inv, h)
    res = action(client, "investigations", inv, "Closed", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    rca = create(
        client,
        "rcas",
        dict(
            title="Determine mixing failure",
            event_id=e["id"],
            investigation_id=inv["id"],
            problem_statement="Assay of 92%",
            methodology="5-Whys",
            primary_category="Method / Procedure",
            root_cause_statement="Timer setpoint missing in approved work instruction",
            contradicting_evidence="Calibration checked; no laboratory cause supported.",
            evidence_summary="BMR-001 and SOP revision 3",
            owner="admin",
            due_date=due,
            **{f"why_{i}": f"Evidence-supported step {i}" for i in range(1, 6)},
        ),
        h,
    )
    rca = approve(client, "rcas", rca, h)
    res = action(client, "rcas", rca, "Closed", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    cap = create(
        client,
        "capas",
        dict(
            title="Prevent timer omissions",
            event_id=e["id"],
            rca_id=rca["id"],
            category="Corrective",
            action_plan="Update work instruction and verify operator training.",
            owner="admin",
            due_date=due,
            completion_evidence="Executed instruction revision and signed training records.",
            effectiveness_check="Zero timer omissions in next 3 batches.",
            verification_due_date=str(date.today() + timedelta(days=30)),
        ),
        h,
    )
    cap = approve(client, "capas", cap, h)
    assert (
        action(client, "capas", cap, "Closed", qh, "qualitypassword").status_code == 422
    )
    check = client.get("/api/v1/qms/workspace/effectiveness", headers=h).json()[
        "items"
    ][0]
    url = "/api/v1/qms/workspace/effectiveness/" + check["id"]
    res = client.patch(
        url,
        json={
            "values": {
                "owner": "quality_user",
                "recurrence_observed": "No",
                "evidence_summary": "Three batch records reviewed: no timer omissions.",
            },
            "version": 1,
            "reason": "Document verification of acceptance criteria",
        },
        headers=h,
    )
    assert res.status_code == 200, res.text
    check = res.json()
    res = action(client, "effectiveness", check, "In Progress", h)
    assert res.status_code == 200, res.text
    res = action(client, "effectiveness", check, "Effective", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    res = action(client, "capas", cap, "Closed", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    data = client.get(
        "/api/v1/qms/workspace/summary?product=Paracetamol%20Tablets", headers=h
    ).json()
    assert data["kpis"]["total_events"] == 1
    assert data["kpis"]["open_capas"] == 0
    assert data["kpis"]["capa_effectiveness_rate"] == 100
    drill = client.get(
        "/api/v1/qms/workspace/capas?cohort=true&product=Paracetamol%20Tablets",
        headers=h,
    ).json()
    assert drill["total"] == 1


def test_failed_effectiveness_creates_followup_and_change_requires_approval(client):
    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    e = create(client, "events", event_values(), h)
    due = str(date.today() + timedelta(days=10))
    cap = create(
        client,
        "capas",
        dict(
            title="Review corrective measures",
            event_id=e["id"],
            category="Corrective",
            action_plan="Inspect calibration and retrain operators.",
            owner="admin",
            due_date=due,
            effectiveness_check="No recurrence",
            verification_due_date=due,
        ),
        h,
    )
    eff = client.get("/api/v1/qms/workspace/effectiveness", headers=h).json()["items"][
        0
    ]
    res = client.patch(
        "/api/v1/qms/workspace/effectiveness/" + eff["id"],
        json={
            "values": {
                "recurrence_observed": "Yes",
                "evidence_summary": "Repeated failure found in BMR-002",
                "failure_reason": "Original procedure did not address reset behavior.",
            },
            "version": 1,
            "reason": "Record failure evidence",
        },
        headers=h,
    )
    assert res.status_code == 200, res.text
    eff = res.json()
    assert action(client, "effectiveness", eff, "In Progress", h).status_code == 200
    assert (
        action(
            client, "effectiveness", eff, "Effective", qh, "qualitypassword"
        ).status_code
        == 422
    )
    res = action(client, "effectiveness", eff, "Ineffective", qh, "qualitypassword")
    assert res.status_code == 200, res.text
    assert res.json()["values"]["follow_up_capa_id"]
    change = create(
        client,
        "changes",
        dict(
            title="Update mixing timer instruction",
            event_id=e["id"],
            linked_capa_id=cap["id"],
            department="Manufacturing",
            change_type="SOP / Documentation",
            classification="Major",
            description_of_change="Add verified timer setting.",
            justification="Prevent incomplete mixing",
            current_state="Manual instruction",
            proposed_state="Verified timer interlock",
            risk_assessment="Assess mixing completion",
            validation_requirements="Verify three batches",
            implementation_plan="Approve revision then train operators",
            owner="admin",
            due_date=due,
        ),
        h,
    )
    assert action(client, "changes", change, "In Implementation", h).status_code == 409
    change = approve(client, "changes", change, h)
    assert (
        action(client, "changes", change, "Closed", qh, "qualitypassword").status_code
        == 422
    )
    assert action(client, "changes", change, "In Implementation", h).status_code == 200


def test_specification_needs_independent_approval_and_originals_are_retained(client):
    import io
    from docx import Document

    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    document = Document()
    document.add_heading("Paracetamol Tablets Specification", 0)
    table = document.add_table(rows=1, cols=4)
    for cell, text in zip(
        table.rows[0].cells, ["Parameter", "Acceptance Criteria", "Unit", "Method"]
    ):
        cell.text = text
    for cell, text in zip(
        table.add_row().cells, ["Assay", "95.0 - 105.0", "%", "HPLC"]
    ):
        cell.text = text
    out = io.BytesIO()
    document.save(out)
    res = client.post(
        "/api/v1/variant-analysis/specifications/upload",
        files={
            "files": (
                "spec.docx",
                out.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=h,
    )
    assert res.status_code == 200, res.text
    specs = client.get("/api/v1/variant-analysis/specifications", headers=h).json()
    spec = specs[0]
    res = client.post(
        "/api/v1/variant-analysis/sessions",
        json={"title": "Boundary review", "spec_id": spec["id"]},
        headers=h,
    )
    assert res.status_code == 409, res.text
    details = client.get(
        "/api/v1/variant-analysis/specifications/" + spec["id"], headers=h
    ).json()
    for req in details["requirements"]:
        res = client.patch(
            "/api/v1/variant-analysis/specifications/"
            + spec["id"]
            + "/requirements/"
            + req["id"],
            json={
                "expected_value": "95 - 105",
                "unit": "%",
                "operator": "RANGE",
                "reason": "Verified limits against the original controlled specification.",
            },
            headers=h,
        )
        assert res.status_code == 200, res.text
    path = "/api/v1/variant-analysis/specifications/" + spec["id"] + "/approve"
    assert (
        client.post(
            path,
            json={
                "reason": "Limits and units verified against original.",
                "password": "adminpassword",
            },
            headers=h,
        ).status_code
        == 403
    )
    res = client.post(
        path,
        json={
            "reason": "Limits and units verified against original.",
            "password": "qualitypassword",
        },
        headers=qh,
    )
    assert res.status_code == 200, res.text
    res = client.post(
        "/api/v1/variant-analysis/sessions",
        json={"title": "Boundary review", "spec_id": spec["id"]},
        headers=h,
    )
    assert res.status_code == 200, res.text
    assert (
        client.get(
            "/api/v1/variant-analysis/specifications/" + spec["id"] + "/download",
            headers=h,
        ).content
        == out.getvalue()
    )
    bad = client.post(
        "/api/v1/knowledge/upload",
        files={"files": ("bad.pdf", b"not a pdf", "application/pdf")},
        headers=h,
    )
    assert bad.status_code == 422
    auditor = auth(client, "compliance_auditor", "auditorpassword")
    assert (
        client.post(
            "/api/v1/variant-analysis/sessions",
            json={"title": "Forbidden"},
            headers=auditor,
        ).status_code
        == 403
    )


def test_audit_entries_are_append_only_and_module_roles_are_enforced(client):
    import sqlalchemy as sa
    from sqlalchemy.exc import DatabaseError, DBAPIError
    from backend.app.models.audit import AuditLog

    h = auth(client)
    create(client, "events", event_values(), h)
    override = app.dependency_overrides[get_db]

    async def mutate():
        async for session in override():
            with pytest.raises((DatabaseError, DBAPIError)):
                await session.execute(sa.update(AuditLog).values(reason="overwrite"))
                await session.commit()
            await session.rollback()

    asyncio.run(mutate())
    qc = auth(client, "qc_analyst", "qcpassword")
    assert (
        client.post(
            "/api/v1/qms/workspace/capas", json={"values": {}}, headers=qc
        ).status_code
        == 403
    )
    config = client.get("/api/v1/qms/workspace/config", headers=qc).json()
    assert (
        "events" in config["editable_modules"]
        and "capas" not in config["editable_modules"]
    )


def test_expired_and_tampered_tokens_are_rejected(client):
    from jose import jwt
    from datetime import datetime, timezone

    expired = jwt.encode(
        {
            "sub": "admin",
            "role": "Admin",
            "id": "usr_01",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    for token in [expired, expired[:-8] + "tampered"]:
        assert (
            client.get(
                "/api/v1/qms/workspace/events",
                headers={"Authorization": "Bearer " + token},
            ).status_code
            == 401
        )


def test_variant_analysis_uses_approved_spec_and_rejects_low_assay(client):
    import io
    from docx import Document

    def docx(rows):
        doc = Document()
        doc.add_heading("Paracetamol Quality Report", 0)
        table = doc.add_table(rows=0, cols=len(rows[0]))
        for row in rows:
            for cell, text in zip(table.add_row().cells, row):
                cell.text = text
        buf = io.BytesIO()
        doc.save(buf)
        return buf.getvalue()

    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    source = docx(
        [["Parameter", "Acceptance Criteria", "Unit"], ["Assay", "95 - 105", "%"]]
    )
    res = client.post(
        "/api/v1/variant-analysis/specifications/upload",
        files={"files": ("baseline.docx", source, "application/octet-stream")},
        headers=h,
    )
    assert res.status_code == 200, res.text
    spec = client.get("/api/v1/variant-analysis/specifications", headers=h).json()[0]
    reqs = client.get(
        "/api/v1/variant-analysis/specifications/" + spec["id"], headers=h
    ).json()["requirements"]
    for req in reqs:
        res = client.patch(
            "/api/v1/variant-analysis/specifications/"
            + spec["id"]
            + "/requirements/"
            + req["id"],
            json={
                "expected_value": "95 - 105",
                "unit": "%",
                "operator": "RANGE",
                "reason": "Verified the approved original specification limits.",
            },
            headers=h,
        )
        assert res.status_code == 200, res.text
    res = client.post(
        "/api/v1/variant-analysis/specifications/" + spec["id"] + "/approve",
        json={
            "reason": "Confirmed source version and extracted acceptance criteria.",
            "password": "qualitypassword",
        },
        headers=qh,
    )
    assert res.status_code == 200, res.text
    session = client.post(
        "/api/v1/variant-analysis/sessions",
        json={"title": "Assay comparison", "spec_id": spec["id"]},
        headers=h,
    ).json()
    inp = docx([["Parameter", "Result", "Unit"], ["Assay", "92", "%"]])
    res = client.post(
        "/api/v1/variant-analysis/sessions/" + session["id"] + "/inputs",
        files={"files": ("coa.docx", inp, "application/octet-stream")},
        headers=h,
    )
    assert res.status_code == 200, res.text
    res = client.post(
        "/api/v1/variant-analysis/sessions/" + session["id"] + "/analyze", headers=h
    )
    assert res.status_code == 200, res.text
    findings = client.get(
        "/api/v1/variant-analysis/sessions/" + session["id"] + "/findings", headers=h
    ).json()
    assert any(
        f["status"] == "FAIL" and f["input_location"].startswith("Page")
        for f in findings
    ), json.dumps(findings, indent=2)


def test_knowledge_upload_retains_source_and_archive_preserves_history(client):
    from unittest.mock import AsyncMock, patch

    h = auth(client)
    with patch(
        "backend.app.api.knowledge.embedding_service.get_embeddings_batch",
        new=AsyncMock(return_value=[None]),
    ):
        res = client.post(
            "/api/v1/knowledge/upload",
            files={
                "files": (
                    "SOP.txt",
                    b"Mixing SOP\n\nSet the mixing timer to 20 minutes before beginning the batch.",
                    "text/plain",
                )
            },
            headers=h,
        )
    assert res.status_code == 200, res.text
    doc_id = res.json()["uploaded"][0]["id"]
    source = client.get(
        "/api/v1/knowledge/documents/" + doc_id + "/original", headers=h
    )
    assert source.status_code == 200 and b"20 minutes" in source.content
    assert (
        client.delete("/api/v1/knowledge/documents/" + doc_id, headers=h).status_code
        == 200
    )
    assert (
        client.get("/api/v1/knowledge/documents/" + doc_id, headers=h).status_code
        == 404
    )
    assert not client.get("/api/v1/knowledge/documents", headers=h).json()["documents"]


def test_oos_event_cannot_close_without_required_investigation(client):
    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    event = approve(client, "events", create(client, "events", event_values(), h), h)
    res = action(client, "events", event, "Closed", qh, "qualitypassword")
    assert res.status_code == 422
    assert "OOS investigation" in res.json()["detail"]


def test_changed_deadline_requires_fresh_record_review_but_can_be_returned(client):
    h = auth(client)
    qh = auth(client, "quality_user", "qualitypassword")
    values = event_values()
    values["event_type"] = "Complaint"
    event = create(client, "events", values, h)
    assert action(client, "events", event, "submit", h).status_code == 200
    review = client.get("/api/v1/qms/workspace/reviews", headers=h).json()[0]
    ext = create(
        client,
        "extensions",
        dict(
            record_module="events",
            record_id=event["id"],
            requested_due_date=str(date.today() + timedelta(days=40)),
            detailed_reason="Awaiting additional packaging evaluation.",
            delay_impact="Retained samples remain under review.",
        ),
        h,
    )
    ext_review = next(
        r
        for r in client.get("/api/v1/qms/workspace/reviews", headers=h).json()
        if r["record_id"] == ext["id"]
    )
    body = {
        "decision": "APPROVED",
        "reason": "Delay risk is controlled by the retained sample process.",
        "password": "qualitypassword",
    }
    assert (
        client.post(
            "/api/v1/qms/workspace/reviews/" + ext_review["id"] + "/decision",
            json=body,
            headers=qh,
        ).status_code
        == 200
    )
    path = "/api/v1/qms/workspace/reviews/" + review["id"] + "/decision"
    assert client.post(path, json=body, headers=qh).status_code == 409
    body["decision"] = "RETURNED"
    res = client.post(path, json=body, headers=qh)
    assert res.status_code == 200, res.text
    assert (
        client.get("/api/v1/qms/workspace/events/" + event["id"], headers=h).json()[
            "record"
        ]["status"]
        == "Returned for Correction"
    )


def test_qbd_risk_calculation_uses_validated_scores(client):
    h = auth(client)
    values = dict(
        product_name="Paracetamol Tablets",
        product_code="PCM",
        cqa_name="Assay",
        cpp_name="Mixing time",
        proven_acceptable_range="20–25 minutes",
        design_space_limits="20–25 minutes",
        control_strategy="Verify timer against the approved development study.",
        ich_guideline="ICH Q8(R2)",
        severity_score=2,
        occurrence_score=3,
        detection_score=4,
        owner="admin",
        evidence_summary="Development study DEV-001, approved limits table.",
    )
    r = create(client, "qbd", values, h)
    assert r["values"]["rpn_score"] == 24
    values["severity_score"] = 11
    assert (
        client.post(
            "/api/v1/qms/workspace/qbd", json={"values": values}, headers=h
        ).status_code
        == 422
    )
