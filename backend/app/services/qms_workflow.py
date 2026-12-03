"""Shared QMS validation and lifecycle rules used by workspace and legacy APIs."""

import hashlib
import json
import secrets
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from fastapi import HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import select, Date, DateTime
from backend.app.models.quality import Deviation, CAPA
from backend.app.models.qms import (
    QualityEvent,
    Investigation,
    RCARecord,
    ChangeControl,
    EffectivenessCheck,
    ExtensionRequest,
    QbDRecord,
)
from backend.app.models.workflow import RecordContext, RecordReview, RecordEvidence
from backend.app.models.audit import AuditLog
from backend.app.core.audit import log_audit_event

REVIEWERS = {
    "Admin", "Quality", "Quality Manager",
    "System Administrator", "QA Manager / Authorized Approver", "QA Manager",
    "QA Officer", "QA Officer / QMS Coordinator",
    "Platform Administrator", "QA Analysis Reviewer", "QMS Analyst"
}
WRITERS = REVIEWERS | {
    "QC", "Manufacturing", "Investigator", "CAPA Owner",
    "QMS Master Data Administrator", "Production / Batch Coordinator",
    "QC Analyst / Lab Analyst", "QA Officer / QMS Coordinator",
    "Department / CAPA Action Owner", "Document Controller", "QC Reviewer",
    "Data Ingestion Operator", "QMS Analyst"
}
CLOSED = {"Closed", "Rejected", "Effective", "Ineffective"}


def field(key, label, kind="text", required=False, choices=None, **extra):
    return dict(
        key=key, label=label, type=kind, required=required, choices=choices, **extra
    )


TITLE = field("title", "Title", required=True)
OWNER = field(
    "owner",
    "Assigned owner",
    "select",
    True,
    ["admin", "quality_user", "qc_analyst", "mfg_user"],
)
DUE = field("due_date", "Target completion date", "date", True)
EVENT = field("event_id", "Related quality event", "reference", reference="events")
PRODUCT = field("product_name", "Product")
BATCH = field("batch_no", "Batch / lot number")
DEPARTMENT = field("department", "Department", required=True)
EVIDENCE = field(
    "evidence_summary", "Evidence reviewed and source references", "textarea"
)
MODELS = {
    "events": (QualityEvent, "event_no", "target_due_date", "QEV"),
    "deviations": (Deviation, "deviation_no", "due_date", "DEV"),
    "investigations": (Investigation, "investigation_no", "due_date", "INV"),
    "rcas": (RCARecord, "rca_no", "target_completion_date", "RCA"),
    "capas": (CAPA, "capa_no", "due_date", "CAPA"),
    "changes": (ChangeControl, "change_no", "target_completion_date", "CC"),
    "qbd": (QbDRecord, "qbd_no", None, "QBD"),
    "effectiveness": (EffectivenessCheck, "check_no", "scheduled_date", "EFF"),
    "extensions": (ExtensionRequest, "extension_no", "requested_due_date", "EXT"),
}
SCHEMAS = {
    "events": dict(
        title="Quality Event Register",
        singular="quality event",
        description="Report, assess, and track quality issues with their original evidence.",
        fields=[
            TITLE,
            field(
                "event_type",
                "Event type",
                "select",
                True,
                [
                    "Deviation",
                    "OOS",
                    "Complaint",
                    "Audit Finding",
                    "Excursion",
                    "Calibration Failure",
                    "Other",
                ],
            ),
            field("reported_date", "Date discovered", "date", True),
            field("occurred_at", "Date and time occurred", "datetime-local"),
            DEPARTMENT,
            field("site_name", "Site"),
            PRODUCT,
            BATCH,
            field("source", "How was it identified?"),
            field("description", "What happened and where?", "textarea", True),
            field("immediate_containment", "Immediate containment", "textarea", True),
            field(
                "severity",
                "Preliminary severity",
                "select",
                True,
                ["Minor", "Major", "Critical"],
            ),
            field(
                "triage_assessment",
                "Risk assessment and classification rationale",
                "textarea",
                True,
            ),
            field("patient_impact", "Potential patient-safety impact", "textarea"),
            field(
                "data_integrity_impact", "Potential data-integrity impact", "textarea"
            ),
            OWNER,
            DUE,
        ],
        states=[
            "Triage",
            "Open",
            "Under Investigation",
            "CAPA In Progress",
            "Pending Effectiveness",
            "Under Review",
            "Returned for Correction",
            "Approved",
            "Closed",
        ],
    ),
    "deviations": dict(
        title="Deviations Management",
        singular="deviation",
        description="Document departures from approved conditions. An OOS result alone does not establish a deviation.",
        fields=[
            TITLE,
            EVENT,
            PRODUCT,
            BATCH,
            DEPARTMENT,
            field("procedure", "Approved procedure / instruction", required=True),
            field("expected_condition", "Expected condition", "textarea", True),
            field("actual_condition", "Actual condition", "textarea", True),
            field("immediate_containment", "Immediate actions", "textarea", True),
            field("impact_assessment", "Quality impact assessment", "textarea", True),
            field(
                "severity", "Severity", "select", True, ["Minor", "Major", "Critical"]
            ),
            OWNER,
            DUE,
            EVIDENCE,
        ],
        states=[
            "Open",
            "Under Investigation",
            "CAPA Pending",
            "Under Review",
            "Returned for Correction",
            "Approved",
            "Closed",
        ],
    ),
    "investigations": dict(
        title="Investigations & OOS",
        singular="investigation",
        description="Preserve original results, evaluate evidence, and document supported conclusions.",
        fields=[
            TITLE,
            dict(EVENT, required=True),
            field(
                "deviation_id", "Related deviation", "reference", reference="deviations"
            ),
            PRODUCT,
            BATCH,
            DEPARTMENT,
            field(
                "investigation_type",
                "Investigation type",
                "select",
                True,
                [
                    "Phase I Laboratory",
                    "Phase II Manufacturing",
                    "Comprehensive Cross-Functional",
                ],
            ),
            field("scope", "Investigation scope", "textarea", True),
            field("test_parameter", "Test parameter"),
            field("initial_result", "Original test result", immutable=True),
            field(
                "specification_limits", "Approved specification limits", immutable=True
            ),
            field("test_method", "Test method / sample ID"),
            field("instrument", "Instrument / calibration reference"),
            field(
                "retest_justification", "Retest / resampling justification", "textarea"
            ),
            field(
                "retest_results_text",
                "Retest results (original result retained)",
                "textarea",
            ),
            field(
                "manufacturing_hypothesis",
                "Hypotheses and alternative explanations",
                "textarea",
            ),
            field("findings_summary", "Findings and conclusion", "textarea"),
            field("impact_assessment", "Product and patient impact", "textarea"),
            OWNER,
            DUE,
            EVIDENCE,
        ],
        states=[
            "Assigned",
            "In Progress",
            "Under QA Review",
            "Returned for Correction",
            "Approved",
            "Closed",
        ],
    ),
    "rcas": dict(
        title="Root Cause Analysis",
        singular="RCA",
        description="Separate possible causes from evidence-supported conclusions.",
        fields=[
            TITLE,
            dict(EVENT, required=True),
            field(
                "investigation_id",
                "Related investigation",
                "reference",
                True,
                reference="investigations",
            ),
            field("problem_statement", "Problem statement", "textarea", True),
            field(
                "methodology",
                "Analysis method",
                "select",
                True,
                ["5-Whys", "Fishbone (6M)", "Fault Tree", "Barrier Analysis"],
            ),
            field(
                "primary_category",
                "Primary category",
                "select",
                True,
                [
                    "Man / Personnel",
                    "Machine / Equipment",
                    "Material",
                    "Method / Procedure",
                    "Measurement",
                    "Milieu / Environment",
                ],
            ),
            *[field(f"why_{n}", f"Why {n}", "textarea") for n in range(1, 6)],
            *[
                field(f"fishbone_{k}", label, "textarea")
                for k, label in [
                    ("man", "People"),
                    ("machine", "Machine"),
                    ("method", "Method"),
                    ("material", "Material"),
                    ("measurement", "Measurement"),
                    ("milieu", "Environment"),
                ]
            ],
            field(
                "root_cause_statement",
                "Proposed root cause / unresolved conclusion",
                "textarea",
                True,
            ),
            field(
                "contradicting_evidence",
                "Contradicting evidence and alternatives considered",
                "textarea",
            ),
            field("contributing_factors_text", "Contributing factors", "textarea"),
            OWNER,
            DUE,
            EVIDENCE,
        ],
        states=[
            "Draft",
            "Under Review",
            "Returned for Correction",
            "Approved",
            "Closed",
        ],
    ),
    "capas": dict(
        title="CAPA Management",
        singular="CAPA",
        description="Plan actions, retain completion evidence, and independently verify effectiveness.",
        fields=[
            TITLE,
            dict(EVENT, required=True),
            field("rca_id", "Related RCA", "reference", reference="rcas"),
            field(
                "deviation_id", "Related deviation", "reference", reference="deviations"
            ),
            field(
                "category",
                "Action category",
                "select",
                True,
                ["Corrective", "Preventive"],
            ),
            field(
                "action_plan", "Action plan and implementation steps", "textarea", True
            ),
            OWNER,
            DUE,
            field("completion_evidence", "Implementation evidence", "textarea"),
            field(
                "effectiveness_check",
                "Effectiveness acceptance criteria",
                "textarea",
                True,
            ),
            field(
                "verification_due_date", "Effectiveness verification date", "date", True
            ),
        ],
        states=[
            "Open",
            "In Progress",
            "Effectiveness Verification",
            "Under Review",
            "Returned for Correction",
            "Approved",
            "Closed",
        ],
    ),
    "changes": dict(
        title="Change Control",
        singular="change request",
        description="Assess and approve changes before implementation, then verify the outcome.",
        fields=[
            TITLE,
            EVENT,
            field("linked_capa_id", "Related CAPA", "reference", reference="capas"),
            DEPARTMENT,
            PRODUCT,
            field(
                "change_type",
                "Change type",
                "select",
                True,
                [
                    "Process",
                    "Equipment",
                    "Analytical Method",
                    "Facility",
                    "SOP / Documentation",
                    "Packaging / Material",
                    "Software",
                ],
            ),
            field(
                "classification",
                "Classification",
                "select",
                True,
                ["Minor", "Major", "Critical"],
            ),
            field("description_of_change", "Proposed change", "textarea", True),
            field("justification", "Reason for change", "textarea", True),
            field("current_state", "Current state", "textarea", True),
            field("proposed_state", "Proposed state", "textarea", True),
            field("risk_assessment", "Quality risk assessment", "textarea", True),
            field("regulatory_filing_type", "Regulatory impact / filing type"),
            field(
                "validation_requirements",
                "Testing and validation requirements",
                "textarea",
                True,
            ),
            field("training_requirements", "Training requirements", "textarea"),
            field("implementation_plan", "Implementation plan", "textarea", True),
            field(
                "verification_evidence",
                "Implementation verification evidence",
                "textarea",
            ),
            OWNER,
            DUE,
        ],
        states=[
            "Initiated",
            "Impact Assessment",
            "Under Review",
            "Returned for Correction",
            "Approved",
            "In Implementation",
            "Verification",
            "Closed",
        ],
    ),
    "qbd": dict(
        title="QbD & ICH Guidelines",
        singular="QbD record",
        description="Connect quality attributes, process parameters, scientific rationale, and guidance.",
        fields=[
            dict(PRODUCT, required=True),
            field("product_code", "Product code", required=True),
            field("cqa_name", "Critical quality attribute (CQA)", required=True),
            field("cpp_name", "Critical process parameter (CPP)", required=True),
            field("proven_acceptable_range", "Proven acceptable range", required=True),
            field("design_space_limits", "Design space limits", required=True),
            field(
                "control_strategy",
                "Control strategy and scientific justification",
                "textarea",
                True,
            ),
            field(
                "ich_guideline",
                "Guideline reference",
                "select",
                True,
                ["ICH Q8(R2)", "ICH Q9(R1)", "ICH Q10", "ICH Q11", "ICH Q12"],
            ),
            field("guideline_section", "Guideline section"),
            *[
                field(
                    f"{k}_score",
                    f"{k.title()} score (1–10)",
                    "number",
                    True,
                    min=1,
                    max=10,
                )
                for k in ["severity", "occurrence", "detection"]
            ],
            EVENT,
            OWNER,
            dict(EVIDENCE, required=True),
        ],
        states=[
            "UNDER_EVALUATION",
            "Under Review",
            "Returned for Correction",
            "Approved",
        ],
    ),
    "effectiveness": dict(
        title="CAPA Effectiveness",
        singular="effectiveness check",
        description="A completed action is not automatically effective. Record evidence against defined criteria.",
        fields=[
            TITLE,
            field("capa_id", "Related CAPA", "reference", True, reference="capas"),
            field("criteria", "Acceptance criteria", "textarea", True),
            field("check_method", "Verification method", required=True),
            OWNER,
            DUE,
            field("evidence_summary", "Verification evidence", "textarea"),
            field(
                "recurrence_observed",
                "Recurrence observed",
                "select",
                True,
                ["No", "Yes"],
            ),
            field("failure_reason", "Failure reason / reassessment", "textarea"),
        ],
        states=["Scheduled", "In Progress", "Effective", "Ineffective"],
    ),
    "extensions": dict(
        title="Due Date Extensions",
        singular="extension request",
        description="Retain original deadlines. Dates change only after an independent authorized review.",
        fields=[
            field(
                "record_module",
                "Record type",
                "select",
                True,
                ["events", "deviations", "investigations", "rcas", "capas", "changes"],
            ),
            field("record_id", "Record UUID", required=True),
            field("requested_due_date", "Proposed due date", "date", True),
            field("detailed_reason", "Reason for extension", "textarea", True),
            field("delay_impact", "Risk / impact of delay", "textarea", True),
        ],
        states=["PENDING", "APPROVED", "REJECTED", "RETURNED"],
    ),
}


def config(module):
    if module not in MODELS:
        raise HTTPException(404, "Unknown QMS module")
    return MODELS[module]


def authorize(user, review=False):
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    if getattr(user, "role", None) not in (REVIEWERS if review else WRITERS):
        raise HTTPException(
            403,
            (
                "Your role is not authorized to review records."
                if review
                else "Your role has read-only access to quality records."
            ),
        )
    return True


MODULE_PERMISSIONS = {
    "QC": {"events", "deviations", "investigations", "extensions"},
    "QC Analyst / Lab Analyst": {"events", "deviations", "investigations", "extensions"},
    "Manufacturing": {"events", "deviations", "capas", "changes", "extensions"},
    "Production / Batch Coordinator": {"events", "deviations", "capas", "changes", "extensions"},
    "Investigator": {"events", "deviations", "investigations", "rcas", "extensions"},
    "CAPA Owner": {"capas", "extensions"},
    "Department / CAPA Action Owner": {"capas", "extensions"},
    "Document Controller": {"changes", "extensions"},
    "QMS Master Data Administrator": {"events", "deviations", "investigations", "rcas", "capas", "changes", "qbd", "effectiveness", "extensions"},
    "QMS Analyst": {"events", "deviations", "investigations", "rcas", "capas", "changes", "qbd", "effectiveness", "extensions"},
    "Data Ingestion Operator": {"events", "deviations", "investigations", "rcas", "capas", "changes"},
    "Platform Administrator": {"events", "deviations", "investigations", "rcas", "capas", "changes", "qbd", "effectiveness", "extensions"}
}


def authorize_module(user, module):
    authorize(user)
    if user.role not in REVIEWERS and module not in MODULE_PERMISSIONS.get(
        user.role, set()
    ):
        raise HTTPException(
            403,
            "Your role cannot modify this quality module. Contact your quality lead for the assigned action.",
        )


async def get_record(db, module, record_id, lock=False):
    model, num, _, _ = config(module)
    stmt = select(model).where(
        (model.id == record_id) | (getattr(model, num) == record_id),
        model.is_deleted == False,
    )
    if lock:
        stmt = stmt.with_for_update()
    obj = (await db.execute(stmt)).scalars().first()
    if not obj:
        raise HTTPException(404, "Quality record not found")
    return obj


async def context(db, module, record_id):
    return (
        (
            await db.execute(
                select(RecordContext).where(
                    RecordContext.module == module, RecordContext.record_id == record_id
                )
            )
        )
        .scalars()
        .first()
    )


def validate_values(module, values, creating=True):
    allowed = {f["key"]: f for f in SCHEMAS[module]["fields"]}
    out = {}
    for k, v in values.items():
        if k not in allowed:
            continue
        f = allowed[k]
        if isinstance(v, str):
            v = v.strip()
        if v in ("", None):
            out[k] = None
            continue
        if not isinstance(v, (str, int, float)) or isinstance(v, bool):
            raise HTTPException(422, f"{f['label']} has an invalid value.")
        if len(str(v)) > 20000:
            raise HTTPException(422, f"{f['label']} exceeds 20,000 characters.")
        if f["type"] == "select" and v not in f["choices"]:
            raise HTTPException(422, f"Choose a valid {f['label'].lower()}.")
        if f["type"] in ("date", "datetime-local"):
            try:
                (date.fromisoformat if f["type"] == "date" else datetime.fromisoformat)(
                    str(v)
                )
            except ValueError:
                raise HTTPException(422, f"{f['label']} is not a valid date.")
        if f["type"] == "number":
            try:
                num = int(v)
                if float(v) != num or not f.get("min", 1) <= num <= f.get("max", 10):
                    raise ValueError()
                v = num
            except (ValueError, TypeError, OverflowError):
                raise HTTPException(
                    422, f"{f['label']} must be an integer between 1 and 10."
                )
        out[k] = v
    if creating:
        for k, f in allowed.items():
            if f["required"] and out.get(k) in (None, ""):
                raise HTTPException(422, f"{f['label']} is required.")
    if out.get("title") and len(out["title"]) > 200:
        raise HTTPException(422, "Title must be 200 characters or fewer.")
    if (
        out.get("reported_date")
        and date.fromisoformat(out["reported_date"]) > date.today()
    ):
        raise HTTPException(422, "Date discovered cannot be in the future.")
    if (
        out.get("due_date")
        and out.get("reported_date")
        and out["due_date"] < out["reported_date"]
    ):
        raise HTTPException(422, "Target date must not precede discovery.")
    if (
        out.get("occurred_at")
        and datetime.fromisoformat(out["occurred_at"]).date() > date.today()
    ):
        raise HTTPException(422, "Occurrence date cannot be in the future.")
    return out


async def validate_links(db, module, values):
    for f in SCHEMAS[module]["fields"]:
        if f["type"] == "reference" and values.get(f["key"]):
            ref = await get_record(db, f["reference"], values[f["key"]])
            values[f["key"]] = ref.id
    if values.get("event_id"):
        event = await get_record(db, "events", values["event_id"])
        for key, ref_module in [
            ("investigation_id", "investigations"),
            ("rca_id", "rcas"),
        ]:
            if values.get(key):
                ref = await get_record(db, ref_module, values[key])
                ctx = await context(db, ref_module, ref.id)
                linked = getattr(ref, "event_id", None) or (
                    (ctx.details if ctx else {}).get("event_id")
                )
                if linked and linked != event.id:
                    raise HTTPException(
                        422, "Linked records must belong to the same quality event."
                    )
        if event.status == "Closed":
            raise HTTPException(
                409,
                "This quality event is closed; create a new related event for further work.",
            )


async def serialize(db, module, obj, ctx=None):
    _, number, due, _ = config(module)
    if ctx is None:
        ctx = await context(db, module, obj.id)
    raw = jsonable_encoder(obj)
    keys = {f["key"] for f in SCHEMAS[module]["fields"]} | {"_original_due_date"}
    values = {
        **raw,
        **{k: v for k, v in (ctx.details if ctx else {}).items() if k in keys},
    }
    if module == "effectiveness":
        values["recurrence_observed"] = (
            "Yes" if getattr(obj, "recurrence_observed", False) else "No"
        )
    if module == "rcas":
        for key, value in (getattr(obj, "five_whys_data", None) or {}).items():
            values.setdefault(key, value)
        for key, value in (getattr(obj, "fishbone_data", None) or {}).items():
            values.setdefault(
                "fishbone_" + key,
                "\n".join(value) if isinstance(value, list) else value,
            )
    values["owner"] = (
        getattr(obj, "owner", None)
        or getattr(obj, "lead_investigator", None)
        or getattr(obj, "lead_analyst", None)
        or getattr(obj, "evaluator", None)
        or values.get("owner")
        or obj.created_by
    )
    if due:
        values["due_date"] = str(getattr(obj, due))
    title = (
        getattr(obj, "title", None)
        or f"{getattr(obj,'product_name','')} · {getattr(obj,'cqa_name','')}"
    )
    due_date = getattr(obj, due) if due else None
    return dict(
        id=obj.id,
        number=getattr(obj, number),
        title=title,
        status=obj.status,
        owner=values["owner"],
        due_date=str(due_date) if due_date else None,
        is_overdue=bool(
            due_date and due_date < date.today() and obj.status not in CLOSED
        ),
        version=ctx.version if ctx else 1,
        values=values,
        created_at=raw.get("created_at"),
        updated_at=raw.get("updated_at"),
    )


async def audit(db, user, module, obj, action, reason, before=None, after=None):
    await log_audit_event(
        db,
        action,
        module,
        getattr(obj, config(module)[1]),
        user.username,
        user.role,
        reason,
        before_state=jsonable_encoder(before),
        after_state=jsonable_encoder(after),
    )


async def create_record(db, module, values, user):
    authorize_module(user, module)
    values = validate_values(module, values)
    await validate_links(db, module, values)
    model, num, due, prefix = config(module)
    today = date.today()
    number = f"{prefix}-{today.year}-{secrets.token_hex(8).upper()}"
    # Model columns hold shared business data; context retains additional FRS fields.
    kwargs = {num: number, "created_by": user.username}
    for c in model.__table__.columns:
        if c.name in values and values[c.name] is not None:
            v = values[c.name]
            if isinstance(c.type, Date):
                v = date.fromisoformat(v)
            kwargs[c.name] = v
    if due and module != "extensions":
        kwargs[due] = date.fromisoformat(values["due_date"])
    if hasattr(model, "original_due_date"):
        kwargs["original_due_date"] = kwargs.get(due, today)
    kwargs["status"] = SCHEMAS[module]["states"][0]
    if module == "events":
        kwargs["site_name"] = values.get("site_name") or "Not recorded"
        kwargs["source"] = values.get("source") or "Not recorded"
        kwargs["reported_date"] = date.fromisoformat(values["reported_date"])
    if module == "investigations":
        kwargs.update(
            assigned_date=today,
            lead_investigator=values["owner"],
            lot_disposition="Quarantine",
        )
    if module == "rcas":
        kwargs.update(
            lead_analyst=values["owner"],
            five_whys_data={
                f"why_{n}": values.get(f"why_{n}", "") for n in range(1, 6)
            },
            fishbone_data={
                k: values.get(f"fishbone_{k}", "").splitlines()
                for k in [
                    "man",
                    "machine",
                    "method",
                    "material",
                    "measurement",
                    "milieu",
                ]
            },
        )
    if module == "changes":
        kwargs.update(
            proposed_date=today,
            initiator=user.username,
            linked_event_id=values.get("event_id"),
        )
    if module == "qbd":
        if not values.get("product_name"):
            raise HTTPException(422, "Product is required.")
        kwargs["rpn_score"] = (
            values["severity_score"]
            * values["occurrence_score"]
            * values["detection_score"]
        )
    if module == "effectiveness":
        cap = await get_record(db, "capas", values["capa_id"])
        kwargs.update(
            capa_no=cap.capa_no,
            evaluator=values["owner"],
            recurrence_observed=values.get("recurrence_observed") == "Yes",
        )
    if module == "extensions":
        target_module = values["record_module"]
        authorize_module(user, target_module)
        target = await get_record(db, target_module, values["record_id"], True)
        if target.status in CLOSED:
            raise HTTPException(409, "Completed records do not need extensions.")
        target_due = getattr(target, config(target_module)[2])
        proposed = date.fromisoformat(values["requested_due_date"])
        if proposed <= target_due:
            raise HTTPException(
                422, "Proposed date must be later than the current approved due date."
            )
        pending = (
            (
                await db.execute(
                    select(ExtensionRequest).where(
                        ExtensionRequest.record_id == target.id,
                        ExtensionRequest.status == "PENDING",
                    )
                )
            )
            .scalars()
            .first()
        )
        if pending:
            raise HTTPException(409, "An extension is already pending for this record.")
        target_ctx = await context(db, target_module, target.id)
        original = (
            getattr(target, "original_due_date", None)
            or ((target_ctx.details if target_ctx else {}).get("_original_due_date"))
            or target_due
        )
        if isinstance(original, str):
            original = date.fromisoformat(original)
        kwargs.update(
            record_type=target_module,
            record_id=target.id,
            record_no=getattr(target, config(target_module)[1]),
            original_due_date=original,
            current_due_date=target_due,
            requested_due_date=proposed,
            extension_days=(proposed - target_due).days,
            requested_by=user.username,
        )
    obj = model(**kwargs)
    db.add(obj)
    await db.flush()
    values["_original_due_date"] = (
        str(kwargs.get("original_due_date", kwargs.get(due, ""))) if due else None
    )
    ctx = RecordContext(
        module=module,
        record_id=obj.id,
        details=values,
        version=1,
        created_by=user.username,
    )
    db.add(ctx)
    if values.get("event_id"):
        ev = await get_record(db, "events", values["event_id"], True)
        link = {
            "deviations": "linked_deviation_id",
            "investigations": "linked_investigation_id",
            "rcas": "linked_rca_id",
            "capas": "linked_capa_id",
            "changes": "linked_change_id",
        }.get(module)
        if link:
            setattr(ev, link, obj.id)
    if module == "capas" and values.get("rca_id"):
        rca = await get_record(db, "rcas", values["rca_id"])
        rca.linked_capa_id = obj.id
    if module == "capas":
        db.add(
            EffectivenessCheck(
                check_no=f"EFF-{today.year}-{secrets.token_hex(8).upper()}",
                capa_id=obj.id,
                capa_no=obj.capa_no,
                title=f"Effectiveness verification: {obj.title}",
                scheduled_date=date.fromisoformat(values["verification_due_date"]),
                criteria=values["effectiveness_check"],
                check_method="Review against approved acceptance criteria",
                evaluator=values["owner"],
                created_by=user.username,
            )
        )
    await audit(
        db,
        user,
        module,
        obj,
        "CREATE_RECORD",
        "Record created with original report retained.",
        after=values,
    )
    if module == "extensions":
        await submit_review(db, module, obj, ctx, user, "Due date extension requested")
    await db.commit()
    await db.refresh(obj)
    return await serialize(db, module, obj, ctx)


async def update_record(db, module, record_id, values, version, reason, user):
    authorize_module(user, module)
    obj = await get_record(db, module, record_id, True)
    ctx = await context(db, module, obj.id)
    if obj.status in {
        "Approved",
        "Closed",
        "Effective",
        "Ineffective",
        "Under Review",
        "Under QA Review",
        "PENDING",
        "APPROVED",
        "REJECTED",
    }:
        raise HTTPException(
            409,
            "Reviewed, submitted, or completed records are locked. Return the record for correction before editing.",
        )
    current = await serialize(db, module, obj, ctx)
    if version != current["version"]:
        raise HTTPException(409, "This record changed. Reload it before saving.")
    changes = validate_values(module, values, False)
    merged = {**current["values"], **changes}
    validate_values(module, merged)
    await validate_links(db, module, merged)
    for f in SCHEMAS[module]["fields"]:
        if (
            (
                f.get("immutable")
                or f["key"]
                in {
                    "event_id",
                    "investigation_id",
                    "rca_id",
                    "deviation_id",
                    "capa_id",
                    "linked_capa_id",
                    "reported_date",
                }
            )
            and changes.get(f["key"]) != current["values"].get(f["key"])
            and f["key"] in changes
        ):
            raise HTTPException(
                422,
                f"{f['label']} is retained as original information and cannot be overwritten.",
            )
    if "due_date" in changes and changes["due_date"] != current["due_date"]:
        raise HTTPException(422, "Use an approved extension to change the target date.")
    if (
        module == "capas"
        and changes.get("verification_due_date")
        != current["values"].get("verification_due_date")
        and "verification_due_date" in changes
    ):
        raise HTTPException(
            422, "Effectiveness date changes require a new reviewed check."
        )
    if not reason.strip():
        raise HTTPException(422, "Explain why this record is changing.")
    for c in obj.__table__.columns:
        if c.name in changes and changes[c.name] is not None:
            v = changes[c.name]
            if isinstance(c.type, Date):
                v = date.fromisoformat(v)
            if c.name == "recurrence_observed":
                v = v == "Yes"
            setattr(obj, c.name, v)
    if hasattr(obj, "lead_investigator"):
        obj.lead_investigator = merged["owner"]
    if hasattr(obj, "lead_analyst"):
        obj.lead_analyst = merged["owner"]
    if hasattr(obj, "evaluator"):
        obj.evaluator = merged["owner"]
    if module == "rcas":
        obj.five_whys_data = {
            f"why_{n}": merged.get(f"why_{n}", "") for n in range(1, 6)
        }
        obj.fishbone_data = {
            k: merged.get(f"fishbone_{k}", "").splitlines()
            for k in ["man", "machine", "method", "material", "measurement", "milieu"]
        }
    if module == "qbd":
        obj.rpn_score = (
            merged["severity_score"]
            * merged["occurrence_score"]
            * merged["detection_score"]
        )
    retained = {
        k: v
        for k, v in merged.items()
        if k in {f["key"] for f in SCHEMAS[module]["fields"]} | {"_original_due_date"}
    }
    if ctx:
        ctx.details = retained
        ctx.version += 1
    else:
        ctx = RecordContext(
            module=module, record_id=obj.id, version=2, details=retained
        )
        db.add(ctx)
    obj.updated_at = datetime.now(timezone.utc)
    await audit(
        db,
        user,
        module,
        obj,
        "UPDATE_RECORD",
        reason,
        before=current["values"],
        after=merged,
    )
    await db.commit()
    await db.refresh(obj)
    return await serialize(db, module, obj, ctx)


async def review_snapshot(db, module, obj, values):
    snapshot = {f["key"]: values.get(f["key"]) for f in SCHEMAS[module]["fields"]}
    evidence = (
        (
            await db.execute(
                select(RecordEvidence)
                .where(
                    RecordEvidence.module == module, RecordEvidence.record_id == obj.id
                )
                .order_by(RecordEvidence.id)
            )
        )
        .scalars()
        .all()
    )
    snapshot["_evidence"] = [
        {
            "id": e.id,
            "filename": e.filename,
            "sha256": e.sha256,
            "description": e.description,
        }
        for e in evidence
    ]
    return jsonable_encoder(snapshot)


async def submit_review(db, module, obj, ctx, user, reason):
    existing = (
        (
            await db.execute(
                select(RecordReview).where(
                    RecordReview.module == module,
                    RecordReview.record_id == obj.id,
                    RecordReview.status == "PENDING",
                )
            )
        )
        .scalars()
        .first()
    )
    if existing:
        raise HTTPException(409, "This record already has a pending review.")
    serialized = await serialize(db, module, obj, ctx)
    values = serialized["values"]
    if module != "extensions":
        validate_values(module, values)
        if module in {"investigations", "rcas", "capas", "changes"}:
            required = {
                "investigations": [
                    "findings_summary",
                    "evidence_summary",
                    "impact_assessment",
                ],
                "rcas": ["evidence_summary", "contradicting_evidence"],
                "capas": ["completion_evidence"],
                "changes": [
                    "risk_assessment",
                    "validation_requirements",
                    "implementation_plan",
                ],
            }[module]
            for key in required:
                if not values.get(key):
                    raise HTTPException(
                        422,
                        f"Complete {key.replace('_',' ')} before submitting for review.",
                    )
        if module == "rcas":
            keys = (
                [f"why_{n}" for n in range(1, 6)]
                if values.get("methodology") == "5-Whys"
                else [
                    f"fishbone_{k}"
                    for k in [
                        "man",
                        "machine",
                        "method",
                        "material",
                        "measurement",
                        "milieu",
                    ]
                ]
            )
            if not all(values.get(k) for k in keys):
                raise HTTPException(
                    422,
                    "Complete the selected RCA method before submitting for review.",
                )
    snapshot = await review_snapshot(db, module, obj, values)
    digest = hashlib.sha256(json.dumps(snapshot, sort_keys=True).encode()).hexdigest()
    db.add(
        RecordReview(
            module=module,
            record_id=obj.id,
            record_no=serialized["number"],
            record_version=serialized["version"],
            snapshot=snapshot,
            content_hash=digest,
            requested_by=user.username,
        )
    )
    obj.status = (
        "PENDING"
        if module == "extensions"
        else ("Under QA Review" if module == "investigations" else "Under Review")
    )
    await audit(
        db,
        user,
        module,
        obj,
        "SUBMIT_FOR_REVIEW",
        reason,
        after={"version": serialized["version"], "content_hash": digest},
    )


TRANSITIONS = {
    "events": {
        "Triage": ["Open"],
        "Open": ["Under Investigation"],
        "Under Investigation": ["CAPA In Progress"],
        "CAPA In Progress": ["Pending Effectiveness"],
        "Approved": ["Closed"],
    },
    "deviations": {
        "Open": ["Under Investigation"],
        "Under Investigation": ["CAPA Pending"],
        "Approved": ["Closed"],
    },
    "investigations": {"Assigned": ["In Progress"], "Approved": ["Closed"]},
    "rcas": {"Approved": ["Closed"]},
    "capas": {
        "Open": ["In Progress"],
        "In Progress": ["Effectiveness Verification"],
        "Approved": ["Closed"],
    },
    "changes": {
        "Initiated": ["Impact Assessment"],
        "Approved": ["In Implementation", "Closed"],
        "In Implementation": ["Verification"],
        "Verification": ["Closed"],
    },
    "qbd": {},
    "extensions": {},
    "effectiveness": {
        "Scheduled": ["In Progress"],
        "In Progress": ["Effective", "Ineffective"],
    },
}


async def transition(
    db, module, record_id, new_status, reason, user, password=None, version=None
):
    authorize_module(user, module)
    obj = await get_record(db, module, record_id, True)
    ctx = await context(db, module, obj.id)
    before = obj.status
    if version is not None and version != (ctx.version if ctx else 1):
        raise HTTPException(409, "This record changed. Reload before continuing.")
    if not reason.strip():
        raise HTTPException(422, "A reason is required for every status change.")
    if new_status == "submit":
        if before in CLOSED | {
            "Approved",
            "Under Review",
            "Under QA Review",
            "PENDING",
        }:
            raise HTTPException(
                409, "This record cannot be submitted from its current status."
            )
        if module == "effectiveness":
            raise HTTPException(
                422, "Record an effectiveness outcome with verification evidence."
            )
        await submit_review(db, module, obj, ctx, user, reason)
    elif new_status == "reopen":
        authorize(user, True)
        reauth(user, password)
        pending_review = (
            (
                await db.execute(
                    select(RecordReview).where(
                        RecordReview.module == module,
                        RecordReview.record_id == obj.id,
                        RecordReview.status == "PENDING",
                    )
                )
            )
            .scalars()
            .first()
        )
        if (
            before not in {"Approved", "Under Review", "Under QA Review", "PENDING"}
            or pending_review
            or module == "extensions"
        ):
            raise HTTPException(
                409, "Only an approved record can be returned for correction."
            )
        obj.status = "Returned for Correction"
        if ctx:
            ctx.version += 1
        await audit(
            db,
            user,
            module,
            obj,
            "RETURN_FOR_CORRECTION",
            reason,
            before={"status": before},
            after={"status": obj.status},
        )
    else:
        allowed = TRANSITIONS.get(module, {}).get(before, [])
        if new_status not in allowed:
            raise HTTPException(
                409,
                f"Cannot move {before} to {new_status}. Submit for authorized review where required.",
            )
        if new_status in {"Closed", "Effective", "Ineffective"}:
            authorize(user, True)
            reauth(user, password)
            values = (await serialize(db, module, obj, ctx))["values"]
            if new_status == "Closed":
                await closure_check(db, module, obj, values)
            if module == "effectiveness":
                if not values.get("evidence_summary"):
                    raise HTTPException(
                        422, "Record verification evidence before an outcome."
                    )
                if new_status == "Effective" and values.get("recurrence_observed") in (
                    "Yes",
                    True,
                ):
                    raise HTTPException(
                        422, "A recurrence cannot be recorded as effective."
                    )
                if new_status == "Ineffective":
                    if not values.get("failure_reason"):
                        raise HTTPException(
                            422, "Explain the failed effectiveness result."
                        )
                    obj.follow_up_action_triggered = True
                    cap = CAPA(
                        capa_no=f"CAPA-{date.today().year}-{secrets.token_hex(8).upper()}",
                        title=f"Reassessment: {obj.capa_no}",
                        category="Corrective",
                        status="Open",
                        action_plan=f'Reassess root cause and actions: {values["failure_reason"]}',
                        owner=user.username,
                        due_date=date.today() + timedelta(days=30),
                        effectiveness_check="Define and approve enhanced verification criteria",
                        created_by=user.username,
                    )
                    db.add(cap)
                    await db.flush()
                    obj.follow_up_capa_id = cap.id
                    original_context = await context(db, "capas", obj.capa_id)
                    if original_context:
                        db.add(
                            RecordContext(
                                module="capas",
                                record_id=cap.id,
                                version=1,
                                details={
                                    "event_id": original_context.details.get(
                                        "event_id"
                                    ),
                                    "_original_due_date": str(cap.due_date),
                                },
                            )
                        )
                    await audit(
                        db,
                        user,
                        "capas",
                        cap,
                        "CREATE_FOLLOW_UP_CAPA",
                        reason,
                        after={"source_check": obj.id},
                    )
                obj.completed_date = date.today()
            if hasattr(obj, "closed_date"):
                obj.closed_date = date.today()
            if hasattr(obj, "actual_completion_date"):
                obj.actual_completion_date = date.today()
        obj.status = new_status
        if hasattr(obj, "is_overdue"):
            obj.is_overdue = (
                False
                if new_status in CLOSED
                else getattr(obj, config(module)[2]) < date.today()
            )
        await audit(
            db,
            user,
            module,
            obj,
            "TRANSITION_RECORD",
            reason,
            before={"status": before},
            after={"status": obj.status},
        )
    obj.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(obj)
    return await serialize(db, module, obj, ctx)


def reauth(user, password):
    from backend.app.api.auth import DEMO_USERS
    import hmac

    if not password or not hmac.compare_digest(
        str(password), DEMO_USERS[user.username]["password"]
    ):
        raise HTTPException(
            403, "Reauthentication failed. Enter your current password."
        )


async def closure_check(db, module, obj, values):
    if module not in {"effectiveness", "extensions"}:
        approved = (
            (
                await db.execute(
                    select(RecordReview)
                    .where(
                        RecordReview.module == module,
                        RecordReview.record_id == obj.id,
                        RecordReview.status == "APPROVED",
                    )
                    .order_by(RecordReview.reviewed_at.desc())
                )
            )
            .scalars()
            .first()
        )
        ctx = await context(db, module, obj.id)
        if not approved or approved.record_version != (ctx.version if ctx else 1):
            raise HTTPException(
                422,
                "An authorized approval of the current record version is required before closure.",
            )
    if module == "capas":
        checks = (
            (
                await db.execute(
                    select(EffectivenessCheck).where(
                        EffectivenessCheck.capa_id == obj.id,
                        EffectivenessCheck.is_deleted == False,
                    )
                )
            )
            .scalars()
            .all()
        )
        if (
            not values.get("completion_evidence")
            or not checks
            or any(c.status != "Effective" for c in checks)
        ):
            raise HTTPException(
                422,
                "CAPA closure requires implementation evidence and effective verification checks.",
            )
    if module == "changes" and not values.get("verification_evidence"):
        raise HTTPException(
            422, "Verify implementation and record evidence before closing the change."
        )
    if module == "events":
        if obj.event_type == "OOS":
            investigations = (
                (
                    await db.execute(
                        select(Investigation).where(
                            Investigation.event_id == obj.id,
                            Investigation.is_deleted == False,
                        )
                    )
                )
                .scalars()
                .all()
            )
            if not investigations or any(
                inv.status != "Closed" for inv in investigations
            ):
                raise HTTPException(
                    422,
                    "Close the required OOS investigation before closing this event. Software completion does not authorize batch release.",
                )
        # Query every related record, not just the latest pointer on the event.
        for mod in ["deviations", "investigations", "rcas", "capas", "changes"]:
            model = MODELS[mod][0]
            contexts = (
                (
                    await db.execute(
                        select(RecordContext).where(RecordContext.module == mod)
                    )
                )
                .scalars()
                .all()
            )
            ids = {c.record_id for c in contexts if c.details.get("event_id") == obj.id}
            direct = getattr(model, "event_id", None) or getattr(
                model, "linked_event_id", None
            )
            records = (
                (await db.execute(select(model).where(model.is_deleted == False)))
                .scalars()
                .all()
            )
            for rec in records:
                if (
                    rec.id in ids
                    or (direct is not None and getattr(rec, direct.key) == obj.id)
                ) and rec.status != "Closed":
                    raise HTTPException(
                        422, f"Complete the linked {mod} before closing this event."
                    )


async def decide_review(db, review_id, decision, meaning, password, user):
    authorize(user, True)
    reauth(user, password)
    if decision not in {"APPROVED", "REJECTED", "RETURNED"}:
        raise HTTPException(422, "Choose approve, reject, or return for correction.")
    if len(meaning.strip()) < 10:
        raise HTTPException(
            422, "Provide a meaningful review reason (at least 10 characters)."
        )
    review = (
        (
            await db.execute(
                select(RecordReview)
                .where(RecordReview.id == review_id)
                .with_for_update()
            )
        )
        .scalars()
        .first()
    )
    if not review:
        raise HTTPException(404, "Review not found")
    if review.status != "PENDING":
        raise HTTPException(409, "This review has already been decided.")
    if review.requested_by == user.username:
        raise HTTPException(403, "An independent reviewer must decide this submission.")
    obj = await get_record(db, review.module, review.record_id, True)
    ctx = await context(db, review.module, obj.id)
    if decision != "RETURNED" and review.record_version != (ctx.version if ctx else 1):
        raise HTTPException(409, "Record content changed; submit a new review.")
    values = (await serialize(db, review.module, obj, ctx))["values"]
    current_snapshot = await review_snapshot(db, review.module, obj, values)
    if (
        hashlib.sha256(
            json.dumps(current_snapshot, sort_keys=True).encode()
        ).hexdigest()
        != review.content_hash
        and decision != "RETURNED"
    ):
        raise HTTPException(
            409, "Record content changed after submission. Return it for a new review."
        )
    review.status = decision
    review.reviewed_by = user.username
    review.reviewed_at = datetime.now(timezone.utc)
    review.meaning = meaning.strip()
    if review.module == "extensions":
        obj.status = decision
        obj.reviewed_by = user.username
        obj.reviewed_at = review.reviewed_at
        obj.review_comments = meaning
        if decision == "APPROVED":
            target_module = (ctx.details if ctx else {}).get(
                "record_module", obj.record_type
            )
            target = await get_record(db, target_module, obj.record_id, True)
            due = config(target_module)[2]
            if getattr(target, due) != obj.current_due_date:
                raise HTTPException(
                    409,
                    "The approved deadline changed. Submit a new extension request.",
                )
            previous = str(getattr(target, due))
            setattr(target, due, obj.requested_due_date)
            if hasattr(target, "extension_count"):
                target.extension_count += 1
            target_ctx = await context(db, target_module, target.id)
            if target_ctx:
                target_ctx.details = {
                    **target_ctx.details,
                    "due_date": str(obj.requested_due_date),
                }
                target_ctx.version += 1
            if hasattr(target, "is_overdue"):
                target.is_overdue = obj.requested_due_date < date.today()
            await audit(
                db,
                user,
                target_module,
                target,
                "APPROVE_DUE_DATE_EXTENSION",
                meaning,
                before={"due_date": previous},
                after={
                    "due_date": str(obj.requested_due_date),
                    "original_due_date": str(obj.original_due_date),
                },
            )
    else:
        obj.status = "Approved" if decision == "APPROVED" else "Returned for Correction"
        if review.module == "rcas" and decision == "APPROVED":
            obj.approved_by = user.username
            obj.completed_date = date.today()
    await audit(
        db,
        user,
        review.module,
        obj,
        "REVIEW_" + decision,
        meaning,
        after={
            "review_id": review.id,
            "version": review.record_version,
            "content_hash": review.content_hash,
            "meaning": decision,
            "status": obj.status,
        },
    )
    await db.commit()
    return jsonable_encoder(review)


def reauth(user, password: str):
    from backend.app.api.auth import DEMO_USERS
    account = DEMO_USERS.get(getattr(user, "username", ""))
    if account and account.get("password") != password:
        raise HTTPException(status_code=403, detail="Invalid electronic signature password.")
    return True
