"""Authenticated QMS workspace: linked records, evidence, reviews and live reporting."""

import csv
import io
import hashlib
import json
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Literal
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from fastapi.responses import Response, FileResponse
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, CurrentUser
from backend.app.core.config import settings
from backend.app.models.workflow import RecordContext, RecordReview, RecordEvidence
from backend.app.models.audit import AuditLog
from backend.app.services import qms_workflow as wf

router = APIRouter(prefix="/qms/workspace", tags=["Connected QMS Workspace"], dependencies=[Depends(get_current_user)])


class RecordInput(BaseModel):
    values: dict[str, Any]
    version: int = Field(1, ge=1)
    reason: str = Field("", max_length=5000)


class TransitionInput(BaseModel):
    status: str
    reason: str = Field(min_length=1, max_length=5000)
    password: str | None = None
    version: int | None = Field(None, ge=1)


class DecisionInput(BaseModel):
    decision: Literal["APPROVED", "REJECTED", "RETURNED"]
    reason: str = Field(min_length=10, max_length=5000)
    password: str


@router.get("/config")
async def workspace_config(user: CurrentUser = Depends(get_current_user)):
    return dict(
        modules=wf.SCHEMAS,
        data_mode="demonstration" if settings.SEED_DEMO_DATA else "unseeded",
        can_edit=user.role in wf.WRITERS,
        can_review=user.role in wf.REVIEWERS,
        editable_modules=(
            list(wf.MODELS)
            if user.role in wf.REVIEWERS
            else sorted(wf.MODULE_PERMISSIONS.get(user.role, set()))
        ),
    )


async def all_records(db, module):
    model = wf.config(module)[0]
    objs = (
        (
            await db.execute(
                select(model)
                .where(model.is_deleted == False)
                .order_by(desc(model.created_at))
            )
        )
        .scalars()
        .all()
    )
    contexts = (
        (await db.execute(select(RecordContext).where(RecordContext.module == module)))
        .scalars()
        .all()
    )
    by_id = {c.record_id: c for c in contexts}
    # Avoid a per-record context query for legacy records.
    result = []
    for o in objs:
        c = by_id.get(o.id) or RecordContext(
            module=module, record_id=o.id, version=1, details={}
        )
        result.append(await wf.serialize(db, module, o, c))
    return result


def filter_records(
    records,
    search="",
    status="",
    date_from=None,
    date_to=None,
    event_type="",
    product="",
    batch="",
    severity="",
    department="",
    overdue=False,
):
    out = []
    for r in records:
        v = r["values"]
        reported = v.get("reported_date", r.get("created_at", "")) or ""
        if (
            search
            and search.casefold()
            not in " ".join(
                str(x)
                for x in [
                    r["number"],
                    r["title"],
                    r["owner"],
                    v.get("product_name"),
                    v.get("batch_no"),
                    v.get("department"),
                ]
            ).casefold()
        ):
            continue
        if status and r["status"] != status:
            continue
        if date_from and reported[:10] < str(date_from):
            continue
        if date_to and reported[:10] > str(date_to):
            continue
        if any(
            expected and v.get(key) != expected
            for key, expected in [
                ("event_type", event_type),
                ("product_name", product),
                ("batch_no", batch),
                ("severity", severity),
                ("department", department),
            ]
        ):
            continue
        if overdue and not r["is_overdue"]:
            continue
        out.append(r)
    return out


async def scoped_records(db, module, records, events):
    ids = {e["id"] for e in events}
    pointer = {
        "deviations": "linked_deviation_id",
        "investigations": "linked_investigation_id",
        "rcas": "linked_rca_id",
        "capas": "linked_capa_id",
        "changes": "linked_change_id",
    }.get(module)
    pointed = {e["values"].get(pointer) for e in events} if pointer else set()
    if module == "effectiveness":
        caps = await scoped_records(db, "capas", await all_records(db, "capas"), events)
        capa_ids = {c["id"] for c in caps}
        return [r for r in records if r["values"].get("capa_id") in capa_ids]
    return [
        r
        for r in records
        if r["values"].get("event_id") in ids
        or r["values"].get("linked_event_id") in ids
        or r["id"] in pointed
    ]


async def select_records(
    db,
    module,
    search,
    status,
    date_from,
    date_to,
    event_type,
    product,
    batch,
    severity,
    department,
    overdue,
    cohort=False,
    event_status="",
    open_only=False,
    pending_checks=False,
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Start date must not be after end date.")
    records = await all_records(db, module)
    if cohort and module != "events":
        events = filter_records(
            await all_records(db, "events"),
            status=event_status,
            date_from=date_from,
            date_to=date_to,
            event_type=event_type,
            product=product,
            batch=batch,
            severity=severity,
            department=department,
        )
        records = await scoped_records(db, module, records, events)
        records = filter_records(records, search, status, overdue=overdue)
    else:
        records = filter_records(
            records,
            search,
            status,
            date_from,
            date_to,
            event_type,
            product,
            batch,
            severity,
            department,
            overdue,
        )
    if open_only:
        records = [r for r in records if r["status"] not in wf.CLOSED]
    if pending_checks:
        records = [r for r in records if r["status"] in {"Scheduled", "In Progress"}]
    return records


@router.get("/reviews/export")
async def export_review_history(db: AsyncSession = Depends(get_db)):
    reviews = (
        (await db.execute(select(RecordReview).order_by(desc(RecordReview.created_at))))
        .scalars()
        .all()
    )
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(
        [
            "Record",
            "Version",
            "Decision",
            "Submitted by",
            "Reviewed by",
            "Review time UTC",
            "Signature meaning",
            "Content SHA-256",
            "Data mode",
        ]
    )

    def safe(v):
        value = str(v if v is not None else "")
        return (
            "'" + value if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value
        )

    for r in reviews:
        writer.writerow(
            [
                safe(v)
                for v in [
                    r.record_no,
                    r.record_version,
                    r.status,
                    r.requested_by,
                    r.reviewed_by,
                    r.reviewed_at,
                    r.meaning,
                    r.content_hash,
                    "demonstration" if settings.SEED_DEMO_DATA else "unseeded",
                ]
            ]
        )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="quality-approval-history.csv"'
        },
    )


@router.get("/reviews")
async def reviews(db: AsyncSession = Depends(get_db)):
    return (
        (await db.execute(select(RecordReview).order_by(desc(RecordReview.created_at))))
        .scalars()
        .all()
    )


@router.post("/reviews/{review_id}/decision")
async def review_decision(
    review_id: str,
    payload: DecisionInput,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await wf.decide_review(
        db, review_id, payload.decision, payload.reason, payload.password, user
    )


@router.get("/summary")
async def summary(
    date_from: date | None = None,
    date_to: date | None = None,
    event_type: str = "",
    status: str = "",
    product: str = "",
    batch: str = "",
    severity: str = "",
    department: str = "",
    db: AsyncSession = Depends(get_db),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Start date must not be after end date.")
    events = filter_records(
        await all_records(db, "events"),
        status=status,
        date_from=date_from,
        date_to=date_to,
        event_type=event_type,
        product=product,
        batch=batch,
        severity=severity,
        department=department,
    )
    filtered = bool(
        date_from
        or date_to
        or event_type
        or status
        or product
        or batch
        or severity
        or department
    )
    modules = {}
    for m in [
        "investigations",
        "rcas",
        "capas",
        "changes",
        "effectiveness",
        "deviations",
    ]:
        records = await all_records(db, m)
        modules[m] = (
            await scoped_records(db, m, records, events) if filtered else records
        )
    closed = [e for e in events if e["status"] == "Closed"]
    on_time = [
        e
        for e in closed
        if e["values"].get("closed_date")
        and e["values"]["closed_date"] <= e["due_date"]
    ]
    eff = [
        r
        for r in modules["effectiveness"]
        if r["status"] in {"Effective", "Ineffective"}
    ]
    by_type = {}
    by_severity = {}
    by_month = {}
    by_cause = {}
    for e in events:
        v = e["values"]
        by_type[v["event_type"]] = by_type.get(v["event_type"], 0) + 1
        by_severity[v["severity"]] = by_severity.get(v["severity"], 0) + 1
        month = v["reported_date"][:7]
        by_month.setdefault(month, dict(period=month, created=0, closed=0))[
            "created"
        ] += 1
        if v.get("closed_date"):
            cmonth = v["closed_date"][:7]
            by_month.setdefault(cmonth, dict(period=cmonth, created=0, closed=0))[
                "closed"
            ] += 1
    for r in modules["rcas"]:
        c = r["values"].get("primary_category", "Unclassified")
        by_cause[c] = by_cause.get(c, 0) + 1
    kpis = dict(
        total_events=len(events),
        open_events=sum(e["status"] != "Closed" for e in events),
        awaiting_review=sum(
            e["status"] in {"Under Review", "Under QA Review"} for e in events
        ),
        overdue_events=sum(e["is_overdue"] for e in events),
        on_time_closure_rate=(
            round(len(on_time) / len(closed) * 100, 1) if closed else None
        ),
        capa_effectiveness_rate=(
            round(sum(e["status"] == "Effective" for e in eff) / len(eff) * 100, 1)
            if eff
            else None
        ),
        pending_effectiveness_checks=sum(
            e["status"] not in {"Effective", "Ineffective"}
            for e in modules["effectiveness"]
        ),
    )
    for m in ["investigations", "capas", "changes"]:
        kpis["open_" + m] = sum(r["status"] not in wf.CLOSED for r in modules[m])
        kpis["overdue_" + m] = sum(r["is_overdue"] for r in modules[m])
    deadlines = sorted(
        [
            dict(r, module=m)
            for m, recs in [("events", events), *modules.items()]
            for r in recs
            if r["due_date"] and r["status"] not in wf.CLOSED
        ],
        key=lambda r: r["due_date"],
    )[:20]
    return dict(
        kpis=kpis,
        type_breakdown=by_type,
        severity_breakdown=by_severity,
        rca_breakdown=by_cause,
        monthly_trends=sorted(by_month.values(), key=lambda r: r["period"]),
        deadlines=deadlines,
        recent_events=events[:10],
        data_mode="demonstration" if settings.SEED_DEMO_DATA else "unseeded",
        calculation_rules={
            "on_time_closure_rate": "Closed events whose recorded closure date is on or before the current approved due date / all closed events. No closed events = not available.",
            "capa_effectiveness_rate": "Effective checks / (effective + ineffective checks). No completed checks = not available.",
            "overdue": "Due date before today (UTC), excluding completed records.",
            "filters": "Event filters apply to linked investigations, RCA, CAPA, changes and effectiveness checks; unlinked records are excluded when filters are active.",
        },
    )


@router.get("/{module}/export")
async def export(
    module: str,
    search: str = "",
    status: str = "",
    date_from: date | None = None,
    date_to: date | None = None,
    event_type: str = "",
    product: str = "",
    batch: str = "",
    severity: str = "",
    department: str = "",
    overdue: bool = False,
    cohort: bool = False,
    event_status: str = "",
    open_only: bool = False,
    pending_checks: bool = False,
    db: AsyncSession = Depends(get_db),
):
    rows = await select_records(
        db,
        module,
        search,
        status,
        date_from,
        date_to,
        event_type,
        product,
        batch,
        severity,
        department,
        overdue,
        cohort,
        event_status,
        open_only,
        pending_checks,
    )
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(
        [
            "Record ID",
            "Title",
            "Status",
            "Owner",
            "Due date",
            "Overdue",
            "Version",
            "Reporting context",
        ]
    )

    def safe(value):
        s = str(value if value is not None else "")
        return "'" + s if s.startswith(("=", "+", "-", "@", "\t", "\r")) else s

    context = json.dumps(
        dict(
            date_from=str(date_from or ""),
            date_to=str(date_to or ""),
            status=status,
            search=search,
            event_type=event_type,
            product=product,
            batch=batch,
            severity=severity,
            department=department,
            overdue=overdue,
            cohort=cohort,
            event_status=event_status,
            open_only=open_only,
            pending_checks=pending_checks,
            data_mode="demonstration" if settings.SEED_DEMO_DATA else "unseeded",
        )
    )
    for r in rows:
        w.writerow(
            [
                safe(r[k])
                for k in [
                    "number",
                    "title",
                    "status",
                    "owner",
                    "due_date",
                    "is_overdue",
                    "version",
                ]
            ]
            + [context]
        )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="qms-{module}-{date.today()}.csv"'
        },
    )


@router.get("/{module}")
async def list_records(
    module: str,
    search: str = "",
    status: str = "",
    date_from: date | None = None,
    date_to: date | None = None,
    event_type: str = "",
    product: str = "",
    batch: str = "",
    severity: str = "",
    department: str = "",
    overdue: bool = False,
    cohort: bool = False,
    event_status: str = "",
    open_only: bool = False,
    pending_checks: bool = False,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    records = await select_records(
        db,
        module,
        search,
        status,
        date_from,
        date_to,
        event_type,
        product,
        batch,
        severity,
        department,
        overdue,
        cohort,
        event_status,
        open_only,
        pending_checks,
    )
    return dict(
        items=records[(page - 1) * page_size : page * page_size],
        total=len(records),
        page=page,
        page_size=page_size,
        total_pages=(len(records) + page_size - 1) // page_size,
    )


@router.post("/{module}")
async def create(
    module: str,
    payload: RecordInput,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await wf.create_record(db, module, payload.values, user)


@router.get("/{module}/{record_id}")
async def detail(module: str, record_id: str, db: AsyncSession = Depends(get_db)):
    obj = await wf.get_record(db, module, record_id)
    record = await wf.serialize(db, module, obj)
    evidence = (
        (
            await db.execute(
                select(RecordEvidence).where(
                    RecordEvidence.module == module, RecordEvidence.record_id == obj.id
                )
            )
        )
        .scalars()
        .all()
    )
    history = (
        (
            await db.execute(
                select(AuditLog)
                .where(
                    AuditLog.entity_type == module,
                    AuditLog.entity_id == record["number"],
                )
                .order_by(desc(AuditLog.timestamp))
            )
        )
        .scalars()
        .all()
    )
    reviews = (
        (
            await db.execute(
                select(RecordReview)
                .where(RecordReview.module == module, RecordReview.record_id == obj.id)
                .order_by(desc(RecordReview.created_at))
            )
        )
        .scalars()
        .all()
    )
    linked = []
    event_id = (
        obj.id
        if module == "events"
        else record["values"].get("event_id") or record["values"].get("linked_event_id")
    )
    if event_id:
        if module != "events":
            try:
                linked.append(
                    dict(
                        await wf.serialize(
                            db, "events", await wf.get_record(db, "events", event_id)
                        ),
                        module="events",
                    )
                )
            except HTTPException:
                pass
        for m in ["deviations", "investigations", "rcas", "capas", "changes"]:
            linked.extend(
                dict(r, module=m)
                for r in await all_records(db, m)
                if r["id"] != obj.id
                and (
                    r["values"].get("event_id") == event_id
                    or r["values"].get("linked_event_id") == event_id
                )
            )
    return dict(
        record=record,
        evidence=[
            dict(
                id=e.id,
                filename=e.filename,
                sha256=e.sha256,
                size_bytes=e.size_bytes,
                description=e.description,
                uploaded_by=e.created_by,
            )
            for e in evidence
        ],
        history=history,
        reviews=reviews,
        linked=linked,
        transitions=wf.TRANSITIONS.get(module, {}).get(obj.status, []),
    )


@router.patch("/{module}/{record_id}")
async def update(
    module: str,
    record_id: str,
    payload: RecordInput,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await wf.update_record(
        db, module, record_id, payload.values, payload.version, payload.reason, user
    )


@router.post("/{module}/{record_id}/transition")
async def transition(
    module: str,
    record_id: str,
    payload: TransitionInput,
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await wf.transition(
        db,
        module,
        record_id,
        payload.status,
        payload.reason,
        user,
        payload.password,
        payload.version,
    )


@router.post("/{module}/{record_id}/evidence")
async def upload_evidence(
    module: str,
    record_id: str,
    file: UploadFile = File(...),
    description: str = Form(...),
    db: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    wf.authorize_module(user, module)
    obj = await wf.get_record(db, module, record_id, True)
    if obj.status in {
        "Approved",
        "Closed",
        "Under Review",
        "Under QA Review",
        "Effective",
        "Ineffective",
        "PENDING",
        "APPROVED",
        "REJECTED",
    }:
        raise HTTPException(409, "Evidence is locked during review and after approval.")
    name = (file.filename or "document").replace("\\", "/").split("/")[-1]
    if (
        not name
        or len(name) > 200
        or Path(name).suffix.lower()
        not in {".pdf", ".docx", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg"}
    ):
        raise HTTPException(
            422,
            "Upload a PDF, DOCX, XLSX, CSV, TXT, PNG, or JPEG file with a name under 200 characters.",
        )
    if len(description.strip()) < 5:
        raise HTTPException(422, "Describe what this evidence supports.")
    from backend.app.services.upload_validation import read_upload

    data = await read_upload(file)
    if not data or len(data) > 20 * 1024 * 1024:
        raise HTTPException(422, "Evidence must contain data and be 20 MB or smaller.")
    digest = hashlib.sha256(data).hexdigest()
    root = Path("backend/app/uploads/qms-evidence")
    root.mkdir(parents=True, exist_ok=True)
    path = root / digest
    if not path.exists():
        path.write_bytes(data)
    ev = RecordEvidence(
        module=module,
        record_id=obj.id,
        filename=name,
        sha256=digest,
        storage_path=str(path),
        size_bytes=len(data),
        description=description.strip(),
        created_by=user.username,
    )
    db.add(ev)
    ctx = await wf.context(db, module, obj.id)
    if ctx:
        ctx.version += 1
    else:
        db.add(RecordContext(module=module, record_id=obj.id, version=2, details={}))
    await wf.audit(
        db,
        user,
        module,
        obj,
        "ATTACH_EVIDENCE",
        description,
        after={"filename": name, "sha256": digest, "size_bytes": len(data)},
    )
    await db.commit()
    return dict(id=ev.id, filename=name, sha256=digest)


@router.get("/{module}/{record_id}/evidence/{evidence_id}")
async def download_evidence(
    module: str, record_id: str, evidence_id: str, db: AsyncSession = Depends(get_db)
):
    obj = await wf.get_record(db, module, record_id)
    ev = (
        (
            await db.execute(
                select(RecordEvidence).where(
                    RecordEvidence.id == evidence_id,
                    RecordEvidence.module == module,
                    RecordEvidence.record_id == obj.id,
                )
            )
        )
        .scalars()
        .first()
    )
    if not ev or not Path(ev.storage_path).is_file():
        raise HTTPException(404, "Evidence original is unavailable.")
    if hashlib.sha256(Path(ev.storage_path).read_bytes()).hexdigest() != ev.sha256:
        raise HTTPException(409, "Evidence integrity check failed.")
    return FileResponse(
        ev.storage_path, filename=ev.filename, media_type="application/octet-stream"
    )
