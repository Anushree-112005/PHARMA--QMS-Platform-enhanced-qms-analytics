import random
from datetime import datetime, date, timedelta, timezone
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from backend.app.models.quality import Deviation, CAPA, Product, Site
from backend.app.models.qms import (
    QualityEvent, Investigation, RCARecord, ChangeControl,
    EffectivenessCheck, ExtensionRequest, QbDRecord
)
from backend.app.models.audit import AuditLog

async def seed_qms_foundation(db: AsyncSession) -> Dict[str, Any]:
    """
    Seeds comprehensive multi-year QMS records (2023–2026) covering:
    - Unified Quality Events
    - Deviations & OOS
    - Phase I/II Investigations
    - 5-Whys & Fishbone RCAs
    - CAPAs with Scheduled, Effective, and Failed Effectiveness Checks
    - Change Controls across Minor/Major/Critical classifications
    - Due Date Extension Requests
    - QbD Design Space & ICH Guidelines (Q8-Q12)
    - Full 21 CFR Part 11 Audit Trail History
    """
    # Check if already seeded with full dataset
    check = await db.execute(select(func.count(QualityEvent.id)))
    if check.scalar() >= 50:
        return {"status": "ALREADY_SEEDED"}

    print("Seeding Complete Multi-Year QMS AI Foundation (2023–2026)...")

    # Fetch existing products
    prod_res = await db.execute(select(Product))
    products = prod_res.scalars().all()
    product_names = [p.name for p in products] if products else [
        "Atorvastatin Tablets 500mg", "Metformin ER Tablets 1000mg", "Omeprazole DR Capsules 40mg",
        "Amlodipine Besylate 10mg", "Losartan Potassium 100mg"
    ]

    departments = ["Production", "Quality Control", "Quality Assurance", "Packaging", "Engineering", "Supply Chain", "Warehouse & Logistics"]
    sources = ["Manufacturing Line", "QC Laboratory", "Customer Complaint", "Internal Audit", "Regulatory Inspection", "Environmental Monitoring"]
    severities = ["Critical", "Major", "Minor"]
    sites = ["Dublin Oral Solid Dosage Plant", "New Jersey Sterile Facility", "Singapore Biotech Campus"]

    # Categories for RCA
    rca_categories = [
        "Machine / Equipment", "Material", "Method / Procedure",
        "Man / Personnel", "Measurement", "Milieu / Environment"
    ]

    change_types = ["Equipment", "Process", "Analytical Method", "Facility", "SOP / Documentation", "Packaging / Material"]
    ich_guidelines = ["ICH Q8(R2)", "ICH Q9(R1)", "ICH Q10", "ICH Q11", "ICH Q12"]

    today = date.today()
    qms_events = []
    investigations = []
    rcas = []
    change_controls = []
    effectiveness_checks = []
    extension_requests = []
    qbd_records = []
    audit_entries = []

    event_counter = 100
    inv_counter = 200
    rca_counter = 300
    change_counter = 400
    eff_counter = 500
    ext_counter = 600

    # 1. Multi-Year Quality Events (2023 through 2026)
    # Generate ~80 realistic quality events spread over 2023 to 2026
    start_date = date(2023, 1, 15)
    total_days = (today - start_date).days

    sample_event_titles = [
        ("Out-of-Trend Dissolution Q(45) in Atorvastatin Stage II Release", "OOS", "Critical", "QC Laboratory"),
        ("Foreign Particulate Matter Detected During Primary Packaging Inspection", "Deviation", "Major", "Packaging"),
        ("High-Shear Granulator Granulation Moisture Reading Excursion", "Deviation", "Major", "Manufacturing Line"),
        ("Air Handling Unit (AHU-04) Differential Pressure Sensor Drift", "Excursion", "Minor", "Environmental Monitoring"),
        ("Customer Complaint: Broken Tablet Core Inside Blister Pocket", "Complaint", "Major", "Customer Complaint"),
        ("Fette 2090 Tablet Press Compression Force Fluctuation", "Deviation", "Major", "Manufacturing Line"),
        ("HPLC Column Pressure Excursion During Assay Testing", "OOS", "Minor", "QC Laboratory"),
        ("Microbiological Environmental Settle Plate CFU Count Excursion in Grade B Room", "Excursion", "Critical", "Environmental Monitoring"),
        ("Internal Audit Observation: Calibration Interval Overdue on Balance BAL-08", "Audit Finding", "Minor", "Internal Audit"),
        ("Raw Material Excipient Lot Particle Size Distribution D50 Excursion", "Deviation", "Major", "QC Laboratory"),
        ("Secondary Cartoner Vision Sensor Missed Lot Code Verification", "Deviation", "Minor", "Packaging"),
        ("Water for Injection (WFI) Loop TOC Spike in Loop 2 Sample Point", "Excursion", "Major", "Environmental Monitoring"),
        ("Temperature Excursion in Cold Storage Stability Chamber STAB-03", "Excursion", "Major", "QC Laboratory"),
        ("Regulatory Inspection Finding: Document Archival Retrieval Latency", "Audit Finding", "Minor", "Regulatory Inspection"),
        ("Blister Sealing Station Heat Platen Temperature Drop Below Lower Spec", "Deviation", "Major", "Packaging")
    ]

    for i in range(85):
        event_counter += 1
        t_info = sample_event_titles[i % len(sample_event_titles)]
        
        # Determine event date across 2023-2026
        day_offset = int((i / 85.0) * total_days)
        ev_date = start_date + timedelta(days=day_offset)
        
        # Records in 2023-2025 are mostly Closed; 2026 records have Open, Under Investigation, CAPA In Progress
        is_historical = ev_date < date(2026, 1, 1)
        if is_historical:
            status = "Closed"
            closed_dt = ev_date + timedelta(days=random.randint(12, 35))
            is_overdue = (closed_dt - ev_date).days > (15 if t_info[2] == "Critical" else (30 if t_info[2] == "Major" else 45))
        else:
            # 2026 distribution
            status_choices = ["Open", "Under Investigation", "CAPA In Progress", "Pending Effectiveness", "Closed"]
            status = random.choice(status_choices)
            if status == "Closed":
                closed_dt = ev_date + timedelta(days=random.randint(10, 25))
                is_overdue = False
            else:
                closed_dt = None
                # Check if past target due date
                target_due = ev_date + timedelta(days=(15 if t_info[2] == "Critical" else (30 if t_info[2] == "Major" else 45)))
                is_overdue = today > target_due

        target_due = ev_date + timedelta(days=(15 if t_info[2] == "Critical" else (30 if t_info[2] == "Major" else 45)))
        ext_count = 1 if (i % 6 == 0 and status != "Closed") else 0
        if ext_count > 0:
            target_due += timedelta(days=15)

        event_no = f"QEV-{ev_date.year}-{event_counter}"
        prod_selected = product_names[i % len(product_names)]
        batch_no = f"B{26000 + (i * 3)}" if ev_date.year == 2026 else f"B{25000 + (i * 3)}" if ev_date.year == 2025 else f"B{24000 + (i * 3)}"

        q_ev = QualityEvent(
            event_no=event_no,
            title=f"{t_info[0]} (Lot #{batch_no})",
            event_type=t_info[1],
            source=t_info[3],
            severity=t_info[2],
            status=status,
            department=departments[i % len(departments)],
            site_name=sites[i % len(sites)],
            product_name=prod_selected,
            batch_no=batch_no,
            lot_no=f"LOT-MCC-{8000 + i}",
            equipment_name="Fette 2090 Tablet Press" if i % 2 == 0 else "Diosna Rapid Mixer Granulator",
            reported_date=ev_date,
            original_due_date=ev_date + timedelta(days=30),
            target_due_date=target_due,
            closed_date=closed_dt,
            triage_assessment=f"Initial risk assessment performed under SOP-QA-101. Potential CQA impact evaluated for {prod_selected}.",
            immediate_containment="Affected batch segregated and physically quarantined with electronic quarantine lock in ERP." if status != "Closed" else "Quarantine executed and subsequently resolved upon root cause remediation.",
            owner="Quality Unit Investigator",
            is_overdue=is_overdue,
            extension_count=ext_count
        )
        db.add(q_ev)
        await db.flush()
        qms_events.append(q_ev)

        # 2. Downstream Investigation for Major and Critical events
        if t_info[2] in ["Critical", "Major"] and i % 3 != 0:
            inv_counter += 1
            inv_no = f"INV-{ev_date.year}-{inv_counter}"
            inv_status = "Closed" if status == "Closed" else ("Under QA Review" if status == "CAPA In Progress" else "In Progress")
            is_lab = (t_info[1] == "OOS")
            
            inv = Investigation(
                investigation_no=inv_no,
                event_id=q_ev.id,
                title=f"Investigation for {q_ev.title}",
                investigation_type="Phase I Laboratory" if is_lab else "Phase II Manufacturing",
                status=inv_status,
                lead_investigator="Senior QA Investigator",
                department=q_ev.department,
                assigned_date=ev_date + timedelta(days=1),
                original_due_date=ev_date + timedelta(days=15),
                due_date=ev_date + timedelta(days=15 if ext_count == 0 else 30),
                closed_date=closed_dt,
                test_parameter="Dissolution Q(45)" if is_lab else "Particle Size / Weight Variation",
                initial_result="78.2% (OOS, LSL 80.0%)" if is_lab else "514.2 mg (OOT, Limit 510 mg)",
                specification_limits="80.0% - 100.0%" if is_lab else "485.0 mg - 515.0 mg",
                retest_results=["78.4%", "78.1%", "78.5% (Retest Confirmed OOS)"] if is_lab else ["513.8 mg", "514.5 mg"],
                lab_error_identified=False,
                lab_error_details="No analyst error, glassware contamination, or instrument calibration offset identified in QC Lab Phase I check." if is_lab else None,
                manufacturing_hypothesis="Granulation moisture excursion and excipient lot particle size divergence confirmed as probable cause.",
                findings_summary="Phase II manufacturing investigation confirmed granulation sensor drift on Granulator EQ-GRA-03.",
                lot_disposition="Quarantine" if status != "Closed" else "Rework / Approved Disposition",
                is_overdue=is_overdue and status != "Closed",
                extension_count=ext_count
            )
            db.add(inv)
            await db.flush()
            investigations.append(inv)
            q_ev.linked_investigation_id = inv.id

            # 3. Root Cause Analysis (RCA) for the Investigation
            rca_counter += 1
            rca_no = f"RCA-{ev_date.year}-{rca_counter}"
            primary_cat = rca_categories[i % len(rca_categories)]
            
            rca = RCARecord(
                rca_no=rca_no,
                investigation_id=inv.id,
                event_id=q_ev.id,
                title=f"RCA for {inv_no}: {t_info[0]}",
                methodology="5-Whys" if i % 2 == 0 else "Fishbone (6M)",
                status="Approved" if inv_status == "Closed" else "Under Review",
                primary_category=primary_cat,
                root_cause_statement=f"Direct root cause identified in {primary_cat}: Uncalibrated sensor feedback loop led to unmonitored parameter drift.",
                contributing_factors=[
                    "Preventive maintenance schedule overdue by 14 days",
                    "Supplier raw material certificate of analysis discrepancy",
                    "Shift change handover communication gap"
                ],
                five_whys_data={
                    "why_1": "Why did dissolution test fail? -> Tablet disintegration was delayed past 15 minutes.",
                    "why_2": "Why was disintegration delayed? -> Tablet hardness exceeded upper control limit by 2.4 kP.",
                    "why_3": "Why was hardness excessive? -> Granule moisture was 0.8% below nominal drying target.",
                    "why_4": "Why was moisture below target? -> Fluid bed dryer ran 6 minutes past endpoint.",
                    "why_5": "Why did dryer run past endpoint? -> Exhaust humidity transmitter sensor calibration had drifted."
                },
                fishbone_data={
                    "man": ["Operator was working first solo shift on line", "Training on revised SOP-MFG-115 incomplete"],
                    "machine": ["Fluid bed dryer moisture probe overdue for calibration", "Exhaust damper valve sticking intermittently"],
                    "material": ["Microcrystalline cellulose Lot LOT-MCC-8821 had fine particle fraction of 45%"],
                    "method": ["In-process moisture check frequency was once per 2 hours instead of hourly"],
                    "measurement": ["QC moisture analyzer LOD test method calibration variance of 0.2%"],
                    "milieu": ["Cleanroom relative humidity dropped to 28% during winter weather surge"]
                },
                lead_analyst="Operational Excellence Lead",
                target_completion_date=ev_date + timedelta(days=10),
                completed_date=closed_dt or (ev_date + timedelta(days=9)),
                approved_by="Quality Assurance Director" if inv_status == "Closed" else None
            )
            db.add(rca)
            await db.flush()
            rcas.append(rca)
            inv.linked_rca_id = rca.id
            q_ev.linked_rca_id = rca.id

            # 4. Scheduled or Completed Effectiveness Check
            eff_counter += 1
            eff_no = f"EFF-{ev_date.year}-{eff_counter}"
            
            # Seed a realistic mix of Effective, Ineffective, and Scheduled checks
            if is_historical:
                is_failed_check = (i % 7 == 0)  # Injected failed effectiveness checks for realistic compliance metrics!
                eff_status = "Ineffective" if is_failed_check else "Effective"
                eff_completed = closed_dt or (ev_date + timedelta(days=90))
            else:
                eff_status = "Scheduled" if status != "Closed" else "In Progress"
                eff_completed = None
                is_failed_check = False

            eff = EffectivenessCheck(
                check_no=eff_no,
                capa_id=f"CAPA-{ev_date.year}-{500 + i}",
                capa_no=f"CAPA-{ev_date.year}-{500 + i}",
                title=f"90-Day Post-Implementation Verification for {event_no}",
                scheduled_interval_days=90,
                scheduled_date=ev_date + timedelta(days=90),
                completed_date=eff_completed,
                criteria="Zero recurrent out-of-specification or out-of-trend events over 90 days; Process Capability Index Cpk >= 1.33 across 30 consecutive batches.",
                check_method="Statistical Cpk Evaluation" if i % 2 == 0 else "Zero Recurrence Over 90 Days",
                status=eff_status,
                evaluator="QA Validation Lead",
                evidence_summary="Statistical batch evaluation confirmed Cpk recovered to 1.48 with zero Nelson violations." if eff_status == "Effective" else (
                    "Recurrent dissolution drift identified in subsequent campaign batch B26042. Root cause corrective action deemed insufficient." if eff_status == "Ineffective" else "Awaiting 30-batch sampling completion."
                ),
                recurrence_observed=(eff_status == "Ineffective"),
                failure_reason="Calibration interval adjustment alone was insufficient; excipient supplier specification limit also required revision." if eff_status == "Ineffective" else None,
                follow_up_action_triggered=(eff_status == "Ineffective"),
                follow_up_capa_id=f"CAPA-{ev_date.year}-REOPENED-01" if eff_status == "Ineffective" else None
            )
            db.add(eff)
            await db.flush()
            effectiveness_checks.append(eff)

    # 5. Change Controls (2023-2026)
    sample_changes = [
        ("Granulator Moisture Sensor Upgrade & Digital Telemetry", "Equipment", "Major", "Engineering", "Prior Approval Supplement (PAS)"),
        ("Alternative Excipient Supplier Qualification for Microcrystalline Cellulose", "Packaging / Material", "Major", "Supply Chain", "CBE-30"),
        ("Validation of Revised Disintegration and Dissolution Method SOP-QC-408", "Analytical Method", "Minor", "Quality Control", "Annual Report"),
        ("Cleanroom HVAC HEPA Filter Re-certification and Airflow Rebalancing", "Facility", "Major", "Facilities", "None"),
        ("Fette 2090 Tablet Press Rotary Die Turret Tooling Replacement", "Equipment", "Minor", "Production", "None"),
        ("Automated Continuous Process Verification (CPV) Software Deployment", "Process", "Major", "Quality Assurance", "None"),
        ("Annual SOP Revision Cycle for Deviation Investigation Lifecycle", "SOP / Documentation", "Minor", "Quality Assurance", "None"),
        ("Primary Packaging Blister Seal Temperature Sensor Redundancy Addition", "Equipment", "Critical", "Packaging", "CBE-30")
    ]

    for c_i, c_info in enumerate(sample_changes):
        change_counter += 1
        c_date = date(2024 if c_i < 3 else (2025 if c_i < 6 else 2026), (c_i * 2 % 11) + 1, 10)
        c_status = "Closed" if c_date < date(2026, 1, 1) else ("In Implementation" if c_i % 2 == 0 else "Impact Assessment")
        
        cc = ChangeControl(
            change_no=f"CR-{c_date.year}-{change_counter}",
            title=c_info[0],
            classification=c_info[2],
            change_type=c_info[1],
            status=c_status,
            department=c_info[3],
            initiator="Lead Systems Engineer",
            proposed_date=c_date,
            original_due_date=c_date + timedelta(days=60),
            target_completion_date=c_date + timedelta(days=60),
            actual_completion_date=c_date + timedelta(days=55) if c_status == "Closed" else None,
            description_of_change=f"Implement engineering and procedural change: {c_info[0]}. Required for GxP robustness and defect elimination.",
            justification="Mitigates recurring deviations observed in APQR trend review and enhances process capability.",
            impact_assessment={
                "regulatory_impact": c_info[4],
                "validation_required": True,
                "training_required": True,
                "environmental_health_safety": "Low Risk"
            },
            regulatory_filing_type=c_info[4],
            is_overdue=False,
            extension_count=0
        )
        db.add(cc)
        change_controls.append(cc)

    # 6. Due Date Extension Requests
    ext_reasons = [
        ("Awaiting Third-Party Lab Results", "Specialized contract laboratory dissolution profiling requires additional 10 days for dissolution vessel certification."),
        ("Vendor Component Lead Time", "Replacement calibration probe back-ordered from manufacturer with confirmed shipping date of next Friday."),
        ("Extended Stability Pulls", "Accelerated 40C/75% RH stability chamber sample pull scheduled for 60-day interval requires 14-day testing window."),
        ("Resource Constraints", "Lead investigator assigned to urgent regulatory pre-approval inspection audit.")
    ]

    for ext_i in range(12):
        ext_counter += 1
        r_type = "Deviation" if ext_i % 2 == 0 else "CAPA"
        rec_no = f"DEV-2026-{1001 + ext_i}" if r_type == "Deviation" else f"CAPA-2026-{501 + ext_i}"
        r_info = ext_reasons[ext_i % len(ext_reasons)]
        ext_status = "APPROVED" if ext_i <= 7 else ("PENDING" if ext_i <= 10 else "REJECTED")

        orig_due = today - timedelta(days=ext_i * 2)
        req_due = orig_due + timedelta(days=15)

        ext_req = ExtensionRequest(
            extension_no=f"EXT-2026-{ext_counter}",
            record_type=r_type,
            record_id=f"rec_uuid_{ext_i}",
            record_no=rec_no,
            original_due_date=orig_due,
            current_due_date=orig_due if ext_status != "APPROVED" else req_due,
            requested_due_date=req_due,
            extension_days=15,
            justification_category=r_info[0],
            detailed_reason=r_info[1],
            status=ext_status,
            requested_by="QA Investigator Lead",
            reviewed_by="QA Director" if ext_status != "PENDING" else None,
            reviewed_at=datetime.now(timezone.utc) - timedelta(days=1) if ext_status != "PENDING" else None,
            review_comments="Justification substantiated by contract laboratory notice." if ext_status == "APPROVED" else (
                "Insufficient justification for delay. Prioritize internal laboratory testing." if ext_status == "REJECTED" else None
            )
        )
        db.add(ext_req)
        extension_requests.append(ext_req)

    # 7. Quality by Design (QbD) and ICH Guideline Mapping
    qbd_templates = [
        ("Atorvastatin Tablets", "PRD-ATV", "ICH Q8(R2)", "Section 2.4 Design Space", "Dissolution Q(45)", "Granulation Moisture (%)", "1.5% - 3.0%", "1.0% - 3.5%", "Inline NIR moisture probe with automated feedback cutoff", 8, 3, 2),
        ("Atorvastatin Tablets", "PRD-ATV", "ICH Q8(R2)", "Section 2.3 Manufacturing Process", "Hardness (kP)", "Main Compression Force (kN)", "14.0 - 18.0 kN", "12.0 - 20.0 kN", "Strain gauge load cell monitoring with automatic reject gate", 7, 2, 2),
        ("Metformin ER Tablets", "PRD-MET", "ICH Q9(R1)", "Section 4.3 Risk Assessment (FMEA)", "Weight Variation (mg)", "Feeder Frame Speed (RPM)", "25 - 45 RPM", "20 - 50 RPM", "Tachometer lock with interlock on tablet press rotation speed", 8, 4, 2),
        ("Omeprazole DR Capsules", "PRD-OME", "ICH Q8(R2)", "Section 2.5 Control Strategy", "Acid Resistance (%)", "Enteric Polymer Spray Rate (g/min)", "45 - 65 g/min", "40 - 70 g/min", "Peristaltic pump load-cell gravimetric continuous logging", 9, 2, 1),
        ("Amlodipine Besylate", "PRD-AML", "ICH Q10", "Section 3.1 Process Performance Monitoring", "Assay (%)", "Final Blend Time (min)", "12 - 18 min", "10 - 22 min", "Validated tumble blender PLC cycle timer with keycard lockout", 8, 2, 2),
        ("Losartan Potassium", "PRD-LOS", "ICH Q11", "Section 5.1 Critical Steps & Intermediates", "Related Substances Total (%)", "Crystallization Temperature (C)", "18 - 24 C", "15 - 28 C", "Dual calibrated RTD PT100 temperature sensors in reaction vessel", 9, 3, 2),
        ("Rosuvastatin Calcium", "PRD-ROS", "ICH Q12", "Section 3.1 Post-Approval Change Management", "Dissolution Q(45)", "Lubrication Blend Duration (min)", "3 - 5 min", "2 - 6 min", "Established Conditions (ECs) registered in Module 3.2.P.2", 7, 2, 2),
        ("All Oral Solid Dosage Forms", "PORTFOLIO", "ICH Q9(R1)", "Section 5 Risk Communication", "Batch Uniformity", "Raw Material Particle Size D50", "20 - 35 um", "15 - 40 um", "Mandatory Supplier Certificate of Analysis verified prior to release", 8, 4, 3)
    ]

    for qbd_i, q_tmpl in enumerate(qbd_templates):
        s_score, o_score, d_score = q_tmpl[9], q_tmpl[10], q_tmpl[11]
        rpn = s_score * o_score * d_score
        qbd = QbDRecord(
            qbd_no=f"QBD-2026-{101 + qbd_i}",
            product_name=q_tmpl[0],
            product_code=q_tmpl[1],
            ich_guideline=q_tmpl[2],
            guideline_section=q_tmpl[3],
            cqa_name=q_tmpl[4],
            cpp_name=q_tmpl[5],
            proven_acceptable_range=q_tmpl[6],
            design_space_limits=q_tmpl[7],
            control_strategy=q_tmpl[8],
            risk_assessment_method="FMEA",
            severity_score=s_score,
            occurrence_score=o_score,
            detection_score=d_score,
            rpn_score=rpn,
            status="VALIDATED" if rpn < 80 else "REVIEW_REQUIRED"
        )
        db.add(qbd)
        qbd_records.append(qbd)

    # 8. 21 CFR Part 11 Audit Trail Entries
    audit_samples = [
        ("CREATE_EVENT", "QualityEvent", "QEV-2026-101", "QA Specialist Sarah Chen", "Quality", "Initial registration of Out-of-Trend Dissolution excursion for Batch B26029."),
        ("INITIATE_INVESTIGATION", "Investigation", "INV-2026-201", "QA Manager David Miller", "Quality", "Assigned Phase II manufacturing investigation to Senior Investigator."),
        ("EXECUTE_RCA", "RCARecord", "RCA-2026-301", "Lead Engineer Michael Ross", "Manufacturing", "Completed 5-Whys analysis identifying granulator humidity transmitter calibration offset."),
        ("APPROVE_CAPA", "CAPA", "CAPA-2026-501", "QA Director Elena Rostova", "Admin", "Approved CAPA-2026-501 with mandatory 90-day effectiveness verification schedule."),
        ("APPROVE_EXTENSION", "ExtensionRequest", "EXT-2026-601", "QA Director Elena Rostova", "Admin", "Approved 15-day SLA extension pending third-party reference standard receipt."),
        ("RECORD_EFFECTIVENESS", "EffectivenessCheck", "EFF-2026-501", "Validation Lead Sarah Chen", "Quality", "Completed statistical capability check: Cpk 1.48, zero recurrences over 90 days.")
    ]

    for a_action, a_ent, a_id, a_user, a_role, a_reason in audit_samples:
        audit_entry = AuditLog(
            action=a_action,
            entity_type=a_ent,
            entity_id=a_id,
            performed_by=a_user,
            user_role=a_role,
            reason=a_reason,
            is_agent=False,
            timestamp=datetime.now(timezone.utc) - timedelta(days=random.randint(1, 15))
        )
        db.add(audit_entry)

    await db.commit()
    print("QMS Multi-Year Foundation Seeded Successfully!")
    return {
        "status": "SUCCESS",
        "events_count": len(qms_events),
        "investigations_count": len(investigations),
        "rcas_count": len(rcas),
        "change_controls_count": len(change_controls),
        "effectiveness_checks_count": len(effectiveness_checks),
        "extension_requests_count": len(extension_requests),
        "qbd_records_count": len(qbd_records)
    }
