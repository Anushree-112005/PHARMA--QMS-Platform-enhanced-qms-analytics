from datetime import datetime, date, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.models.quality import (
    Product, Batch, Specification, Site, Line, Equipment, Department, Formulation
)
from backend.app.models.knowledge import KnowledgeDocument, DocumentChunk

async def ensure_acceptance_scenario_master_data(db: AsyncSession):
    """
    Ensures that the master data required for the end-to-end acceptance scenario exists:
    - Standard GxP Departments (QC, QA, Production, Packaging, Facilities, SCM, Regulatory)
    - Product: Paracetamol Tablet
    - Formulation: FORM-PCM-500-A (Approved)
    - Batch: PCM-2026-101
    - Approved Specification: Assay (95.0% - 105.0%)
    - Equipment: HPLC-04 (Waters Alliance e2695)
    - SOP Document: SOP-QC-701 in Knowledge Center
    """
    # 0. Departments
    standard_depts = [
        ("QC", "Quality Control", "Dr. Vikram Malhotra", "Analytical and microbiological laboratory testing for materials, in-process samples, and finished products."),
        ("QA", "Quality Assurance", "Dr. Rajiv Sharma", "Quality compliance oversight, document control, deviation triage, investigations, CAPA, and batch release."),
        ("PROD", "Manufacturing / Production", "Rajesh Verma", "Solid oral dosage manufacturing including granulation, blending, tablet compression, and coating operations."),
        ("PKG", "Packaging Operations", "Amit Saxena", "Primary blister packing, secondary carton packaging, serialisation, and aggregation."),
        ("FAC", "Facilities & Engineering", "Sanjay Kulkarni", "HVAC maintenance, cleanroom classification, water purification (PW/WFI), and equipment calibration."),
        ("SCM", "Supply Chain & Warehouse", "Sunita Rao", "Raw material dispensing, sampling booths, quarantine storage, cold-chain monitoring, and finished goods logistics."),
        ("REG", "Regulatory Affairs", "Dr. Priya Nair", "Dossier submissions, CTD lifecycle management, post-approval changes, and regulatory inspections.")
    ]
    for d_code, d_name, d_head, d_desc in standard_depts:
        d_res = await db.execute(select(Department).where(Department.code == d_code))
        if not d_res.scalars().first():
            dept = Department(
                code=d_code,
                name=d_name,
                head=d_head,
                site_name="Baddi Plant 1 (CDSCO Scope)",
                is_active=True,
                description=d_desc
            )
            db.add(dept)
    await db.flush()

    # 1. Site
    site_res = await db.execute(select(Site).where(Site.name == "Baddi Plant 1 (CDSCO Scope)"))
    site = site_res.scalars().first()
    if not site:
        site = Site(
            name="Baddi Plant 1 (CDSCO Scope)",
            location="Solan, Himachal Pradesh, India",
            regulatory_status="VALIDATED"
        )
        db.add(site)
        await db.flush()

    # 2. Line
    line_res = await db.execute(select(Line).where(Line.name == "Tablet Compression Line 1"))
    line = line_res.scalars().first()
    if not line:
        line = Line(
            site_id=site.id,
            name="Tablet Compression Line 1",
            line_type="Manufacturing",
            status="OPERATIONAL"
        )
        db.add(line)
        await db.flush()

    # 3. Equipment
    eq_res = await db.execute(select(Equipment).where(Equipment.name == "HPLC-04 (Waters Alliance e2695)"))
    eq = eq_res.scalars().first()
    if not eq:
        eq = Equipment(
            line_id=line.id,
            name="HPLC-04 (Waters Alliance e2695)",
            equipment_type="High Performance Liquid Chromatograph",
            serial_no="WAT-HPLC-8821",
            status="CALIBRATED",
            calibration_due_date=date.today() + timedelta(days=120),
            last_calibration_date=date.today() - timedelta(days=60)
        )
        db.add(eq)
        await db.flush()

    # 4. Product: Paracetamol Tablet
    prod_res = await db.execute(select(Product).where(Product.name == "Paracetamol Tablet"))
    prod = prod_res.scalars().first()
    if not prod:
        prod = Product(
            name="Paracetamol Tablet",
            code="PRC-500",
            dosage_form="Tablet",
            strength="500 mg",
            description="Paracetamol 500 mg Finished Dosage Tablets, oral solid dosage formulation manufactured under CDSCO Schedule M compliance."
        )
        db.add(prod)
        await db.flush()

    # 4.1 Formulation: FORM-PCM-500-A
    form_res = await db.execute(select(Formulation).where(Formulation.code == "FORM-PCM-500-A"))
    form = form_res.scalars().first()
    if not form:
        form = Formulation(
            product_id=prod.id,
            product_name=prod.name,
            code="FORM-PCM-500-A",
            version="v1.0",
            batch_size=200000.0,
            unit="Tablets",
            status="Approved",
            effective_date=date(2025, 1, 1),
            approved_by="Dr. Rajiv Sharma (QA Approver)",
            ingredients=[
                {"name": "Paracetamol IP/BP", "category": "Active Pharmaceutical Ingredient (API)", "quantity": 500.0, "unit": "mg/tab", "tolerance_pct": 2.0},
                {"name": "Microcrystalline Cellulose (Avicel PH-101)", "category": "Binder & Disintegrant", "quantity": 75.0, "unit": "mg/tab", "tolerance_pct": 5.0},
                {"name": "Maize Starch", "category": "Disintegrant", "quantity": 45.0, "unit": "mg/tab", "tolerance_pct": 5.0},
                {"name": "Povidone (PVP K-30)", "category": "Granulating Binder", "quantity": 15.0, "unit": "mg/tab", "tolerance_pct": 5.0},
                {"name": "Magnesium Stearate", "category": "Lubricant", "quantity": 5.0, "unit": "mg/tab", "tolerance_pct": 3.0},
                {"name": "Purified Talc", "category": "Glidant", "quantity": 10.0, "unit": "mg/tab", "tolerance_pct": 3.0}
            ],
            storage_conditions="Store below 25°C in dry, well-ventilated area",
            shelf_life_months=36,
            change_history=[{"version": "v1.0", "change_description": "Initial validated master formulation record approved", "date": "2025-01-01"}]
        )
        db.add(form)
        await db.flush()

    # 5. Approved Specification: Assay 95.0% - 105.0%
    spec_res = await db.execute(
        select(Specification).where(
            Specification.product_id == prod.id,
            Specification.parameter_name == "Assay"
        )
    )
    spec = spec_res.scalars().first()
    if not spec:
        spec = Specification(
            product_id=prod.id,
            parameter_name="Assay",
            target_value=100.0,
            lsl=95.0,
            usl=105.0,
            lcl=96.0,
            ucl=104.0,
            unit="%",
            test_method="HPLC Assay Method (IP/USP 2024)",
            is_cqa=True,
            version="v1.0",
            status="Approved",
            effective_date=date(2025, 1, 1),
            approved_by="Dr. Rajiv Sharma (QA Approver)",
            sop_number="SOP-QC-701"
        )
        db.add(spec)
        await db.flush()

    # 6. Batch: PCM-2026-101
    batch_res = await db.execute(select(Batch).where(Batch.batch_no == "PCM-2026-101"))
    batch = batch_res.scalars().first()
    if not batch:
        batch = Batch(
            batch_no="PCM-2026-101",
            product_id=prod.id,
            formulation_id=form.id if form else None,
            department_name="Manufacturing / Production",
            line_id=line.id,
            start_time=datetime.now(timezone.utc) - timedelta(days=2),
            manufacturing_date=date.today() - timedelta(days=2),
            expiry_date=date.today() + timedelta(days=365 * 3),
            status="IN_PROCESS",
            batch_size=200000.0,
            campaign="2026-Q1"
        )
        db.add(batch)
        await db.flush()

    # 7. SOP Document in Knowledge Center: SOP-QC-701
    doc_res = await db.execute(
        select(KnowledgeDocument).where(KnowledgeDocument.file_name.ilike("%SOP-QC-701%"))
    )
    doc = doc_res.scalars().first()
    sop_content = (
        "Standard Operating Procedure SOP-QC-701 Rev 2.0:\n"
        "Quantitative Determination of Paracetamol in Finished Dosage Forms by Isocratic Reverse-Phase HPLC.\n\n"
        "1.0 Purpose & Scope: Applicable to finished product release of Paracetamol Tablets 500mg.\n"
        "2.0 Regulatory Basis: CDSCO Revised Schedule M, Indian Pharmacopoeia (IP 2024), USP-NF, US FDA OOS Guidance.\n"
        "3.0 Instrumentation: Waters Alliance e2695 HPLC system with 2998 PDA detector.\n"
        "4.0 Reagents & Standards: Paracetamol Working Standard (Purity 99.8%), HPLC Grade Methanol, Milli-Q Water.\n"
        "5.0 Chromatographic Conditions:\n"
        "  - Mobile Phase: Methanol:Water (25:75 v/v)\n"
        "  - Flow Rate: 1.0 mL/min\n"
        "  - Column: C18 250 x 4.6 mm, 5 um\n"
        "  - Detection: UV at 243 nm\n"
        "  - Injection Volume: 10 uL\n"
        "6.0 Acceptance Criteria & Release Specifications:\n"
        "  - Paracetamol Content: 95.0% to 105.0% of label claim (500 mg)\n"
        "  - Peak symmetry factor: 0.8 - 1.5\n"
        "  - Relative Standard Deviation (%RSD) of 5 standard injections <= 1.0%\n\n"
        "7.0 Out-of-Specification (OOS) Protocol:\n"
        "  - If assay is < 95.0% or > 105.0%, analyst must immediately preserve all standard & sample solutions.\n"
        "  - Halt further testing and notify QC Supervisor within 2 hours.\n"
        "  - Initiate Phase I Laboratory Investigation prior to any re-testing or manufacturing disposition."
    )
    if not doc:
        doc = KnowledgeDocument(
            file_name="SOP-QC-701_Assay_Paracetamol_Finished_Tablets_v2.0.pdf",
            file_type="pdf",
            file_size_bytes=len(sop_content.encode("utf-8")),
            category="Analytical SOP",
            total_pages=5,
            total_chunks=2,
            status="INDEXED",
            content_summary="SOP-QC-701 Rev 2.0: HPLC Assay Determination for Paracetamol Finished Tablets with 95.0-105.0% release limits and Phase I OOS protocol.",
            full_text=sop_content,
            meta_info={
                "sop_number": "SOP-QC-701",
                "version": "2.0",
                "product": "Paracetamol Tablet",
                "effective_date": "2025-01-01"
            }
        )
        db.add(doc)
        await db.flush()

        chunk = DocumentChunk(
            document_id=doc.id,
            file_name=doc.file_name,
            chunk_index=0,
            page_number=1,
            section_title="5.0 Chromatographic Conditions & Acceptance Criteria",
            content=sop_content,
            keywords=["SOP-QC-701", "Paracetamol", "Assay", "HPLC", "OOS", "95-105%"],
            document_type="SOP",
            product_id=prod.id,
            batch_number=batch.batch_no,
            version="2.0",
            approval_status="APPROVED",
            effective_date="2025-01-01"
        )
        db.add(chunk)

    await db.commit()
    return {
        "product_id": prod.id,
        "batch_id": batch.id,
        "spec_id": spec.id,
        "doc_id": doc.id if doc else None
    }

