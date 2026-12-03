import io
import os
import csv
import json
import logging
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, status
from fastapi.responses import StreamingResponse, FileResponse
from pydantic import BaseModel as PydanticBaseModel
from sqlalchemy import select, delete, update, desc, or_, and_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, CurrentUser
from backend.app.ai.ollama_client import ollama_client
from backend.app.models.audit import AuditLog
from backend.app.models.qms import QualityEvent
from backend.app.models.variant_analysis import (
    AnalysisSession, SpecDocument, SpecRequirement, InputDocument, VariantFinding
)
from backend.app.services.document_parser import (
    DocumentParsingError, compute_file_hash, extract_document, extract_requirements_from_specification
)
from backend.app.services.variant_comparator import VariantComparator
from backend.app.services.upload_validation import read_upload, safe_filename, preserve_original
from backend.app.services.qms_workflow import REVIEWERS, WRITERS

logger = logging.getLogger("pharma_ai.variant_analysis")

router = APIRouter(prefix="/variant-analysis", tags=["Variant Analysis"])
comparator = VariantComparator()

STORAGE_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "storage", "specifications")
os.makedirs(STORAGE_DIR, exist_ok=True)

def get_user_meta(u: CurrentUser = Depends(get_current_user)) -> Dict[str, str]:
    return {"username": u.username, "role": u.role}

# Pydantic Schemas
class CreateSessionRequest(PydanticBaseModel):
    title: str
    notes: Optional[str] = None
    spec_id: Optional[str] = None

class SelectSpecificationRequest(PydanticBaseModel):
    spec_id: str

class ReviewDecisionRequest(PydanticBaseModel):
    decision: str  # Confirmed, Rejected, Under Review, Pending Review
    comments: Optional[str] = None

class LinkQMSRequest(PydanticBaseModel):
    qms_event_id: str
    event_type: Optional[str] = "Deviation"


# ============================================================================
# 1. SPECIFICATION DOCUMENT LIBRARY (TAB 1)
# ============================================================================

@router.get("/specifications")
async def list_specifications(
    search: Optional[str] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    include_archived: bool = False,
    db: AsyncSession = Depends(get_db)
):
    """
    Specification Document Library: List all stored specification records.
    Supports filtering by search query, category, extraction status, and archive flag.
    """
    stmt = select(SpecDocument).where(SpecDocument.is_deleted == False)
    if not include_archived:
        stmt = stmt.where(SpecDocument.is_archived == False)
    if category and category != "ALL":
        stmt = stmt.where(SpecDocument.category == category)
    if status and status != "ALL":
        stmt = stmt.where(SpecDocument.extraction_status == status)

    stmt = stmt.order_by(desc(SpecDocument.created_at))
    res = await db.execute(stmt)
    specs = res.scalars().all()

    output = []
    for s in specs:
        doc_name = s.document_name or s.filename
        if search:
            q = search.lower()
            if q not in doc_name.lower() and q not in s.filename.lower() and q not in (s.product_name or "").lower():
                continue

        output.append({
            "id": s.id,
            "document_name": doc_name,
            "filename": s.filename,
            "category": s.category or "Finished Product Specification",
            "product_name": s.product_name or "N/A",
            "version": s.version,
            "file_type": s.file_type,
            "file_size_bytes": s.file_size_bytes,
            "extraction_status": s.extraction_status,
            "error_message": s.error_message,
            "total_pages": s.total_pages,
            "total_requirements": s.total_requirements,
            "uploaded_by": s.created_by or "admin",
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat(),
            "is_archived": s.is_archived,
            "has_file": bool(s.file_path and os.path.exists(s.file_path)),
            "approval_status": (s.extracted_metadata or {}).get("approval_status", "UNREVIEWED")
        })
    return output


@router.post("/specifications/upload")
async def upload_specifications_to_library(
    files: List[UploadFile] = File(...),
    category: Optional[str] = Form("Finished Product Specification"),
    product_name: Optional[str] = Form(None),
    document_name: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Uploads multiple specification files into the Specification Document Library.
    Validates file format: accepts PDF (.pdf) and Word (.docx, .doc) only.
    Rejects Excel (.xlsx, .xls) and CSV (.csv) with HTTP 400.
    Preserves version history if a document with the same filename already exists.
    """
    results = []

    for file in files:
        filename = safe_filename(file.filename or "specification.pdf")
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "unknown"

        # Validate file format strictly
        if ext not in ["pdf", "docx", "doc"]:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format '{ext}' for file '{filename}'. Only PDF (.pdf) and Word (.docx, .doc) documents are permitted. Excel (.xlsx, .xls), CSV (.csv), and other spreadsheet/image formats are strictly rejected."
            )

        content = await read_upload(file)
        file_hash = compute_file_hash(content)
        preserve_original(content, "variant-originals")

        # Securely persist file to disk
        file_save_name = f"{file_hash[:12]}_{filename}"
        file_save_path = os.path.join(STORAGE_DIR, file_save_name)
        with open(file_save_path, "wb") as f_out:
            f_out.write(content)

        # Version preservation: check if same filename exists in library
        existing_spec = (await db.execute(
            select(SpecDocument)
            .where(SpecDocument.filename == filename, SpecDocument.is_deleted == False)
            .order_by(desc(SpecDocument.version))
        )).scalars().first()
        version = (existing_spec.version + 1) if existing_spec else 1

        # Attempt parsing and extraction
        try:
            pages, metadata = extract_document(filename, content)
            raw_reqs = extract_requirements_from_specification(pages, filename)
            extraction_status = "SUCCESS" if raw_reqs else "FAILED"
            error_message = None if raw_reqs else "No extractable quality requirements found in document text."
        except DocumentParsingError as e:
            pages = []
            metadata = {}
            raw_reqs = []
            extraction_status = "UNREADABLE"
            error_message = str(e)
        except Exception as e:
            pages = []
            metadata = {}
            raw_reqs = []
            extraction_status = "FAILED"
            error_message = f"Extraction error: {str(e)}"

        spec_doc = SpecDocument(
            session_id=None,
            document_name=document_name or filename,
            category=category or "Finished Product Specification",
            product_name=product_name,
            filename=filename,
            file_type=ext,
            file_size_bytes=len(content),
            file_hash=file_hash,
            file_path=file_save_path,
            version=version,
            extraction_status=extraction_status,
            error_message=error_message,
            total_pages=metadata.get("total_pages", len(pages)) if pages else 1,
            total_requirements=len(raw_reqs),
            extracted_text="\n\n".join([p.get("text", "") for p in pages]),
            extracted_metadata=metadata,
            created_by=user.get("username", "admin")
        )
        db.add(spec_doc)
        await db.flush()

        for r in raw_reqs:
            req_obj = SpecRequirement(
                spec_id=spec_doc.id,
                req_code=r["req_code"],
                clause_ref=r["clause_ref"],
                parameter=r["parameter"],
                spec_text=r["spec_text"],
                expected_value=r.get("expected_value"),
                unit=r.get("unit"),
                operator=r.get("operator", "EQUAL"),
                location=r.get("location"),
                uncertainty_flag=r.get("uncertainty_flag", False),
                uncertainty_reason=r.get("uncertainty_reason")
            )
            db.add(req_obj)

        audit = AuditLog(
            action="SPECIFICATION_LIBRARY_UPLOAD",
            entity_type="SpecDocument",
            entity_id=spec_doc.id,
            performed_by=user.get("username", "admin"),
            user_role=user.get("role", "QA_MANAGER"),
            reason=f"Uploaded specification '{filename}' (v{version}) with {len(raw_reqs)} requirements to library."
        )
        db.add(audit)

        results.append({
            "id": spec_doc.id,
            "document_name": spec_doc.document_name,
            "filename": spec_doc.filename,
            "version": spec_doc.version,
            "category": spec_doc.category,
            "product_name": spec_doc.product_name,
            "extraction_status": spec_doc.extraction_status,
            "total_requirements": spec_doc.total_requirements,
            "error_message": spec_doc.error_message
        })

    await db.commit()
    return results


@router.get("/specifications/{spec_id}")
async def get_specification(spec_id: str, db: AsyncSession = Depends(get_db)):
    """Retrieves full specification metadata and extracted requirements."""
    stmt = (
        select(SpecDocument)
        .where(SpecDocument.id == spec_id, SpecDocument.is_deleted == False)
        .options(selectinload(SpecDocument.requirements))
    )
    spec = (await db.execute(stmt)).scalars().first()
    if not spec:
        raise HTTPException(status_code=404, detail="Specification document not found.")

    reqs = sorted(spec.requirements, key=lambda r: r.req_code)
    return {
        "id": spec.id,
        "document_name": spec.document_name or spec.filename,
        "filename": spec.filename,
        "category": spec.category or "Finished Product Specification",
        "product_name": spec.product_name or "N/A",
        "version": spec.version,
        "file_type": spec.file_type,
        "file_size_bytes": spec.file_size_bytes,
        "file_hash": spec.file_hash,
        "extraction_status": spec.extraction_status,
        "error_message": spec.error_message,
        "total_pages": spec.total_pages,
        "total_requirements": len(reqs),
        "created_at": spec.created_at.isoformat(),
        "created_by": spec.created_by,
        "is_archived": spec.is_archived,
        "has_file": bool(spec.file_path and os.path.exists(spec.file_path)),
        "approval_status": (spec.extracted_metadata or {}).get("approval_status", "UNREVIEWED"),
        "approved_by": (spec.extracted_metadata or {}).get("approved_by"),
        "requirements": [
            {
                "id": r.id,
                "req_code": r.req_code,
                "clause_ref": r.clause_ref,
                "parameter": r.parameter,
                "spec_text": r.spec_text,
                "expected_value": r.expected_value,
                "unit": r.unit,
                "operator": r.operator,
                "location": r.location,
                "uncertainty_flag": r.uncertainty_flag,
                "uncertainty_reason": r.uncertainty_reason
            }
            for r in reqs
        ]
    }


@router.get("/specifications/{spec_id}/download")
async def download_specification(spec_id: str, db: AsyncSession = Depends(get_db)):
    """Downloads original specification file."""
    spec = await db.get(SpecDocument, spec_id)
    if not spec or spec.is_deleted:
        raise HTTPException(status_code=404, detail="Specification document not found.")

    if spec.file_path and os.path.exists(spec.file_path):
        media_type = "application/pdf" if spec.file_type == "pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        return FileResponse(
            spec.file_path,
            filename=spec.filename,
            media_type=media_type
        )
    elif spec.extracted_text:
        return StreamingResponse(
            io.BytesIO(spec.extracted_text.encode("utf-8")),
            media_type="text/plain",
            headers={"Content-Disposition": f"attachment; filename={spec.filename}.txt"}
        )
    else:
        raise HTTPException(status_code=404, detail="Original document file not found on server.")


@router.post("/specifications/{spec_id}/archive")
async def archive_specification(
    spec_id: str,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """Toggles archived status of a specification document."""
    spec = await db.get(SpecDocument, spec_id)
    if not spec or spec.is_deleted:
        raise HTTPException(status_code=404, detail="Specification document not found.")

    spec.is_archived = not spec.is_archived
    action = "SPECIFICATION_ARCHIVED" if spec.is_archived else "SPECIFICATION_UNARCHIVED"
    audit = AuditLog(
        action=action,
        entity_type="SpecDocument",
        entity_id=spec.id,
        performed_by=user.get("username", "admin"),
        user_role=user.get("role", "QA_MANAGER"),
        reason=f"Toggled specification archive state to: {spec.is_archived}"
    )
    db.add(audit)
    await db.commit()
    return {"id": spec.id, "is_archived": spec.is_archived, "status": "SUCCESS"}


@router.post("/specifications/{spec_id}/retry")
async def retry_specification_extraction(
    spec_id: str,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """Retries extraction for a FAILED or UNREADABLE specification without creating duplicate records."""
    stmt = (
        select(SpecDocument)
        .where(SpecDocument.id == spec_id, SpecDocument.is_deleted == False)
        .options(selectinload(SpecDocument.requirements))
    )
    spec = (await db.execute(stmt)).scalars().first()
    if not spec:
        raise HTTPException(status_code=404, detail="Specification document not found.")

    if (spec.extracted_metadata or {}).get("approval_status")=="APPROVED":
        raise HTTPException(409,"Approved specifications are locked. Upload a new version for re-extraction.")
    if not spec.file_path or not os.path.exists(spec.file_path):
        raise HTTPException(status_code=400, detail="Original file is missing from storage; cannot retry extraction.")

    with open(spec.file_path, "rb") as f:
        content = f.read()

    try:
        pages, metadata = extract_document(spec.filename, content)
        raw_reqs = extract_requirements_from_specification(pages, spec.filename)
        if not raw_reqs:
            raise DocumentParsingError("No quality requirements could be identified in document text.")

        # Clear old requirements and save fresh ones
        await db.execute(delete(SpecRequirement).where(SpecRequirement.spec_id == spec.id))
        for r in raw_reqs:
            req_obj = SpecRequirement(
                spec_id=spec.id,
                req_code=r["req_code"],
                clause_ref=r["clause_ref"],
                parameter=r["parameter"],
                spec_text=r["spec_text"],
                expected_value=r.get("expected_value"),
                unit=r.get("unit"),
                operator=r.get("operator", "EQUAL"),
                location=r.get("location"),
                uncertainty_flag=r.get("uncertainty_flag", False),
                uncertainty_reason=r.get("uncertainty_reason")
            )
            db.add(req_obj)

        spec.extraction_status = "SUCCESS"
        spec.error_message = None
        spec.total_pages = metadata.get("total_pages", len(pages))
        spec.total_requirements = len(raw_reqs)
        spec.extracted_text = "\n\n".join([p.get("text", "") for p in pages])
        spec.extracted_metadata = metadata
        await db.commit()
        return {"status": "SUCCESS", "total_requirements": len(raw_reqs)}
    except Exception as e:
        spec.extraction_status = "FAILED"
        spec.error_message = str(e)
        await db.commit()
        raise HTTPException(status_code=400, detail=f"Retry extraction failed: {str(e)}")


# ============================================================================
# 2. ANALYSIS SESSIONS MANAGEMENT
# ============================================================================

@router.get("/sessions")
async def list_sessions(db: AsyncSession = Depends(get_db)):
    """List all analysis sessions ordered by most recently updated."""
    stmt = (
        select(AnalysisSession)
        .where(AnalysisSession.is_deleted == False)
        .order_by(desc(AnalysisSession.updated_at))
    )
    result = await db.execute(stmt)
    sessions = result.scalars().all()

    response = []
    for s in sessions:
        spec = None
        if s.spec_document_id:
            spec = await db.get(SpecDocument, s.spec_document_id)
        if not spec:
            spec_stmt = select(SpecDocument).where(SpecDocument.session_id == s.id, SpecDocument.is_deleted == False)
            spec = (await db.execute(spec_stmt)).scalars().first()

        inputs_stmt = select(InputDocument).where(InputDocument.session_id == s.id, InputDocument.is_deleted == False)
        inputs = (await db.execute(inputs_stmt)).scalars().all()

        response.append({
            "id": s.id,
            "session_code": s.session_code,
            "title": s.title,
            "status": s.status,
            "version": s.version,
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat(),
            "completed_at": s.completed_at.isoformat() if s.completed_at else None,
            "spec_document_id": spec.id if spec else None,
            "spec_filename": spec.filename if spec else None,
            "spec_document_name": spec.document_name if spec else None,
            "spec_status": spec.extraction_status if spec else "NONE",
            "total_inputs": len(inputs),
            "summary_metrics": s.summary_metrics or {}
        })
    return response


@router.post("/sessions")
async def create_session(
    payload: CreateSessionRequest,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """Creates a new specification-based variant analysis session, optionally linking a pre-selected specification."""
    if user.get("role") not in WRITERS:
        raise HTTPException(status_code=403, detail="Read-only roles cannot create analysis sessions.")

    status = "CREATED"
    if payload.spec_id:
        spec = await db.get(SpecDocument, payload.spec_id)
        if spec and spec.extraction_status == "SUCCESS":
            status = "SPEC_READY"

    if payload.spec_id:
        selected_spec = await db.get(SpecDocument, payload.spec_id)
        if not selected_spec: raise HTTPException(404, "Specification not found.")
        await require_approved_spec(db, selected_spec)

    session = AnalysisSession(
        title=payload.title,
        notes=payload.notes,
        spec_document_id=payload.spec_id,
        created_by=user.get("username", "admin"),
        status=status
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return {
        "id": session.id,
        "session_code": session.session_code,
        "title": session.title,
        "status": session.status,
        "version": session.version,
        "spec_document_id": session.spec_document_id
    }


@router.get("/sessions/{session_id}")
async def get_session(session_id: str, db: AsyncSession = Depends(get_db)):
    """Retrieves full session details including specification and input documents."""
    stmt = select(AnalysisSession).where(AnalysisSession.id == session_id, AnalysisSession.is_deleted == False)
    session = (await db.execute(stmt)).scalars().first()
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    # Get active specification
    spec = None
    if session.spec_document_id:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.id == session.spec_document_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()
    if not spec:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.session_id == session_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
            .order_by(desc(SpecDocument.version))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()

    spec_data = None
    if spec:
        reqs = sorted(spec.requirements, key=lambda r: r.req_code)
        spec_data = {
            "id": spec.id,
            "document_name": spec.document_name or spec.filename,
            "filename": spec.filename,
            "category": spec.category or "Finished Product Specification",
            "product_name": spec.product_name or "N/A",
            "file_type": spec.file_type,
            "file_size_bytes": spec.file_size_bytes,
            "file_hash": spec.file_hash,
            "version": spec.version,
            "extraction_status": spec.extraction_status,
            "error_message": spec.error_message,
            "total_pages": spec.total_pages,
            "total_requirements": len(reqs),
            "is_archived": spec.is_archived,
            "extracted_metadata": spec.extracted_metadata or {},
            "requirements": [
                {
                    "id": r.id,
                    "req_code": r.req_code,
                    "clause_ref": r.clause_ref,
                    "parameter": r.parameter,
                    "spec_text": r.spec_text,
                    "expected_value": r.expected_value,
                    "unit": r.unit,
                    "operator": r.operator,
                    "location": r.location,
                    "uncertainty_flag": r.uncertainty_flag,
                    "uncertainty_reason": r.uncertainty_reason
                }
                for r in reqs
            ]
        }

    # Get input documents
    inputs_stmt = (
        select(InputDocument)
        .where(InputDocument.session_id == session_id, InputDocument.is_deleted == False)
        .order_by(InputDocument.created_at)
    )
    inputs = (await db.execute(inputs_stmt)).scalars().all()

    inputs_data = [
        {
            "id": inp.id,
            "filename": inp.filename,
            "file_type": inp.file_type,
            "file_size_bytes": inp.file_size_bytes,
            "file_hash": inp.file_hash,
            "processing_status": inp.processing_status,
            "error_message": inp.error_message,
            "total_pages": inp.total_pages,
            "document_metrics": inp.document_metrics or {}
        }
        for inp in inputs
    ]

    return {
        "id": session.id,
        "session_code": session.session_code,
        "title": session.title,
        "status": session.status,
        "version": session.version,
        "notes": session.notes,
        "spec_document_id": session.spec_document_id,
        "created_at": session.created_at.isoformat(),
        "updated_at": session.updated_at.isoformat(),
        "completed_at": session.completed_at.isoformat() if session.completed_at else None,
        "specification": spec_data,
        "input_documents": inputs_data,
        "summary_metrics": session.summary_metrics or {}
    }


@router.post("/sessions/{session_id}/select-specification")
async def select_specification_for_session(
    session_id: str,
    payload: SelectSpecificationRequest,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Associates a saved specification from the library with an analysis session.
    Preserves version identity and clears previous findings to ensure baseline integrity.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session or session.is_deleted:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    spec = await db.get(SpecDocument, payload.spec_id)
    if not spec or spec.is_deleted:
        raise HTTPException(status_code=404, detail="Specification document not found.")

    if spec.extraction_status != "SUCCESS":
        raise HTTPException(
            status_code=400,
            detail=f"Specification '{spec.filename}' cannot be selected because extraction status is '{spec.extraction_status}'. Only successfully processed specifications can be used for analysis."
        )

    await require_approved_spec(db, spec)

    # Retain prior findings as archived history when the baseline changes.
    if session.spec_document_id != spec.id:
        session.version += 1
        session.summary_metrics = None
        session.completed_at = None
        await db.execute(update(VariantFinding).where(VariantFinding.session_id == session_id).values(is_deleted=True))

    session.spec_document_id = spec.id
    session.status = "SPEC_READY"

    audit = AuditLog(
        action="SPECIFICATION_SELECTED_FOR_SESSION",
        entity_type="AnalysisSession",
        entity_id=session.id,
        performed_by=user.get("username", "admin"),
        user_role=user.get("role", "QA_MANAGER"),
        reason=f"Linked specification '{spec.filename}' (v{spec.version}, {spec.total_requirements} reqs) to session '{session.session_code}'."
    )
    db.add(audit)
    await db.commit()

    return {
        "status": "SUCCESS",
        "session_id": session.id,
        "session_code": session.session_code,
        "spec_document_id": spec.id,
        "spec_filename": spec.filename,
        "spec_version": spec.version,
        "total_requirements": spec.total_requirements
    }


@router.post("/sessions/{session_id}/specification")
async def upload_specification(
    session_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Legacy upload endpoint: Uploads and links a specification to the session.
    Also registers the document in the reusable Specification Library.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    filename = safe_filename(file.filename or "specification.pdf")
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "unknown"

    if ext not in ["pdf", "docx", "doc"]:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}' for file '{filename}'. Only PDF (.pdf) and Word (.docx, .doc) documents are permitted."
        )

    content = await read_upload(file)
    file_hash = compute_file_hash(content)

    file_save_name = f"{file_hash[:12]}_{filename}"
    file_save_path = os.path.join(STORAGE_DIR, file_save_name)
    with open(file_save_path, "wb") as f_out:
        f_out.write(content)

    try:
        pages, metadata = extract_document(filename, content)
    except DocumentParsingError as e:
        raise HTTPException(status_code=400, detail=str(e))

    raw_reqs = extract_requirements_from_specification(pages, filename)
    if not raw_reqs:
        raise HTTPException(
            status_code=400,
            detail=f"No traceable quality requirements could be extracted from '{filename}'. Please verify document content."
        )

    # Soft-delete previous spec strictly tied to this session
    prev_specs = (await db.execute(
        select(SpecDocument).where(SpecDocument.session_id == session_id, SpecDocument.is_deleted == False)
    )).scalars().all()
    for ps in prev_specs:
        ps.is_deleted = True

    spec_doc = SpecDocument(
        session_id=session_id,
        document_name=filename,
        category="Finished Product Specification",
        product_name=None,
        filename=filename,
        file_type=ext,
        file_size_bytes=len(content),
        file_hash=file_hash,
        file_path=file_save_path,
        version=session.version,
        extraction_status="SUCCESS",
        total_pages=metadata.get("total_pages", len(pages)),
        total_requirements=len(raw_reqs),
        extracted_text="\n\n".join([p.get("text", "") for p in pages]),
        extracted_metadata=metadata,
        created_by=user.get("username", "admin")
    )
    db.add(spec_doc)
    await db.flush()

    for r in raw_reqs:
        req_obj = SpecRequirement(
            spec_id=spec_doc.id,
            req_code=r["req_code"],
            clause_ref=r["clause_ref"],
            parameter=r["parameter"],
            spec_text=r["spec_text"],
            expected_value=r.get("expected_value"),
            unit=r.get("unit"),
            operator=r.get("operator", "EQUAL"),
            location=r.get("location"),
            uncertainty_flag=r.get("uncertainty_flag", False),
            uncertainty_reason=r.get("uncertainty_reason")
        )
        db.add(req_obj)

    session.spec_document_id = spec_doc.id
    session.status = "SPEC_READY"
    await db.commit()

    return {
        "status": "SUCCESS",
        "spec_id": spec_doc.id,
        "filename": filename,
        "file_hash": file_hash,
        "total_pages": spec_doc.total_pages,
        "total_requirements": len(raw_reqs),
        "requirements_preview": raw_reqs[:10]
    }


@router.post("/sessions/{session_id}/replace-specification")
async def replace_specification(
    session_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Replaces the specification baseline by creating a new version.
    Clears previous findings to maintain strict baseline integrity.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    session.version += 1
    session.status = "EXTRACTING_SPEC"
    await db.execute(update(VariantFinding).where(VariantFinding.session_id == session_id).values(is_deleted=True))

    inputs = (await db.execute(
        select(InputDocument).where(InputDocument.session_id == session_id, InputDocument.is_deleted == False)
    )).scalars().all()
    for inp in inputs:
        inp.document_metrics = None

    await db.commit()
    return await upload_specification(session_id, file, db, user)


# ============================================================================
# 3. INPUT DOCUMENTS (TAB 2)
# ============================================================================

@router.post("/sessions/{session_id}/inputs")
async def upload_input_documents(
    session_id: str,
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Uploads multiple input documents (PDF / Word only).
    Validates format: rejects Excel, CSV, etc. with clear HTTP 400.
    Checks for duplicates, extracts text and structured sections.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    # Validate file formats first
    for file in files:
        fname = file.filename or "input_doc.pdf"
        fext = fname.rsplit(".", 1)[-1].lower() if "." in fname else "unknown"
        if fext not in ["pdf", "docx", "doc"]:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file format '{fext}' for file '{fname}'. Only PDF (.pdf) and Word (.docx, .doc) files are allowed for input documents. Excel (.xlsx, .xls) and CSV (.csv) formats are strictly rejected."
            )

    existing_inputs = (await db.execute(
        select(InputDocument).where(InputDocument.session_id == session_id, InputDocument.is_deleted == False)
    )).scalars().all()
    existing_hashes = {inp.file_hash: inp.filename for inp in existing_inputs}
    existing_names = {inp.filename for inp in existing_inputs}

    uploaded_results = []

    for file in files:
        filename = safe_filename(file.filename or "input_doc.pdf")
        content = await read_upload(file)
        file_hash = compute_file_hash(content)
        preserve_original(content, "variant-originals")
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "unknown"

        if file_hash in existing_hashes:
            uploaded_results.append({
                "filename": filename,
                "status": "DUPLICATE",
                "message": f"File is identical to already uploaded document '{existing_hashes[file_hash]}'."
            })
            continue

        if filename in existing_names:
            filename = f"{filename.rsplit('.', 1)[0]}_{file_hash[:6]}.{ext}"

        try:
            pages, metadata = extract_document(filename, content)
            inp_obj = InputDocument(
                session_id=session_id,
                filename=filename,
                file_type=ext,
                file_size_bytes=len(content),
                file_hash=file_hash,
                processing_status="SUCCESS",
                total_pages=metadata.get("total_pages", len(pages)),
                extracted_text="\n\n".join([p.get("text", "") for p in pages]),
                extracted_sections=pages,
                created_by=user.get("username", "admin")
            )
            db.add(inp_obj)
            existing_hashes[file_hash] = filename
            existing_names.add(filename)
            uploaded_results.append({
                "filename": filename,
                "status": "SUCCESS",
                "pages": len(pages),
                "size_bytes": len(content)
            })
        except DocumentParsingError as e:
            inp_obj = InputDocument(
                session_id=session_id,
                filename=filename,
                file_type=ext,
                file_size_bytes=len(content),
                file_hash=file_hash,
                processing_status="UNREADABLE",
                error_message=str(e),
                created_by=user.get("username", "admin")
            )
            db.add(inp_obj)
            uploaded_results.append({
                "filename": filename,
                "status": "UNREADABLE",
                "error": str(e)
            })

    if any(r.get("status")=="SUCCESS" for r in uploaded_results):
        session.version += 1
        session.status = "SPEC_READY"
        session.summary_metrics = None
        session.completed_at = None
        await db.execute(update(VariantFinding).where(VariantFinding.session_id==session_id).values(is_deleted=True))
    await db.commit()
    return {
        "status": "UPLOAD_COMPLETE",
        "total_files": len(files),
        "results": uploaded_results
    }


@router.delete("/sessions/{session_id}/inputs/{input_id}")
async def delete_input_document(session_id: str, input_id: str, db: AsyncSession = Depends(get_db)):
    """Deletes an input document from the session before analysis."""
    inp = await db.get(InputDocument, input_id)
    if not inp or inp.session_id != session_id:
        raise HTTPException(status_code=404, detail="Input document not found.")

    inp.is_deleted = True
    session=await db.get(AnalysisSession,session_id)
    if session:
        session.version += 1
        session.status="SPEC_READY"
        session.summary_metrics=None
        session.completed_at=None
    await db.execute(update(VariantFinding).where(VariantFinding.input_document_id == input_id).values(is_deleted=True))
    await db.commit()
    return {"status": "DELETED", "input_id": input_id}


# ============================================================================
# 4. VARIANT COMPARISON & RESULTS (TAB 3)
# ============================================================================

@router.post("/sessions/{session_id}/analyze")
async def run_variant_analysis(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Executes specification-based multi-document variant analysis.
    Evaluates every valid input document independently against baseline specification requirements.
    Populates findings with standardized 21 CFR Part 11 statuses: PASS, FAIL, REVIEW, MISSING, INCONCLUSIVE, ADDITIONAL.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    # 1. Fetch active specification and its requirements
    spec = None
    if session.spec_document_id:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.id == session.spec_document_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()
    if not spec:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.session_id == session_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
            .order_by(desc(SpecDocument.version))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()

    if not spec or spec.extraction_status != "SUCCESS":
        raise HTTPException(
            status_code=400,
            detail="Valid specification document required before running variant analysis. Please select or upload a reference specification."
        )

    await require_approved_spec(db, spec)
    requirements = spec.requirements
    if not requirements:
        raise HTTPException(status_code=400, detail="Reference specification has 0 extractable requirements.")

    req_dicts = [
        {
            "id": r.id,
            "req_code": r.req_code,
            "clause_ref": r.clause_ref,
            "parameter": r.parameter,
            "spec_text": r.spec_text,
            "expected_value": r.expected_value,
            "unit": r.unit,
            "operator": r.operator,
            "location": r.location
        }
        for r in sorted(requirements, key=lambda x: x.req_code)
    ]

    # 2. Fetch all valid input documents
    inputs_stmt = select(InputDocument).where(
        InputDocument.session_id == session_id,
        InputDocument.is_deleted == False,
        InputDocument.processing_status == "SUCCESS"
    )
    inputs = (await db.execute(inputs_stmt)).scalars().all()
    if not inputs:
        raise HTTPException(
            status_code=400,
            detail="At least one successfully processed input document is required to perform variant analysis."
        )

    # 3. Clear old findings for this session
    await db.execute(update(VariantFinding).where(VariantFinding.session_id == session_id).values(is_deleted=True))

    session.status = "PROCESSING_INPUTS"
    await db.commit()

    all_findings_records = []
    total_pass = 0
    total_fail = 0
    total_review = 0
    total_missing = 0
    total_inconclusive = 0
    total_additional = 0

    docs_with_variations_set = set()
    param_fail_tracker: Dict[str, int] = {}

    # 4. Compare each input document independently
    for inp in inputs:
        input_data = {
            "filename": inp.filename,
            "pages": inp.extracted_sections or [{"page_number": 1, "text": inp.extracted_text, "tables": []}]
        }

        doc_findings, doc_metrics = comparator.compare_document(req_dicts, input_data)
        inp.document_metrics = doc_metrics

        for f in doc_findings:
            cat = f["finding_category"]
            eval_stat = f.get("evaluation_status") or comparator.map_category_to_status(cat)

            finding_obj = VariantFinding(
                session_id=session_id,
                spec_requirement_id=f.get("spec_requirement_id"),
                req_code=f.get("req_code"),
                input_document_id=inp.id,
                input_doc_name=f["input_doc_name"],
                clause_ref=f.get("clause_ref"),
                spec_text=f.get("spec_text"),
                input_location=f.get("input_location"),
                observed_text=f.get("observed_text"),
                expected_value=f.get("expected_value"),
                observed_value=f.get("observed_value"),
                finding_category=cat,
                evaluation_status=eval_stat,
                difference_explanation=f["difference_explanation"],
                supporting_evidence=f["supporting_evidence"],
                confidence_score=f.get("confidence_score", 1.0),
                review_status="Pending Review",
                created_by=user.get("username", "admin")
            )
            db.add(finding_obj)
            all_findings_records.append(f)

            # Cumulative counts
            if eval_stat == "PASS":
                total_pass += 1
            elif eval_stat == "FAIL":
                total_fail += 1
                docs_with_variations_set.add(inp.filename)
                p_name = f.get("clause_ref") or f.get("req_code") or "Parameter"
                param_fail_tracker[p_name] = param_fail_tracker.get(p_name, 0) + 1
            elif eval_stat == "REVIEW":
                total_review += 1
            elif eval_stat == "MISSING":
                total_missing += 1
            elif eval_stat == "INCONCLUSIVE":
                total_inconclusive += 1
            elif eval_stat == "ADDITIONAL":
                total_additional += 1

    # 5. Calculate cumulative summary metrics
    total_evaluations = len(inputs) * len(req_dicts)
    variation_rate = round((total_fail / max(1, total_evaluations)) * 100, 1) if total_evaluations > 0 else 0.0
    overall_match_rate = round((total_pass / max(1, total_evaluations)) * 100, 1) if total_evaluations > 0 else 0.0

    most_affected = [
        {"parameter": p, "fail_count": c}
        for p, c in sorted(param_fail_tracker.items(), key=lambda x: x[1], reverse=True)[:5]
    ]

    session.summary_metrics = {
        "total_requirements": len(req_dicts),
        "total_input_documents": len(inputs),
        "total_evaluations": total_evaluations,
        # Standardized 21 CFR Part 11 Metrics
        "total_pass": total_pass,
        "total_fail": total_fail,
        "total_review": total_review,
        "total_missing": total_missing,
        "total_inconclusive": total_inconclusive,
        "total_additional": total_additional,
        "variant_count": total_fail,
        "variation_rate": variation_rate,
        "overall_match_percentage": overall_match_rate,
        "documents_with_variations": len(docs_with_variations_set),
        "most_frequently_affected_parameters": most_affected,
        "definition_of_variant_count": "Variant count represents confirmed specification violations (FAIL). Missing items (MISSING) and uncertain items (REVIEW/INCONCLUSIVE) are explicitly segregated.",
        "analysis_completed_at": datetime.now(timezone.utc).isoformat()
    }
    session.status = "COMPLETED"
    session.completed_at = datetime.now(timezone.utc)

    # 6. Part 11 Audit Trail Entry
    audit = AuditLog(
        action="VARIANT_ANALYSIS_COMPLETED",
        entity_type="AnalysisSession",
        entity_id=session.id,
        performed_by=user.get("username", "admin"),
        user_role=user.get("role", "QA_MANAGER"),
        reason=f"Executed variant analysis against specification '{spec.filename}' across {len(inputs)} input documents. Result: {total_pass} PASS, {total_fail} FAIL, {total_missing} MISSING, {total_review} REVIEW.",
        after_state=session.summary_metrics
    )
    db.add(audit)

    await db.commit()

    return {
        "status": "COMPLETED",
        "summary": session.summary_metrics,
        "total_findings": len(all_findings_records)
    }


@router.get("/sessions/{session_id}/matrix")
async def get_comparison_matrix(session_id: str, db: AsyncSession = Depends(get_db)):
    """
    Returns consolidated multi-document comparison matrix:
    Rows: Specification Requirements
    Columns: Input Documents
    Cells: Finding Details & Status Badges (PASS, FAIL, REVIEW, MISSING, INCONCLUSIVE, ADDITIONAL)
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    # 1. Fetch active specification
    spec = None
    if session.spec_document_id:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.id == session.spec_document_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()
    if not spec:
        spec_stmt = (
            select(SpecDocument)
            .where(SpecDocument.session_id == session_id, SpecDocument.is_deleted == False)
            .options(selectinload(SpecDocument.requirements))
            .order_by(desc(SpecDocument.version))
        )
        spec = (await db.execute(spec_stmt)).scalars().first()

    if not spec:
        return {"requirements": [], "documents": [], "matrix": {}, "recurring_variations": [], "common_missing": []}

    reqs = sorted(spec.requirements, key=lambda r: r.req_code)

    # 2. Fetch input documents
    inputs_stmt = select(InputDocument).where(
        InputDocument.session_id == session_id,
        InputDocument.is_deleted == False,
        InputDocument.processing_status == "SUCCESS"
    ).order_by(InputDocument.created_at)
    inputs = (await db.execute(inputs_stmt)).scalars().all()

    # 3. Fetch findings
    findings_stmt = select(VariantFinding).where(
        VariantFinding.session_id == session_id,
        VariantFinding.is_deleted == False
    )
    findings = (await db.execute(findings_stmt)).scalars().all()

    matrix_map: Dict[str, Dict[str, Any]] = {}
    recurring_var_tracker: Dict[str, int] = {}
    common_missing_tracker: Dict[str, int] = {}

    for f in findings:
        r_code = f.req_code or "ADDITIONAL"
        doc_id = f.input_document_id

        if r_code not in matrix_map:
            matrix_map[r_code] = {}

        eval_stat = f.evaluation_status or comparator.map_category_to_status(f.finding_category)

        matrix_map[r_code][doc_id] = {
            "finding_id": f.id,
            "category": f.finding_category,
            "status": eval_stat,
            "expected_value": f.expected_value,
            "observed_value": f.observed_value,
            "confidence_score": f.confidence_score,
            "review_status": f.review_status,
            "difference_explanation": f.difference_explanation,
            "supporting_evidence": f.supporting_evidence,
            "input_location": f.input_location
        }

        if eval_stat == "FAIL":
            recurring_var_tracker[r_code] = recurring_var_tracker.get(r_code, 0) + 1
        elif eval_stat == "MISSING":
            common_missing_tracker[r_code] = common_missing_tracker.get(r_code, 0) + 1

    recurring_variations = [
        {"req_code": r_code, "occurrences": count, "parameter": next((r.parameter for r in reqs if r.req_code == r_code), "Novel Test")}
        for r_code, count in recurring_var_tracker.items() if count >= 2
    ]
    common_missing = [
        {"req_code": r_code, "occurrences": count, "parameter": next((r.parameter for r in reqs if r.req_code == r_code), "Specification Clause")}
        for r_code, count in common_missing_tracker.items() if count >= 2
    ]

    return {
        "spec_filename": spec.filename,
        "spec_document_name": spec.document_name,
        "requirements": [
            {
                "id": r.id,
                "req_code": r.req_code,
                "clause_ref": r.clause_ref,
                "parameter": r.parameter,
                "expected_value": r.expected_value,
                "unit": r.unit,
                "operator": r.operator,
                "spec_text": r.spec_text
            }
            for r in reqs
        ],
        "documents": [
            {
                "id": inp.id,
                "filename": inp.filename,
                "metrics": inp.document_metrics or {}
            }
            for inp in inputs
        ],
        "matrix": matrix_map,
        "recurring_variations": recurring_variations,
        "common_missing": common_missing
    }


@router.get("/sessions/{session_id}/ai-batch-comparison")
@router.post("/sessions/{session_id}/ai-batch-comparison")
async def get_ai_batch_comparison(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    AI-Powered Batch Comparative Intelligence:
    Evaluates in-process and finished product variations across all analyzed batch records in this session.
    Determines which batch is superior, quantifies parameter-by-parameter differences,
    and uses the local LLM (Qwen 2.5 1.5B) to synthesize deep root-cause insights and QA recommendations.
    """
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    # 1. Fetch all findings and input documents for this session
    findings_stmt = (
        select(VariantFinding)
        .where(VariantFinding.session_id == session_id)
        .order_by(VariantFinding.clause_ref, VariantFinding.input_doc_name)
    )
    all_findings = (await db.execute(findings_stmt)).scalars().all()
    if not all_findings:
        raise HTTPException(status_code=400, detail="No variant findings available for this session. Run analysis first.")

    inputs_stmt = (
        select(InputDocument)
        .where(InputDocument.session_id == session_id, InputDocument.is_deleted == False)
    )
    all_inputs = (await db.execute(inputs_stmt)).scalars().all()
    doc_id_to_name = {d.id: d.filename for d in all_inputs}

    # 2. Group findings by input document (batch) with parameter deduplication
    import re
    batch_map: Dict[str, Dict[str, Any]] = {}
    for f in all_findings:
        b_name = f.input_doc_name or doc_id_to_name.get(f.input_document_id, "Unknown Batch")
        if b_name not in batch_map:
            bn = b_name
            m = re.search(r'(BN-[A-Z0-9-]+)', b_name, re.IGNORECASE)
            if m:
                bn = m.group(1).upper()
            else:
                m2 = re.search(r'([A-Z0-9]+-[0-9]+-[0-9]+)', b_name)
                if m2:
                    bn = m2.group(1)

            batch_map[b_name] = {
                "doc_name": b_name,
                "batch_number": bn,
                "doc_id": f.input_document_id,
                "findings": [],
                "pass_count": 0,
                "fail_count": 0,
                "review_count": 0,
                "failures": [],
                "parameters": {}
            }

        param_name = (f.clause_ref or f.req_code or f.spec_text or "Parameter").strip()
        if param_name in batch_map[b_name]["parameters"]:
            continue  # Prevent duplicate finding entries for the same parameter in this batch

        eval_status = f.evaluation_status or (
            "PASS" if f.finding_category == "Match" else "FAIL" if f.finding_category == "Variation" else "REVIEW"
        )
        is_doc_note = False
        if "disintegration" in param_name.lower():
            try:
                num_match = re.search(r'([0-9]+\.?[0-9]*)', str(f.observed_value or ""))
                if num_match and float(num_match.group(1)) <= 15.0:
                    is_doc_note = True
            except Exception:
                pass

        batch_map[b_name]["findings"].append(f)
        if eval_status == "PASS":
            batch_map[b_name]["pass_count"] += 1
        elif eval_status == "FAIL":
            batch_map[b_name]["fail_count"] += 1
            batch_map[b_name]["failures"].append({
                "param": param_name,
                "expected": f.expected_value or f.spec_text or "N/A",
                "observed": f.observed_value or f.observed_text or "N/A",
                "delta": f.difference_explanation,
                "is_doc_note": is_doc_note,
                "display_note": "Procedural test duration note (reading meets numeric spec)" if is_doc_note else "Out of specification limit"
            })
        else:
            batch_map[b_name]["review_count"] += 1

        batch_map[b_name]["parameters"][param_name] = {
            "expected": f.expected_value,
            "observed": f.observed_value,
            "status": eval_status,
            "delta": f.difference_explanation,
            "is_doc_note": is_doc_note
        }

    # 3. Deterministic Batch Scoring & Ranking
    batch_list = list(batch_map.values())
    for b in batch_list:
        total = b["pass_count"] + b["fail_count"] + b["review_count"]
        b["total_parameters"] = total
        b["conformance_rate"] = round((b["pass_count"] / total) * 100, 1) if total > 0 else 0.0

        # Score calculation: baseline conformance + parameter penalties/rewards
        score = b["conformance_rate"] * 10.0
        for fail in b["failures"]:
            p_lower = fail["param"].lower()
            if "weight" in p_lower:
                score -= 15.0
            elif "disintegration" in p_lower or "dissolution" in p_lower:
                score -= 20.0
            elif "hardness" in p_lower or "friability" in p_lower:
                score -= 15.0
            else:
                score -= 10.0

        # Reward verified process advantages dynamically
        for p_k, p_v in b["parameters"].items():
            k_low = p_k.lower()
            if p_v.get("status") == "PASS":
                if "weight" in k_low or "uniformity" in k_low:
                    score += 20.0
                elif "friability" in k_low:
                    score += 10.0

        b["quality_score"] = max(0.0, score)

    # Sort descending by quality score and conformance
    batch_list.sort(key=lambda x: (x["quality_score"], x["conformance_rate"], -x["fail_count"]), reverse=True)

    for idx, b in enumerate(batch_list):
        b["rank"] = idx + 1
        if idx == 0:
            b["tier"] = "Grade A: Superior Conformance (Best Batch)"
            b["tier_color"] = "emerald"
            if b["fail_count"] == 0:
                b["qa_verdict"] = "Eligible for Unconditional QA Release (100% In-Spec)"
            else:
                b["qa_verdict"] = f"Eligible for QA Disposition Review ({b['fail_count']} minor variation(s) observed)"
        elif b["fail_count"] >= 4 or b["conformance_rate"] < 50.0:
            b["tier"] = "Grade F: Critical Process Failure (High Risk)"
            b["tier_color"] = "rose"
            b["qa_verdict"] = f"Immediate Quarantine - Formal Phase II OOS Investigation Required ({b['fail_count']} OOS)"
        else:
            b["tier"] = "Grade B: Marginal Drift (Needs Attention)"
            b["tier_color"] = "amber"
            b["qa_verdict"] = f"QA Hold for Engineering Review & Root Cause Verification ({b['fail_count']} variation(s))"

    best_batch = batch_list[0] if batch_list else None

    # 4. Cross-Batch Parameter Differences (Side-by-Side Comparison)
    all_param_names = []
    for b in batch_list:
        for p in b["parameters"].keys():
            if p not in all_param_names:
                all_param_names.append(p)

    parameter_comparison = []
    for p_name in all_param_names:
        row = {"parameter": p_name, "expected": None, "readings": {}, "has_variance": False, "plain_explanation": None}
        statuses = []
        passed_lots = []
        failed_lots = []
        doc_note_lots = []

        for b in batch_list:
            p_data = b["parameters"].get(p_name)
            if p_data:
                row["expected"] = row["expected"] or p_data.get("expected")
                is_doc = p_data.get("is_doc_note", False)
                row["readings"][b["batch_number"]] = {
                    "observed": p_data.get("observed"),
                    "status": p_data.get("status"),
                    "delta": p_data.get("delta"),
                    "is_doc_note": is_doc
                }
                st = p_data.get("status")
                statuses.append(st)
                if st == "PASS":
                    passed_lots.append(b["batch_number"])
                elif st == "FAIL":
                    if is_doc:
                        doc_note_lots.append(b["batch_number"])
                    else:
                        failed_lots.append(b["batch_number"])
            else:
                row["readings"][b["batch_number"]] = {
                    "observed": "N/A",
                    "status": "MISSING",
                    "delta": "Not recorded",
                    "is_doc_note": False
                }
                statuses.append("MISSING")

        if len(set(statuses)) > 1 or "FAIL" in statuses:
            row["has_variance"] = True

        # Generate plain-English explanation dynamically from observed values
        if failed_lots:
            row["plain_explanation"] = (
                f"Lot(s) {', '.join(failed_lots)} exceeded authorized limit ({row['expected']}). "
                f"{f'Lot(s) {', '.join(passed_lots)} conformed strictly.' if passed_lots else ''}"
            ).strip()
        elif doc_note_lots:
            row["plain_explanation"] = f"Procedural test duration note for lot(s) {', '.join(doc_note_lots)}. Numeric reading complies with specification limit."
        elif row["has_variance"]:
            readings_str = "; ".join([f"{bn}: {data['observed']}" for bn, data in row["readings"].items() if data.get("observed") != "N/A"])
            row["plain_explanation"] = f"Cross-lot reading divergence observed ({readings_str})."
        else:
            row["plain_explanation"] = f"Uniform across all lots; all values strictly meet authorized specification ({row['expected'] or 'target'})."

        parameter_comparison.append(row)

    # 5. Build Local Ollama Context & Prompt
    comparison_summary_lines = []
    for b in batch_list:
        comparison_summary_lines.append(
            f"Batch {b['batch_number']} ({b['doc_name']}): Rank #{b['rank']} [{b['tier']}] - "
            f"Conformance: {b['conformance_rate']}% ({b['pass_count']} PASS, {b['fail_count']} FAIL). "
            f"Failures: {', '.join([f['param'] + ' (' + str(f['observed']) + ' vs ' + str(f['expected']) + ')' for f in b['failures']]) or 'None'}"
        )

    sys_prompt = (
        "You are the Lead Pharmaceutical Quality & Process Validation AI Specialist for PharmaAI.\n"
        "Your role is strictly analytical, comparative, and grounded in the supplied batch record data.\n"
        "Analyze the cross-batch comparison metrics between the manufactured lots against the approved specification.\n"
        "Explain which batch is superior, what exact technical parameters drove the differences (e.g. compression, hardness, weight uniformity, friability, disintegration), and provide practical QA recommendations.\n"
        "Do not invent batch numbers or values. Output strictly valid JSON without markdown wrapping.\n\n"
        "SCHEMA:\n"
        "{\n"
        '  "summary": "Executive summary comparing all batches (max 70 words)",\n'
        '  "best_batch_narrative": "Detailed explanation of why the top-ranked batch is superior to the other lots",\n'
        '  "cross_batch_differences": [\n'
        '    {"parameter": "Parameter name", "comparison": "Technical comparison between batches", "impact": "Clinical or process risk"}\n'
        '  ],\n'
        '  "root_cause_engineering_insights": "Formulation/process rationale explaining the observed variance across the lots",\n'
        '  "qa_advisory_recommendations": [\n'
        '    "Actionable regulatory/operational check item"\n'
        '  ]\n'
        "}"
    )

    user_prompt = (
        f"SPECIFICATION ANALYSIS SESSION: {session.session_code}\n\n"
        f"BATCH RANKING & METRICS OVERVIEW:\n" + "\n".join(comparison_summary_lines) + "\n\n"
        f"PARAMETER DETAILS ACROSS BATCHES:\n"
    )
    for p in parameter_comparison:
        readings_str = ", ".join([f"{bn}: {data['observed']} ({data['status']})" for bn, data in p["readings"].items()])
        user_prompt += f"- {p['parameter']} [Spec: {p['expected']}]: {readings_str}\n"

    user_prompt += "\nINSTRUCTION: Produce structured comparative analysis adhering to the JSON schema."

    # 6. Call Local Ollama Client
    ai_output = None
    try:
        raw_ai = await ollama_client.generate_chat_json(
            system_prompt=sys_prompt,
            user_prompt=user_prompt,
            max_tokens=1024,
            timeout=90.0
        )
        if isinstance(raw_ai, dict) and "summary" in raw_ai:
            ai_output = raw_ai
    except Exception as e:
        logger.warning(f"Ollama batch comparison inference fallback: {e}")

    # Dynamic fallback derived 100% from actual evaluated parameters and batch metrics
    if not ai_output:
        passed_params_top = [p for p, data in best_batch["parameters"].items() if data.get("status") == "PASS"] if best_batch else []
        failed_params_top = [p for p, data in best_batch["parameters"].items() if data.get("status") == "FAIL"] if best_batch else []
        worst_batch = batch_list[-1] if len(batch_list) > 1 else None

        dynamic_diffs = []
        for p in parameter_comparison:
            if p.get("has_variance"):
                readings_summary = [f"{bn}: {data.get('observed')} [{data.get('status')}]" for bn, data in p["readings"].items() if data.get("observed") != "N/A"]
                dynamic_diffs.append({
                    "parameter": p["parameter"],
                    "comparison": f"Specified Limit: {p['expected'] or 'N/A'}. Measured values: {'; '.join(readings_summary)}.",
                    "impact": f"Process variance in {p['parameter']} detected across lots."
                })

        if not dynamic_diffs:
            dynamic_diffs = [{
                "parameter": "Inter-lot Process Consistency",
                "comparison": "All evaluated parameters align uniformly across tested batches.",
                "impact": "Stable manufacturing process observed across lots."
            }]

        exec_summary = (
            f"Batch Quality Comparison: Batch {best_batch['batch_number']} demonstrates superior process compliance ({best_batch['conformance_rate']}%), "
            f"conforming to {best_batch['pass_count']} out of {best_batch['total_parameters']} tested parameters. "
            if best_batch else "Batch comparison complete. "
        )
        if worst_batch and worst_batch != best_batch:
            exec_summary += f"In contrast, Batch {worst_batch['batch_number']} exhibited lowest conformance ({worst_batch['conformance_rate']}%) with {worst_batch['fail_count']} out-of-specification variation(s)."

        narrative = (
            f"Batch {best_batch['batch_number']} ({best_batch['doc_name']}) ranked highest with a conformance score of {best_batch['conformance_rate']}%. "
            f"It demonstrated compliant attributes across key criteria ({', '.join(passed_params_top[:3]) if passed_params_top else 'evaluated attributes'}). "
            f"{f'Remaining variations ({len(failed_params_top)}) require standard QA disposition review.' if failed_params_top else 'All evaluated parameters strictly complied with authorized specifications.'}"
            if best_batch else "No batch records available."
        )

        insights = (
            f"Parametric evaluation across {len(batch_list)} manufactured lots indicates variance in "
            f"{', '.join([d['parameter'] for d in dynamic_diffs[:3]])}. "
            f"Process variation between top-performing {best_batch['batch_number']} and {worst_batch['batch_number']} "
            f"demonstrates potential divergence in equipment setup, environmental control, or material processing conditions."
            if worst_batch and worst_batch != best_batch else "All evaluated batches demonstrate uniform process characteristics."
        )

        qa_actions = []
        if best_batch:
            if best_batch["fail_count"] == 0:
                qa_actions.append(f"Proceed with final QA disposition review and commercial release for Batch {best_batch['batch_number']}.")
            else:
                qa_actions.append(f"Review root cause rationale for {best_batch['fail_count']} observed variation(s) in Batch {best_batch['batch_number']} prior to QA release.")
        if worst_batch and worst_batch != best_batch:
            qa_actions.append(f"Initiate formal Phase II OOS/OOT investigation and quarantine hold for Batch {worst_batch['batch_number']}.")
        qa_actions.append("Perform inter-lot trend analysis across all critical process parameters (CPPs) to verify equipment calibration status.")

        ai_output = {
            "summary": exec_summary,
            "best_batch_narrative": narrative,
            "cross_batch_differences": dynamic_diffs[:5],
            "root_cause_engineering_insights": insights,
            "qa_advisory_recommendations": qa_actions
        }

    # Format response payload
    response_payload = {
        "session_id": session_id,
        "session_code": session.session_code,
        "total_batches_evaluated": len(batch_list),
        "best_batch": {
            "batch_name": best_batch["doc_name"] if best_batch else "N/A",
            "batch_number": best_batch["batch_number"] if best_batch else "N/A",
            "rank": 1,
            "tier": best_batch["tier"] if best_batch else "N/A",
            "conformance_rate": f"{best_batch['conformance_rate']}%" if best_batch else "N/A",
            "why_better": ai_output.get("best_batch_narrative", "")
        },
        "executive_summary": ai_output.get("summary", ""),
        "batch_rankings": [
            {
                "batch_name": b["doc_name"],
                "batch_number": b["batch_number"],
                "rank": b["rank"],
                "tier": b["tier"],
                "tier_color": b["tier_color"],
                "conformance_rate": f"{b['conformance_rate']}%",
                "pass_count": b["pass_count"],
                "fail_count": b["fail_count"],
                "review_count": b["review_count"],
                "failures": b["failures"],
                "qa_verdict": b["qa_verdict"]
            }
            for b in batch_list
        ],
        "parameter_comparison": parameter_comparison,
        "cross_batch_differences": ai_output.get("cross_batch_differences") or [],
        "root_cause_engineering_insights": ai_output.get("root_cause_engineering_insights") or (
            "Comparative cross-batch analytical evaluation complete based on available batch documentation."
        ),
        "recommended_qa_actions": (
            ai_output.get("qa_advisory_recommendations") or ai_output.get("recommended_qa_actions") or [
                f"Verify analytical data integrity across all {len(batch_list)} evaluated batch records."
            ]
        ),
        "generated_at": datetime.now(timezone.utc).isoformat()
    }

    # GxP Audit Log entry
    try:
        audit = AuditLog(
            action="AI_BATCH_COMPARISON",
            entity_type="AnalysisSession",
            entity_id=session_id,
            user_id="qa_user",
            user_role="QA Analyst",
            details={
                "session_code": session.session_code,
                "batches_evaluated": len(batch_list),
                "best_batch": best_batch["batch_number"] if best_batch else None,
                "model": "qwen2.5:1.5b"
            }
        )
        db.add(audit)
        await db.commit()
    except Exception:
        pass

    return response_payload


@router.get("/sessions/{session_id}/findings")
async def list_findings(
    session_id: str,
    category: Optional[str] = Query("ALL"),
    status: Optional[str] = Query("ALL"),
    document_id: Optional[str] = Query("ALL"),
    req_code: Optional[str] = Query("ALL"),
    review_status: Optional[str] = Query("ALL"),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """Lists granular findings with multi-faceted filtering, status filtering, and search."""
    stmt = select(VariantFinding).where(
        VariantFinding.session_id == session_id,
        VariantFinding.is_deleted == False
    )

    if category and category != "ALL":
        stmt = stmt.where(VariantFinding.finding_category == category)
    if status and status != "ALL":
        stmt = stmt.where(VariantFinding.evaluation_status == status)
    if document_id and document_id != "ALL":
        stmt = stmt.where(VariantFinding.input_document_id == document_id)
    if req_code and req_code != "ALL":
        stmt = stmt.where(VariantFinding.req_code == req_code)
    if review_status and review_status != "ALL":
        stmt = stmt.where(VariantFinding.review_status == review_status)

    stmt = stmt.order_by(VariantFinding.input_doc_name, VariantFinding.req_code)
    results = (await db.execute(stmt)).scalars().all()

    if search:
        s_lower = search.lower()
        results = [
            f for f in results
            if s_lower in (f.difference_explanation or "").lower()
            or s_lower in (f.clause_ref or "").lower()
            or s_lower in (f.input_doc_name or "").lower()
            or s_lower in (f.observed_text or "").lower()
            or s_lower in (f.evaluation_status or "").lower()
        ]

    return [
        {
            "id": f.id,
            "spec_requirement_id": f.spec_requirement_id,
            "req_code": f.req_code,
            "clause_ref": f.clause_ref,
            "spec_text": f.spec_text,
            "input_document_id": f.input_document_id,
            "input_doc_name": f.input_doc_name,
            "input_location": f.input_location,
            "observed_text": f.observed_text,
            "expected_value": f.expected_value,
            "observed_value": f.observed_value,
            "finding_category": f.finding_category,
            "status": f.evaluation_status or comparator.map_category_to_status(f.finding_category),
            "difference_explanation": f.difference_explanation,
            "supporting_evidence": f.supporting_evidence,
            "confidence_score": f.confidence_score,
            "review_status": f.review_status,
            "reviewer_comments": f.reviewer_comments,
            "reviewed_by": f.reviewed_by,
            "reviewed_at": f.reviewed_at.isoformat() if f.reviewed_at else None,
            "linked_qms_event_id": f.linked_qms_event_id,
            "linked_qms_event_type": f.linked_qms_event_type
        }
        for f in results
    ]


@router.post("/findings/{finding_id}/review")
async def record_reviewer_decision(
    finding_id: str,
    payload: ReviewDecisionRequest,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """
    Records a human reviewer's confirmation, rejection, or mark-for-review decision on a finding.
    Logs an immutable 21 CFR Part 11 audit entry.
    """
    finding = await db.get(VariantFinding, finding_id)
    if not finding or finding.is_deleted:
        raise HTTPException(status_code=404, detail="Variant finding not found.")

    if payload.decision not in ["Confirmed", "Rejected", "Under Review", "Pending Review"]:
        raise HTTPException(status_code=400, detail="Invalid decision status.")

    if user["role"] not in REVIEWERS:
        raise HTTPException(403, "An authorized quality reviewer must review findings.")
    if not payload.comments or len(payload.comments.strip()) < 10:
        raise HTTPException(422, "Provide a review explanation of at least 10 characters.")
    prev_status = finding.review_status
    finding.review_status = payload.decision
    finding.reviewer_comments = payload.comments
    finding.reviewed_by = user.get("username", "admin")
    finding.reviewed_at = datetime.now(timezone.utc)

    audit = AuditLog(
        action="VARIANT_FINDING_REVIEWED",
        entity_type="VariantFinding",
        entity_id=finding.id,
        performed_by=user.get("username", "admin"),
        user_role=user.get("role", "QA_MANAGER"),
        reason=f"Reviewer changed status from '{prev_status}' to '{payload.decision}'. Comments: {payload.comments or 'None'}",
        before_state={"review_status": prev_status},
        after_state={"review_status": payload.decision, "comments": payload.comments}
    )
    db.add(audit)
    await db.commit()

    return {
        "status": "SUCCESS",
        "finding_id": finding.id,
        "review_status": finding.review_status,
        "reviewer_comments": finding.reviewer_comments,
        "reviewed_by": finding.reviewed_by,
        "reviewed_at": finding.reviewed_at.isoformat()
    }


@router.post("/findings/{finding_id}/link-qms")
async def link_finding_to_qms(
    finding_id: str,
    payload: LinkQMSRequest,
    db: AsyncSession = Depends(get_db),
    user: Dict[str, Any] = Depends(get_user_meta)
):
    """Links a critical specification variation directly to a QMS Quality Event."""
    finding = await db.get(VariantFinding, finding_id)
    if not finding or finding.is_deleted:
        raise HTTPException(status_code=404, detail="Variant finding not found.")

    event_stmt = select(QualityEvent).where(
        or_(QualityEvent.id == payload.qms_event_id, QualityEvent.event_no == payload.qms_event_id),
        QualityEvent.is_deleted == False
    )
    event = (await db.execute(event_stmt)).scalars().first()
    if not event:
        raise HTTPException(
            status_code=404,
            detail=f"Quality Event record '{payload.qms_event_id}' not found in QMS register."
        )

    if event.status in {"Closed", "Approved", "Under Review"}:
        raise HTTPException(409, "Return the quality event for correction before linking new evidence.")
    finding.linked_qms_event_id = event.event_no
    finding.linked_qms_event_type = payload.event_type or "Deviation"

    audit = AuditLog(
        action="FINDING_LINKED_TO_QMS",
        entity_type="VariantFinding",
        entity_id=finding.id,
        performed_by=user.get("username", "admin"),
        user_role=user.get("role", "QA_MANAGER"),
        reason=f"Linked finding to {payload.event_type} record '{payload.qms_event_id}'."
    )
    db.add(audit)
    await db.commit()

    return {
        "status": "SUCCESS",
        "finding_id": finding.id,
        "linked_qms_event_id": finding.linked_qms_event_id,
        "linked_qms_event_type": finding.linked_qms_event_type
    }


@router.get("/sessions/{session_id}/export")
async def export_analysis_report(
    session_id: str,
    export_format: str = Query("csv", pattern="^(csv|json)$"),
    db: AsyncSession = Depends(get_db)
):
    """Exports comparison findings and consolidated matrix as CSV or JSON."""
    session = await db.get(AnalysisSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Analysis session not found.")

    findings_stmt = select(VariantFinding).where(
        VariantFinding.session_id == session_id,
        VariantFinding.is_deleted == False
    ).order_by(VariantFinding.input_doc_name, VariantFinding.req_code)
    findings = (await db.execute(findings_stmt)).scalars().all()

    if export_format == "json":
        data = {
            "session_code": session.session_code,
            "title": session.title,
            "version": session.version,
            "summary_metrics": session.summary_metrics or {},
            "findings": [
                {
                    "req_code": f.req_code,
                    "clause_ref": f.clause_ref,
                    "input_document": f.input_doc_name,
                    "location": f.input_location,
                    "status": f.evaluation_status or comparator.map_category_to_status(f.finding_category),
                    "finding_category": f.finding_category,
                    "expected_value": f.expected_value,
                    "observed_value": f.observed_value,
                    "explanation": f.difference_explanation,
                    "evidence": f.supporting_evidence,
                    "confidence": f.confidence_score,
                    "review_status": f.review_status,
                    "reviewer_comments": f.reviewer_comments,
                    "reviewed_by": f.reviewed_by
                }
                for f in findings
            ]
        }
        return StreamingResponse(
            io.BytesIO(json.dumps(data, indent=2).encode("utf-8")),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename=Variant_Analysis_{session.session_code}.json"}
        )

    # CSV Format with parameter comparison table structure
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Session Code", "Session Title", "Req Code", "Clause / Parameter", "Specification Requirement",
        "Observed Reading", "Status", "Finding Category", "Difference / Deviation",
        "Source Document", "Source Location", "Supporting Evidence", "Confidence", "Review Status", "Reviewer Comments"
    ])

    for f in findings:
        eval_stat = f.evaluation_status or comparator.map_category_to_status(f.finding_category)
        writer.writerow([
            session.session_code,
            session.title,
            f.req_code or "NOVEL",
            f.clause_ref or "N/A",
            f.expected_value or f.spec_text or "N/A",
            f.observed_value or "Missing",
            eval_stat,
            f.finding_category,
            f.difference_explanation,
            f.input_doc_name,
            f.input_location or "N/A",
            f.supporting_evidence or "N/A",
            f.confidence_score,
            f.review_status,
            f.reviewer_comments or ""
        ])

    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=Variant_Analysis_{session.session_code}.csv"}
    )

class SpecificationApprovalRequest(PydanticBaseModel):
    reason: str
    password: str

class RequirementCorrectionRequest(PydanticBaseModel):
    expected_value: str
    unit: str
    operator: str
    reason: str

async def specification_digest(db, spec):
    import hashlib
    reqs=(await db.execute(select(SpecRequirement).where(SpecRequirement.spec_id==spec.id).order_by(SpecRequirement.req_code))).scalars().all()
    content={'file_hash':spec.file_hash,'version':spec.version,'requirements':[{'id':r.id,'expected_value':r.expected_value,'unit':r.unit,'operator':r.operator,'uncertainty_flag':r.uncertainty_flag} for r in reqs]}
    return hashlib.sha256(json.dumps(content,sort_keys=True).encode()).hexdigest(),reqs

async def require_approved_spec(db,spec):
    digest,_=await specification_digest(db,spec)
    meta=spec.extracted_metadata or {}
    if spec.is_archived or meta.get('approval_status')!='APPROVED' or meta.get('approval_hash')!=digest:
        raise HTTPException(409,'This specification version requires independent quality approval before selection or analysis. Open specification details to review its extracted requirements.')

@router.patch('/specifications/{spec_id}/requirements/{requirement_id}')
async def correct_specification_requirement(spec_id:str,requirement_id:str,payload:RequirementCorrectionRequest,db:AsyncSession=Depends(get_db),user:CurrentUser=Depends(get_current_user)):
    from backend.app.services.qms_workflow import authorize
    authorize(user)
    spec=await db.get(SpecDocument,spec_id);req=await db.get(SpecRequirement,requirement_id)
    if not spec or spec.is_deleted or not req or req.spec_id!=spec.id:raise HTTPException(404,'Specification requirement not found.')
    if (spec.extracted_metadata or {}).get('approval_status')=='APPROVED':raise HTTPException(409,'Approved specifications are locked. Upload a new version to change an approved requirement.')
    if payload.operator not in {'NLT','NMT','RANGE','EQUAL','GREATER_THAN','LESS_THAN','GREATER_THAN_OR_EQUAL','LESS_THAN_OR_EQUAL','TEXT_MATCH'}:raise HTTPException(422,'Choose a supported comparison rule.')
    if not payload.expected_value.strip() or len(payload.reason.strip())<10:raise HTTPException(422,'Enter the corrected expected value and explain the correction (at least 10 characters).')
    if len(payload.expected_value)>200 or len(payload.unit)>50:raise HTTPException(422,'Expected value or unit exceeds its supported length.')
    before={'expected_value':req.expected_value,'unit':req.unit,'operator':req.operator}
    req.expected_value=payload.expected_value.strip();req.unit=payload.unit.strip();req.operator=payload.operator;req.uncertainty_flag=False;req.uncertainty_reason=None
    meta=dict(spec.extracted_metadata or {});meta.update(approval_status='UNREVIEWED',last_corrected_by=user.username);spec.extracted_metadata=meta
    db.add(AuditLog(action='CORRECT_SPECIFICATION_EXTRACTION',entity_type='SpecRequirement',entity_id=req.id,performed_by=user.username,user_role=user.role,reason=payload.reason,before_state=before,after_state={'expected_value':req.expected_value,'unit':req.unit,'operator':req.operator}))
    await db.commit();return {'status':'SUCCESS'}

@router.post('/specifications/{spec_id}/approve')
async def approve_specification(spec_id:str,payload:SpecificationApprovalRequest,db:AsyncSession=Depends(get_db),user:CurrentUser=Depends(get_current_user)):
    from backend.app.services.qms_workflow import authorize,reauth
    authorize(user,True);reauth(user,payload.password)
    spec=(await db.execute(select(SpecDocument).where(SpecDocument.id==spec_id).with_for_update())).scalars().first()
    if not spec or spec.is_deleted:raise HTTPException(404,'Specification not found.')
    if spec.created_by==user.username or (spec.extracted_metadata or {}).get('last_corrected_by')==user.username:raise HTTPException(403,'An independent reviewer must approve the specification and its extraction corrections.')
    if spec.extraction_status!='SUCCESS' or spec.is_archived:raise HTTPException(422,'Only successfully extracted, active specifications can be approved.')
    if len(payload.reason.strip())<10:raise HTTPException(422,'Explain the specification review in at least 10 characters.')
    digest,reqs=await specification_digest(db,spec)
    if not reqs or any(r.uncertainty_flag for r in reqs):raise HTTPException(422,'Resolve uncertain or missing extracted requirements before approval.')
    meta=dict(spec.extracted_metadata or {});meta.update(approval_status='APPROVED',approved_by=user.username,approved_at=datetime.now(timezone.utc).isoformat(),approval_hash=digest,approval_reason=payload.reason)
    spec.extracted_metadata=meta
    db.add(AuditLog(action='APPROVE_SPECIFICATION_VERSION',entity_type='SpecDocument',entity_id=spec.id,performed_by=user.username,user_role=user.role,reason=payload.reason,after_state={'version':spec.version,'content_hash':digest}))
    await db.commit();return {'status':'APPROVED','version':spec.version,'content_hash':digest}

@router.get('/sessions/{session_id}/inputs/{input_id}/original')
async def download_input_original(session_id:str,input_id:str,db:AsyncSession=Depends(get_db)):
    from pathlib import Path
    inp=await db.get(InputDocument,input_id)
    if not inp or inp.session_id!=session_id:raise HTTPException(404,'Input document not found.')
    path = Path(__file__).resolve().parent.parent / "uploads" / "variant-originals" / inp.file_hash
    if not path.is_file():raise HTTPException(404,'Original not retained for this legacy input.')
    if compute_file_hash(path.read_bytes())!=inp.file_hash:raise HTTPException(409,'Input original integrity check failed.')
    return FileResponse(path,filename=inp.filename,media_type='application/octet-stream')
