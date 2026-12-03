from datetime import datetime, date, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.models.quality import Product, Batch, Supplier, Material, Equipment
from backend.app.models.qms_extensions import (
    BMRReviewRecord, AnalyticalReviewRecord, ControlledDocument, TrainingRecord,
    AuditRecord, SupplierEvaluation, MarketComplaint, RecallRecord, RiskAssessmentFMEA,
    ValidationRecord, CalibrationActivity, StabilityStudy, APQRReport,
    ManagementReviewMeeting, EnvironmentalReading, DataIntegrityReview,
    SampleRecord, EBMRBatchExecution, RegulatoryCommitmentRecord
)

async def seed_extended_qms_modules(db: AsyncSession):
    today = date.today()

    # 1. Materials
    mat_check = await db.execute(select(Material))
    if not mat_check.scalars().first():
        materials = [
            Material(code="MAT-PCM-01", name="Paracetamol IP/USP Grade API", category="API"),
            Material(code="MAT-MCC-02", name="Microcrystalline Cellulose (Avicel PH-102)", category="Excipient"),
            Material(code="MAT-MGS-03", name="Magnesium Stearate Pharma Grade", category="Excipient"),
            Material(code="MAT-PVK-04", name="Povidone K-30 Binder", category="Excipient"),
            Material(code="MAT-ALU-05", name="Alu-Alu Cold Form Blister Foil", category="Packaging"),
        ]
        db.add_all(materials)
        await db.flush()

    # 2. Equipments
    eq_check = await db.execute(select(Equipment).where(Equipment.serial_no == "FETTE-2090-01"))
    if not eq_check.scalars().first():
        more_eq = [
            Equipment(line_id="line_tablet_01", name="Fette 2090i Rotary Tablet Press", equipment_type="Tablet Compression Machine", serial_no="FETTE-2090-01", status="CALIBRATED", calibration_due_date=today + timedelta(days=90), last_calibration_date=today - timedelta(days=90)),
            Equipment(line_id="line_gran_01", name="Glatt WSG-120 Fluid Bed Dryer", equipment_type="Fluid Bed Dryer / Granulator", serial_no="GLATT-WSG-441", status="CALIBRATED", calibration_due_date=today + timedelta(days=60), last_calibration_date=today - timedelta(days=120)),
            Equipment(line_id="line_lab_01", name="Distek 2500 Dissolution Apparatus USP II", equipment_type="Dissolution Tester", serial_no="DSTK-2500-99", status="CALIBRATED", calibration_due_date=today + timedelta(days=150), last_calibration_date=today - timedelta(days=30)),
            Equipment(line_id="line_lab_02", name="Mettler Toledo XPE-205 Analytical Balance", equipment_type="Microbalance", serial_no="MT-XPE-1102", status="CALIBRATED", calibration_due_date=today + timedelta(days=30), last_calibration_date=today - timedelta(days=150)),
        ]
        db.add_all(more_eq)
        await db.flush()

    # 3. BMR Review Records
    bmr_check = await db.execute(select(BMRReviewRecord))
    if not bmr_check.scalars().first():
        bmr = BMRReviewRecord(
            review_no="BMR-REV-2026-081",
            batch_id="batch_pcm_101",
            batch_no="PCM-2026-101",
            product_name="Paracetamol Tablet 500 mg",
            reviewer="QA BMR Reviewer - Priya Nair",
            status="IN_REVIEW",
            review_date=today,
            process_parameters=[
                {"step": "Sifting & Granulation", "parameter": "Inlet Air Temperature", "spec": "55.0 - 65.0 °C", "actual": "59.8 °C", "status": "PASS"},
                {"step": "Fluid Bed Drying", "parameter": "Loss on Drying (LOD)", "spec": "1.5 - 2.5 %", "actual": "2.1 %", "status": "PASS"},
                {"step": "Blending", "parameter": "Blend Uniformity (10 points)", "spec": "97.0 - 103.0 %", "actual": "99.4 %", "status": "PASS"},
                {"step": "Tablet Compression", "parameter": "Average Tablet Weight", "spec": "570.0 - 630.0 mg", "actual": "599.2 mg", "status": "PASS"},
                {"step": "Tablet Compression", "parameter": "Hardness", "spec": "6.0 - 12.0 kP", "actual": "8.8 kP", "status": "PASS"},
                {"step": "Tablet Compression", "parameter": "Friability (< 1.0%)", "spec": "< 0.80 %", "actual": "0.18 %", "status": "PASS"},
                {"step": "Bioreactor Fermentation (Buffer)", "parameter": "Dissolved Oxygen (DO)", "spec": "30.0 - 50.0 %", "actual": "38.5 %", "status": "PASS"},
                {"step": "Purification Loop", "parameter": "On-column Load Density", "spec": "20.0 - 25.0 g/L", "actual": "22.6 g/L", "status": "PASS"}
            ],
            discrepancies=[
                {"item": "Compression Speed", "note": "Minor turret speed drift at step 4 (45 rpm vs target 50 rpm) logged in shift logbook", "severity": "Minor"}
            ],
            department_responses=[
                {"by": "Production Lead - Rajesh Verma", "comment": "Turret speed was reduced during hopper refill to prevent air entrapment. Verified weight and hardness remained strictly within acceptance criteria."}
            ],
            qa_comments="Process parameter trends within historical validated ranges. Awaiting final analytical assay clearance before QA lot disposition."
        )
        db.add(bmr)
        await db.flush()

    # 4. Analytical Review Records
    ana_check = await db.execute(select(AnalyticalReviewRecord))
    if not ana_check.scalars().first():
        ana = AnalyticalReviewRecord(
            review_no="RDS-REV-2026-092",
            sample_id="SMP-PCM-2026-101-FIN",
            test_parameter="Assay by HPLC (Paracetamol API Content)",
            batch_no="PCM-2026-101",
            stp_number="STP-QC-PCM-002",
            analyst="qc_analyst (Rajesh Malhotra)",
            reviewer="qc_reviewer (Sunita Rao)",
            status="OOT_FLAGGED",
            raw_data_sheet_verified=True,
            system_suitability_pass=True,
            oot_rule_triggered="Assay result 92.0% falls below 95.0% LSL (Out of Specification)",
            review_comments="Chromatographic integration verified; system suitability passed (%RSD 0.65%). Confirmed 92.0% assay result requires Phase I laboratory investigation per SOP-QC-701.",
            verified_at=datetime.now(timezone.utc)
        )
        db.add(ana)
        await db.flush()

    # 5. Controlled Documents (Document Lifecycle)
    doc_check = await db.execute(select(ControlledDocument))
    if not doc_check.scalars().first():
        docs = [
            ControlledDocument(
                doc_no="SOP-QC-701",
                title="Investigation of Out-of-Specification (OOS) and Out-of-Trend (OOT) Laboratory Results",
                doc_type="SOP",
                department="Quality Control",
                version="v3.0",
                status="Effective",
                effective_date=today - timedelta(days=180),
                periodic_review_due_date=today + timedelta(days=185),
                author="Senior QC Specialist",
                approver="QA Director",
                file_path="/docs/sop/SOP-QC-701_v3.pdf",
                summary="Mandates two-phase laboratory and manufacturing investigation protocol aligned with USFDA and CDSCO Revised Schedule M guidance."
            ),
            ControlledDocument(
                doc_no="STP-PCM-002",
                title="Standard Test Procedure for Assay and Related Substances of Paracetamol Tablets 500 mg by HPLC",
                doc_type="STP",
                department="Quality Control",
                version="v2.1",
                status="Effective",
                effective_date=today - timedelta(days=120),
                periodic_review_due_date=today + timedelta(days=245),
                author="Analytical Method Developer",
                approver="QC Head",
                file_path="/docs/stp/STP-PCM-002_v2.1.pdf",
                summary="Validated isocratic reverse phase HPLC method using C18 column, UV detection at 243 nm."
            ),
            ControlledDocument(
                doc_no="BMR-PCM-500",
                title="Batch Manufacturing Record for Paracetamol Tablets 500 mg (Batch Size 100,000 Tablets)",
                doc_type="BMR",
                department="Manufacturing",
                version="v4.0",
                status="Effective",
                effective_date=today - timedelta(days=90),
                periodic_review_due_date=today + timedelta(days=275),
                author="Production Formulation Lead",
                approver="QA Head",
                file_path="/docs/bmr/BMR-PCM-500_v4.pdf",
                summary="Master executed recipe for dispensing, dry mixing, wet granulation, fluid bed drying, compression, and blistering."
            ),
            ControlledDocument(
                doc_no="POL-QA-001",
                title="Pharmaceutical Quality Management System and Data Integrity Governance Policy",
                doc_type="Policy",
                department="Quality Assurance",
                version="v5.0",
                status="Effective",
                effective_date=today - timedelta(days=365),
                periodic_review_due_date=today + timedelta(days=30),
                author="QA Compliance Officer",
                approver="Plant Managing Director",
                file_path="/docs/policy/POL-QA-001_v5.pdf",
                summary="Overall quality policy enforcing 21 CFR Part 11, ALCOA+ principles, and CDSCO revised Schedule M standards."
            )
        ]
        db.add_all(docs)
        await db.flush()

    # 6. Training Records
    tr_check = await db.execute(select(TrainingRecord))
    if not tr_check.scalars().first():
        trainings = [
            TrainingRecord(
                training_no="TRN-2026-001",
                trainee_name="Pooja Sharma",
                user_id="user_qc_analyst",
                department="Quality Control",
                role="QC Analyst / Lab Analyst",
                doc_no="SOP-QC-701",
                doc_version="v3.0",
                training_type="Read & Understand",
                assigned_date=today - timedelta(days=60),
                due_date=today - timedelta(days=30),
                completion_date=today - timedelta(days=35),
                status="COMPLETED",
                assessment_score=95.0,
                verified_by="Training Coordinator"
            ),
            TrainingRecord(
                training_no="TRN-2026-002",
                trainee_name="Rajesh Verma",
                user_id="user_prod_coord",
                department="Manufacturing / Production",
                role="Production / Batch Coordinator",
                doc_no="BMR-PCM-500",
                doc_version="v4.0",
                training_type="Practical Hands-On",
                assigned_date=today - timedelta(days=45),
                due_date=today - timedelta(days=15),
                completion_date=today - timedelta(days=18),
                status="COMPLETED",
                assessment_score=100.0,
                verified_by="Production Manager"
            ),
            TrainingRecord(
                training_no="TRN-2026-003",
                trainee_name="Amit Saxena",
                user_id="user_investigator",
                department="Quality Assurance",
                role="Investigator",
                doc_no="SOP-QC-701",
                doc_version="v3.0",
                training_type="Classroom Workshop",
                assigned_date=today - timedelta(days=10),
                due_date=today + timedelta(days=20),
                completion_date=None,
                status="PENDING",
                assessment_score=None,
                verified_by=None
            )
        ]
        db.add_all(trainings)
        await db.flush()

    # 7. Audit & Inspection Records
    aud_check = await db.execute(select(AuditRecord))
    if not aud_check.scalars().first():
        audits = [
            AuditRecord(
                audit_no="AUD-2026-001",
                title="Annual CDSCO Good Manufacturing Practices (GMP) Scope Audit",
                audit_type="Regulatory Inspection (CDSCO / USFDA / WHO)",
                scope="Comprehensive GMP audit of Solid Oral Dosage facility, HVAC air handling, Purified Water generation loop, and QC Analytical Testing.",
                lead_auditor="CDSCO Central Drugs Standard Inspector",
                auditee_department="Quality Assurance",
                scheduled_start_date=today - timedelta(days=40),
                scheduled_end_date=today - timedelta(days=37),
                actual_end_date=today - timedelta(days=37),
                status="Closed",
                observations_summary={"critical": 0, "major": 1, "minor": 2},
                observations=[
                    {"item": "Obs 1", "severity": "Major", "category": "QC Lab", "finding": "HPLC column usage logbooks in QC lab had 2 delayed entries post-run completion.", "capa_linked": "CAPA-2026-011"},
                    {"item": "Obs 2", "severity": "Minor", "category": "Facility", "finding": "Differential pressure gauge in secondary packaging corridor required calibration zero-adjustment.", "capa_linked": "CAPA-2026-012"}
                ],
                linked_capa_ids=["capa_aud_011", "capa_aud_012"]
            ),
            AuditRecord(
                audit_no="AUD-2026-002",
                title="Internal Quality Assurance Self-Inspection Q1-2026",
                audit_type="Internal QMS",
                scope="Self-inspection of raw material dispensing booths, quarantine storage areas, and sampling protocol compliance.",
                lead_auditor="Dr. Rajiv Sharma (QA Head)",
                auditee_department="Supply Chain & Warehouse",
                scheduled_start_date=today - timedelta(days=15),
                scheduled_end_date=today - timedelta(days=12),
                actual_end_date=today - timedelta(days=12),
                status="Report Issued",
                observations_summary={"critical": 0, "major": 0, "minor": 1},
                observations=[
                    {"item": "Obs 1", "severity": "Minor", "category": "Warehouse", "finding": "Temperature data logger battery low indicator on sampling booth logger.", "capa_linked": "CAPA-2026-019"}
                ],
                linked_capa_ids=["capa_aud_019"]
            )
        ]
        db.add_all(audits)
        await db.flush()

    # 8. Supplier Evaluations
    sup_check = await db.execute(select(SupplierEvaluation))
    if not sup_check.scalars().first():
        suppliers = [
            SupplierEvaluation(
                supplier_no="VND-001",
                name="Granules India Ltd (API Division)",
                category="API Manufacturer",
                qualification_status="QUALIFIED",
                quality_agreement_status="Active",
                risk_score=12.5,
                quality_rating="Grade A",
                audit_frequency_months=24,
                last_audit_date=today - timedelta(days=300),
                next_audit_due_date=today + timedelta(days=430),
                contact_email="qa.compliance@granulesindia.com",
                address="Gagillapur, Hyderabad, Telangana, India"
            ),
            SupplierEvaluation(
                supplier_no="VND-002",
                name="Colorcon Asia Pvt Ltd",
                category="Excipient Supplier",
                qualification_status="QUALIFIED",
                quality_agreement_status="Active",
                risk_score=14.0,
                quality_rating="Grade A",
                audit_frequency_months=36,
                last_audit_date=today - timedelta(days=200),
                next_audit_due_date=today + timedelta(days=895),
                contact_email="regulatory@colorcon.com",
                address="Verna Industrial Estate, Goa, India"
            ),
            SupplierEvaluation(
                supplier_no="VND-003",
                name="ACG Films & Foils",
                category="Primary Packaging",
                qualification_status="QUALIFIED",
                quality_agreement_status="Active",
                risk_score=16.8,
                quality_rating="Grade A",
                audit_frequency_months=24,
                last_audit_date=today - timedelta(days=400),
                next_audit_due_date=today + timedelta(days=330),
                contact_email="packaging.qa@acg-world.com",
                address="Shirwal, Pune, Maharashtra, India"
            )
        ]
        db.add_all(suppliers)
        await db.flush()

    # 9. Market Complaints
    comp_check = await db.execute(select(MarketComplaint))
    if not comp_check.scalars().first():
        complaint = MarketComplaint(
            complaint_no="CMP-2026-004",
            product_name="Paracetamol Tablet 500 mg",
            batch_no="PCM-2025-089",
            complainant="Apollo Pharmacy Central Distribution",
            complainant_type="Hospital / Pharmacy",
            defect_category="Physical Defect",
            severity="Minor",
            received_date=today - timedelta(days=20),
            investigation_due_date=today + timedelta(days=10),
            status="Under Investigation",
            health_hazard_risk="Class III",
            recall_recommended=False,
            linked_event_id=None
        )
        db.add(complaint)
        await db.flush()

    # 10. Recalls
    rec_check = await db.execute(select(RecallRecord))
    if not rec_check.scalars().first():
        mock_recall = RecallRecord(
            recall_no="REC-MOCK-2026-01",
            complaint_id=None,
            product_name="Paracetamol Tablet 500 mg",
            batch_numbers=["PCM-2025-072", "PCM-2025-073"],
            recall_classification="Mock Recall",
            initiated_date=today - timedelta(days=60),
            target_completion_date=today - timedelta(days=58),
            status="Regulatory Closed",
            units_distributed=200000.0,
            units_recovered=199850.0,
            recovery_percentage=99.92,
            closure_summary="Annual simulated mock recall successfully traced 99.92% of target stock within 48 hours across all wholesale and depot distribution hubs."
        )
        db.add(mock_recall)
        await db.flush()

    # 11. Quality Risk Management (ICH Q9 / FMEA)
    fmea_check = await db.execute(select(RiskAssessmentFMEA))
    if not fmea_check.scalars().first():
        fmeas = [
            RiskAssessmentFMEA(
                risk_no="RA-FMEA-2026-01",
                title="Tablet Compression Core Weight and Hardness Variation Risk Assessment",
                process_or_system="Solid Oral Dosage Manufacturing - Rotary Tablet Press",
                methodology="ICH Q9 / FMEA",
                failure_mode="Granulation feeder vibration causing powder segregation in die feed frame",
                potential_effect="High tablet weight RSD leading to individual tablet assay variation outside 95.0 - 105.0% specification",
                initial_severity=8,
                initial_occurrence=5,
                initial_detection=4,
                initial_rpn=160,
                risk_mitigation_plan="Install paddle-driven forced feeder with sensor interlock; implement 15-minute IPC check and automatic rejection gate for out-of-tolerance cores.",
                residual_severity=4,
                residual_occurrence=2,
                residual_detection=2,
                residual_rpn=16,
                status="APPROVED",
                assessed_by="Validation Lead - Sanjeev Roy",
                approved_by="QA Head - Dr. Rajiv Sharma"
            ),
            RiskAssessmentFMEA(
                risk_no="RA-FMEA-2026-02",
                title="Purified Water Generation TOC Excursion Risk Analysis",
                process_or_system="Water Generation & Distribution Loop (WFI & PW)",
                methodology="ICH Q9 / FMEA",
                failure_mode="Exhausted UV lamp 185 nm intensity leading to organic biofilm accumulation",
                potential_effect="TOC level exceeding 500 ppb pharmacopeial monograph limit",
                initial_severity=7,
                initial_occurrence=4,
                initial_detection=3,
                initial_rpn=84,
                risk_mitigation_plan="Online TOC continuous analyzer with auto-divert valve; UV lamp burn-hour monitor with preventive replacement at 8,000 operational hours.",
                residual_severity=3,
                residual_occurrence=1,
                residual_detection=2,
                residual_rpn=6,
                status="APPROVED",
                assessed_by="Facilities Engineer",
                approved_by="QA Head - Dr. Rajiv Sharma"
            )
        ]
        db.add_all(fmeas)
        await db.flush()

    # 12. Validation Records
    val_check = await db.execute(select(ValidationRecord))
    if not val_check.scalars().first():
        vals = [
            ValidationRecord(
                val_no="VAL-PPQ-2026-01",
                title="Process Performance Qualification (PPQ) for Paracetamol 500 mg Commercial Scale",
                validation_type="Process Validation",
                system_or_equipment="Granulation & Tablet Compression Line 1",
                protocol_number="PROT-VAL-PPQ-101",
                execution_start_date=today - timedelta(days=90),
                target_completion_date=today - timedelta(days=30),
                revalidation_due_date=today + timedelta(days=1065),
                status="Summary Report Approved",
                lead_validator="Validation Lead - Sanjeev Roy",
                qa_approver="QA Director",
                summary_findings="Three consecutive commercial validation batches met all critical quality attributes (Assay, Blend Uniformity, Dissolution >85% in 15 min, Friability <0.2%). Cpk calculated at 1.54."
            ),
            ValidationRecord(
                val_no="VAL-CSV-2026-04",
                title="Computerized System Validation (CSV) for Empower 3 CDS Chromatography Software",
                validation_type="CSV",
                system_or_equipment="QC Waters Alliance HPLC CDS Network",
                protocol_number="PROT-VAL-CSV-04",
                execution_start_date=today - timedelta(days=180),
                target_completion_date=today - timedelta(days=150),
                revalidation_due_date=today + timedelta(days=550),
                status="Summary Report Approved",
                lead_validator="IT QA Lead",
                qa_approver="QA Director",
                summary_findings="All 21 CFR Part 11 requirements (e-signatures, non-editable audit trail, user role segregation, disaster recovery) successfully challenged and verified."
            )
        ]
        db.add_all(vals)
        await db.flush()

    # 13. Calibration Activities
    cal_check = await db.execute(select(CalibrationActivity))
    if not cal_check.scalars().first():
        cals = [
            CalibrationActivity(
                cal_no="CAL-2026-088",
                equipment_id="eq_hplc_04",
                equipment_name="HPLC-04 (Waters Alliance e2695)",
                equipment_code="WAT-HPLC-8821",
                calibrated_date=today - timedelta(days=60),
                due_date=today + timedelta(days=120),
                service_provider="Waters Certified Metrology Engineer",
                standard_traceability="NIST Calibrated Flowmeter & Deuterium Lamp Filter",
                as_found_status="Within Tolerance",
                as_left_status="Calibrated",
                oot_impact_assessment="All parameter deviations within +/- 0.5% tolerance. No impact to prior analytical measurements.",
                status="QA Verified"
            ),
            CalibrationActivity(
                cal_no="CAL-2026-089",
                equipment_id="eq_fette_01",
                equipment_name="Fette 2090i Rotary Tablet Press",
                equipment_code="FETTE-2090-01",
                calibrated_date=today - timedelta(days=90),
                due_date=today + timedelta(days=90),
                service_provider="Internal Instrumentation Metrology Team",
                standard_traceability="NABL Traceable Proving Ring & Digital Tachometer",
                as_found_status="Within Tolerance",
                as_left_status="Calibrated",
                oot_impact_assessment="Load cell force calibration verified at 10 kN, 20 kN, and 30 kN. No drift identified.",
                status="QA Verified"
            )
        ]
        db.add_all(cals)
        await db.flush()

    # 14. Stability Studies
    stb_check = await db.execute(select(StabilityStudy))
    if not stb_check.scalars().first():
        stb = StabilityStudy(
            study_no="STB-PCM-2026-01",
            product_name="Paracetamol Tablet 500 mg",
            product_id="prod_pcm_01",
            batch_no="PCM-2025-089",
            study_type="Long Term (25°C/60% RH)",
            chamber_id="Chamber ST-02 (25°C ± 2°C / 60% RH ± 5%)",
            start_date=today - timedelta(days=180),
            planned_duration_months=24,
            status="ACTIVE",
            protocol_no="PROT-STB-PCM-01",
            time_points=[
                {"point": "0M", "due_date": str(today - timedelta(days=180)), "status": "COMPLETED", "result": "Assay: 99.8%, Dissolution: 94.2%, Impurity A: ND (Pass)"},
                {"point": "3M", "due_date": str(today - timedelta(days=90)), "status": "COMPLETED", "result": "Assay: 99.4%, Dissolution: 93.8%, Impurity A: 0.02% (Pass)"},
                {"point": "6M", "due_date": str(today), "status": "IN_PROGRESS", "result": "Samples pulled from chamber; HPLC testing in progress"},
                {"point": "9M", "due_date": str(today + timedelta(days=90)), "status": "SCHEDULED", "result": ""},
                {"point": "12M", "due_date": str(today + timedelta(days=180)), "status": "SCHEDULED", "result": ""},
                {"point": "18M", "due_date": str(today + timedelta(days=360)), "status": "SCHEDULED", "result": ""},
                {"point": "24M", "due_date": str(today + timedelta(days=540)), "status": "SCHEDULED", "result": ""}
            ],
            lead_analyst="Stability Specialist - Meenakshi Sundaram"
        )
        db.add(stb)
        await db.flush()

    # 15. APQR Reports
    apqr_check = await db.execute(select(APQRReport))
    if not apqr_check.scalars().first():
        apqr = APQRReport(
            apqr_no="APQR-PCM-2026",
            product_name="Paracetamol Tablet 500 mg",
            product_id="prod_pcm_01",
            reporting_year=2026,
            batches_reviewed_count=45,
            batches_released_count=44,
            batches_rejected_count=1,
            deviations_count=4,
            oos_count=1,
            changes_count=2,
            complaints_count=1,
            cpk_assay=1.48,
            trend_evaluation="Statistical evaluation across 45 commercial batches demonstrates robust process capability (Cpk = 1.48 for Assay, Cpk = 1.62 for Dissolution). The single batch OOS (PCM-2026-101) was contained under quarantine with CAPA implemented.",
            conclusion="Paracetamol Tablet 500 mg manufacturing process remains validated, compliant with Indian Pharmacopoeia and US Pharmacopoeia standards. 24-month shelf life re-confirmed.",
            status="Approved",
            approved_by="QA Director - Dr. Rajiv Sharma",
            approved_date=today - timedelta(days=5)
        )
        db.add(apqr)
        await db.flush()

    # 16. Management Review Meetings (ICH Q10)
    mrm_check = await db.execute(select(ManagementReviewMeeting))
    if not mrm_check.scalars().first():
        mrm = ManagementReviewMeeting(
            meeting_no="MRM-2026-Q1",
            title="Q1-2026 Executive Pharmaceutical Quality System Review",
            scheduled_date=today - timedelta(days=15),
            chairperson="Dr. Rajiv Sharma (Head of Quality Assurance)",
            attendees=["Dr. Rajiv Sharma (QA Head)", "Rajesh Verma (Production Head)", "Dr. Vikram Malhotra (QC Head)", "Priya Nair (Regulatory Lead)", "Plant Managing Director"],
            agenda_items=[
                "1. Review of Q1 Quality KPIs and CAPA on-time closure rate (96.2%)",
                "2. Deviation & OOS trends and repeat occurrence analysis",
                "3. Regulatory inspection readiness for CDSCO Schedule M compliance",
                "4. Equipment qualification & computerized system validation status",
                "5. Resource allocation for backup HPLC column and dissolution bath"
            ],
            executive_decisions="Approved capex for automated cleanroom environmental monitoring station and secondary backup HPLC instrument. Instructed validation team to expedite cleaning validation matrix update.",
            action_items=[
                {"item": "Procure secondary HPLC detector", "owner": "QC Head", "due": str(today + timedelta(days=30)), "status": "In Progress"},
                {"item": "Complete Schedule M self-audit gap closure", "owner": "QA Lead", "due": str(today + timedelta(days=45)), "status": "In Progress"}
            ],
            status="Completed"
        )
        db.add(mrm)
        await db.flush()

    # 17. Environmental & Utility Readings
    env_check = await db.execute(select(EnvironmentalReading))
    if not env_check.scalars().first():
        readings = [
            EnvironmentalReading(
                point_id="EM-LAF-01",
                cleanroom_grade="Grade A",
                area_name="Aseptic Core - Laminar Air Flow Hood 1",
                sampling_type="Non-Viable Particulate (>=0.5µm)",
                reading_value=12.0,
                unit="particles/m3",
                alert_limit=20.0,
                action_limit=3520.0,
                status="NORMAL"
            ),
            EnvironmentalReading(
                point_id="EM-COMP-02",
                cleanroom_grade="Grade C",
                area_name="Tablet Compression Suite 1",
                sampling_type="Non-Viable Particulate (>=0.5µm)",
                reading_value=124000.0,
                unit="particles/m3",
                alert_limit=250000.0,
                action_limit=352000.0,
                status="NORMAL"
            ),
            EnvironmentalReading(
                point_id="WFI-LOOP-01",
                cleanroom_grade="Utility Loop",
                area_name="Water for Injection (WFI) Sub-Loop Return",
                sampling_type="Total Organic Carbon (TOC)",
                reading_value=142.0,
                unit="ppb",
                alert_limit=300.0,
                action_limit=500.0,
                status="NORMAL"
            )
        ]
        db.add_all(readings)
        await db.flush()

    # 18. Data Integrity Reviews
    di_check = await db.execute(select(DataIntegrityReview))
    if not di_check.scalars().first():
        di = DataIntegrityReview(
            review_no="DIR-2026-W16",
            system_name="Empower 3 CDS (QC HPLC Chromatography Network)",
            equipment_id="eq_hplc_04",
            frequency="Weekly",
            sample_rationale="100% review of all chromatographic sample sets, injection sequences, manual reintegration requests, and aborted runs between April 14 and April 21.",
            review_period_start=today - timedelta(days=14),
            review_period_end=today - timedelta(days=7),
            anomalies_detected=False,
            findings_detail="All chromatographic sample sets matched test logbooks. Zero manual integrations performed without documented SOP approval. Audit trail integrity fully intact.",
            status="Verified",
            reviewer="DI Compliance Officer - Anita Deshmukh",
            qa_signoff="QA Manager - Dr. Rajiv Sharma"
        )
        db.add(di)
        await db.flush()

    # 19. Sample Records (Controlled Sample Management)
    smp_check = await db.execute(select(SampleRecord))
    if not smp_check.scalars().first():
        samples = [
            SampleRecord(
                sample_id="SMP-PCM-2026-101-FIN",
                batch_no="PCM-2026-101",
                product_name="Paracetamol Tablet 500 mg",
                sample_type="Finished Product",
                sampled_by="QC Sampler - Rajesh Gupta",
                sample_date=today - timedelta(days=2),
                sample_quantity="100 Tablets",
                storage_location="QC Retention Vault Cabinet A-12",
                status="Tested"
            ),
            SampleRecord(
                sample_id="SMP-PCM-2026-101-IPC",
                batch_no="PCM-2026-101",
                product_name="Paracetamol Tablet 500 mg",
                sample_type="In-Process Core",
                sampled_by="Production IPC Operator",
                sample_date=today - timedelta(days=3),
                sample_quantity="50 Tablets",
                storage_location="IPC Station Line 1",
                status="Tested"
            ),
            SampleRecord(
                sample_id="SMP-MAT-PCM-01-LOT4",
                batch_no="RAW-LOT-2026-04",
                product_name="Paracetamol IP/USP Grade API",
                sample_type="Raw Material API",
                sampled_by="Warehouse Sampler",
                sample_date=today - timedelta(days=15),
                sample_quantity="500 g",
                storage_location="RM Sampling Booth Dispensing Area",
                status="Tested"
            )
        ]
        db.add_all(samples)
        await db.flush()

    # 20. eBMR Batch Execution with Step Tolerance Range Validation
    ebmr_check = await db.execute(select(EBMRBatchExecution))
    if not ebmr_check.scalars().first():
        ebmr = EBMRBatchExecution(
            execution_no="EBMR-EXEC-2026-101",
            batch_no="PCM-2026-101",
            product_name="Paracetamol Tablet 500 mg",
            formulation_version="v1.0",
            status="Exception Flagged",
            steps=[
                {
                    "step_id": "STEP-01",
                    "step_name": "Active Ingredient Sifting & Dispensing",
                    "operator": "Operator A (Ramesh K)",
                    "timestamp": str(today - timedelta(days=3)) + " 08:30:00",
                    "parameter_name": "Paracetamol API Net Weight",
                    "target_value": 500.0,
                    "min_tolerance": 497.5,
                    "max_tolerance": 502.5,
                    "actual_value": 500.1,
                    "unit": "kg",
                    "validation_result": "Within Range",
                    "status": "PASS"
                },
                {
                    "step_id": "STEP-02",
                    "step_name": "Fluid Bed Drying - LOD Verification",
                    "operator": "Operator B (Suresh N)",
                    "timestamp": str(today - timedelta(days=3)) + " 11:15:00",
                    "parameter_name": "Loss on Drying (LOD)",
                    "target_value": 2.0,
                    "min_tolerance": 1.5,
                    "max_tolerance": 2.5,
                    "actual_value": 2.1,
                    "unit": "%",
                    "validation_result": "Within Range",
                    "status": "PASS"
                },
                {
                    "step_id": "STEP-03",
                    "step_name": "Rotary Tablet Compression - In-Process Core Weight",
                    "operator": "Operator C (Dinesh V)",
                    "timestamp": str(today - timedelta(days=3)) + " 14:00:00",
                    "parameter_name": "Individual Core Weight Sample",
                    "target_value": 100.0,
                    "min_tolerance": 99.7,
                    "max_tolerance": 100.3,
                    "actual_value": 100.5,
                    "unit": "mg",
                    "validation_result": "Out of Range",
                    "status": "EXCEPTION",
                    "exception_note": "Core weight 100.5 mg exceeded upper tolerance of 100.3 mg. Feeder speed adjusted. Exception logged for QA review.",
                    "linked_deviation_id": "DEV-2026-042"
                }
            ]
        )
        db.add(ebmr)
        await db.flush()

    # 21. Regulatory Commitments
    reg_check = await db.execute(select(RegulatoryCommitmentRecord))
    if not reg_check.scalars().first():
        commitments = [
            RegulatoryCommitmentRecord(
                commitment_no="REG-COM-2026-001",
                product_name="Paracetamol Tablet 500 mg",
                market="India (CDSCO)",
                authority="CDSCO",
                source_document="Manufacturing License Form 25 / Schedule M Compliance Commitment",
                commitment_text="Submit annual product quality review and accelerated stability data after completion of 3 consecutive commercial batches.",
                filing_type="Annual Report",
                due_date=today + timedelta(days=45),
                owner="Dr. Priya Nair (Regulatory Affairs Lead)",
                status="IN_PROGRESS"
            ),
            RegulatoryCommitmentRecord(
                commitment_no="REG-COM-2026-002",
                product_name="Paracetamol Tablet 500 mg",
                market="US (FDA)",
                authority="US FDA",
                source_document="Post-Approval Change Evaluation - Alternate Excipient Supplier",
                commitment_text="Assess CBE-30 (Changes Being Effected in 30 Days) filing requirement for addition of Colorcon as secondary excipient supplier.",
                filing_type="CBE-30",
                due_date=today + timedelta(days=90),
                owner="Dr. Priya Nair (Regulatory Affairs Lead)",
                status="OPEN"
            )
        ]
        db.add_all(commitments)
        await db.flush()

    await db.commit()

