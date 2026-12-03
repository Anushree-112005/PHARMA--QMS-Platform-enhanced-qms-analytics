import random
from datetime import datetime, date, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from backend.app.models.quality import (
    Site, Line, Equipment, Product, Specification, Batch, BatchStep, Measurement,
    Supplier, Material, MaterialLot, Deviation, CAPA
)
from backend.app.models.manufacturing import OEEData, YieldData, DriftAlert
from backend.app.models.regulatory import Submission, CTDChecklistItem, Registration, Commitment
from backend.app.models.supply import DemandHistory, Forecast, Inventory, CapacityPlan, PurchaseOrder
from backend.app.models.job import ValidationJob, Document, SystemEvent
from backend.app.models.agent import AgentRun, AgentStep, Evidence, Recommendation
from backend.app.models.audit import AuditLog

async def seed_database(db: AsyncSession):
    """
    Populates full synthetic dataset with injected anomalies for all four AI modules.
    Follows Section 5 specifications.
    """
    # Check if already seeded
    check = await db.execute(select(func.count(Product.id)))
    if check.scalar() > 0:
        return {"status": "ALREADY_SEEDED"}

    print("Seeding Pharma Intelligence Foundation...")

    # 1. Sites and Lines
    site_nj = Site(name="New Jersey Sterile Facility", location="Bridgewater, NJ, USA", regulatory_status="VALIDATED")
    site_eu = Site(name="Dublin Oral Solid Dosage Plant", location="Dublin, Ireland", regulatory_status="VALIDATED")
    db.add_all([site_nj, site_eu])
    await db.flush()

    line_pack = Line(site_id=site_eu.id, name="Line 1 - High-Speed Packaging", line_type="Packaging", status="OPERATIONAL")
    line_gran = Line(site_id=site_eu.id, name="Line 2 - High-Shear Granulation", line_type="Granulation", status="OPERATIONAL")
    line_comp = Line(site_id=site_eu.id, name="Line 3 - Rotary Tablet Compression", line_type="Compression", status="OPERATIONAL")
    db.add_all([line_pack, line_gran, line_comp])
    await db.flush()

    # 2. Equipment (with one deliberately OVERDUE equipment)
    today = date.today()
    eq1 = Equipment(line_id=line_gran.id, name="Fluid Bed Dryer FBD-01", equipment_type="Dryer", serial_no="EQ-FBD-01", calibration_due_date=today + timedelta(days=90), status="CALIBRATED")
    eq2 = Equipment(line_id=line_comp.id, name="Fette Tablet Press 2090", equipment_type="Tablet Press", serial_no="EQ-FET-02", calibration_due_date=today + timedelta(days=45), status="CALIBRATED")
    eq_overdue = Equipment(line_id=line_gran.id, name="Diosna Rapid Mixer Granulator", equipment_type="Granulator", serial_no="EQ-GRA-03", calibration_due_date=today - timedelta(days=14), status="OVERDUE")
    db.add_all([eq1, eq2, eq_overdue])
    await db.flush()

    # 3. Suppliers, Materials & Lots (with one deliberately bad lot)
    sup_pharma = Supplier(name="PharmaPure Ingredients Ltd", code="SUP-PPL", risk_score=14.2, status="APPROVED", on_time_delivery_pct=98.5)
    sup_global = Supplier(name="Global Excipients Corp", code="SUP-GEC", risk_score=38.6, status="APPROVED", on_time_delivery_pct=88.2)
    db.add_all([sup_pharma, sup_global])
    await db.flush()

    mat_api = Material(code="MAT-ATV", name="Atorvastatin Calcium Trihydrate", category="API")
    mat_mcc = Material(code="MAT-MCC", name="Microcrystalline Cellulose PH-102", category="Excipient")
    mat_mg = Material(code="MAT-MGS", name="Magnesium Stearate NF", category="Excipient")
    db.add_all([mat_api, mat_mcc, mat_mg])
    await db.flush()

    lot_good = MaterialLot(lot_no="LOT-MCC-8100", material_id=mat_mcc.id, supplier_id=sup_pharma.id, expiry_date=today + timedelta(days=365), attributes={"particle_size_d50": 24.5, "moisture_pct": 3.2}, coa_verified=True, status="RELEASED")
    lot_bad = MaterialLot(lot_no="LOT-MCC-8821", material_id=mat_mcc.id, supplier_id=sup_global.id, expiry_date=today + timedelta(days=300), attributes={"particle_size_d50": 45.8, "moisture_pct": 5.8}, coa_verified=False, status="ON_HOLD", hold_reason="Particle size d50 excursion exceeding 35um limit; correlated with tablet dissolution failure")
    db.add_all([lot_good, lot_bad])
    await db.flush()

    # 4. 10 Products with CQAs and Specifications
    product_catalogue = [
        ("Atorvastatin Tablets", "PRD-ATV", "500 mg", "Cardiovascular"),
        ("Metformin ER Tablets", "PRD-MET", "1000 mg", "Antidiabetic"),
        ("Amlodipine Besylate", "PRD-AML", "10 mg", "Antihypertensive"),
        ("Omeprazole DR Capsules", "PRD-OME", "40 mg", "Gastrointestinal"),
        ("Losartan Potassium", "PRD-LOS", "100 mg", "Cardiovascular"),
        ("Sertraline HCl", "PRD-SER", "50 mg", "CNS"),
        ("Levothyroxine Sodium", "PRD-LEV", "100 mcg", "Endocrine"),
        ("Rosuvastatin Calcium", "PRD-ROS", "20 mg", "Cardiovascular"),
        ("Ciprofloxacin HCl", "PRD-CIP", "500 mg", "Anti-infective"),
        ("Montelukast Sodium", "PRD-MON", "10 mg", "Respiratory"),
    ]

    cqa_templates = [
        ("Assay (%)", 100.0, 95.0, 105.0),
        ("Dissolution Q(45)", 90.0, 80.0, 100.0),
        ("Uniformity of Dosage Units (AV)", 5.0, 0.0, 15.0),
        ("Moisture Content (%)", 2.0, 0.5, 3.5),
        ("Hardness (kP)", 12.0, 8.0, 16.0),
        ("Disintegration Time (min)", 8.0, 2.0, 15.0),
        ("Related Substances Total (%)", 0.4, 0.0, 1.0),
        ("Friability (%)", 0.3, 0.0, 0.8),
        ("Weight Variation (mg)", 500.0, 485.0, 515.0),
        ("Particle Size D90 (um)", 85.0, 60.0, 110.0),
    ]

    products = []
    for name, code, strength, desc_cat in product_catalogue:
        p = Product(name=name, code=code, strength=strength, description=desc_cat)
        db.add(p)
        products.append(p)
    await db.flush()

    # Specifications
    specs = []
    for p in products:
        for cqa_name, target, lsl, usl in cqa_templates:
            sp = Specification(
                product_id=p.id,
                parameter_name=cqa_name,
                target_value=target,
                lsl=lsl,
                usl=usl,
                lcl=round(target - 0.7 * (target - lsl), 2),
                ucl=round(target + 0.7 * (usl - target), 2),
                unit="%",
                is_cqa=True
            )
            specs.append(sp)
            db.add(sp)
    await db.flush()

    # 5. Batches & Measurements (30+ batches per product with injected drift on PRD-ATV and PRD-MET)
    now_dt = datetime.now(timezone.utc)
    for p_idx, prod in enumerate(products):
        inject_drift = (prod.code in ["PRD-ATV", "PRD-MET"])
        for b_i in range(1, 33):
            batch_no = f"B{26000 + b_i}" if p_idx == 0 else f"B{26100 + (p_idx * 40) + b_i}"
            b_status = "ON_HOLD" if (inject_drift and b_i >= 29) else "RELEASED"
            batch = Batch(
                batch_no=batch_no,
                product_id=prod.id,
                line_id=line_comp.id,
                start_time=now_dt - timedelta(days=90 - b_i * 2),
                end_time=now_dt - timedelta(days=89 - b_i * 2),
                status=b_status,
                batch_size=100000.0
            )
            db.add(batch)
            await db.flush()

            # Measurements for Dissolution and Weight
            diss_base = 91.5
            # Injected downward drift on dissolution for PRD-ATV from batch 22 onward
            if prod.code == "PRD-ATV" and b_i >= 22:
                diss_base -= (b_i - 21) * 1.15  # drops down toward and below 80% LSL
            
            diss_val = round(diss_base + random.gauss(0, 0.4), 2)
            m_status = "OOS" if diss_val < 80.0 else ("REVIEW" if diss_val < 83.0 else "PASS")
            
            m1 = Measurement(
                batch_id=batch.id,
                product_id=prod.id,
                cqa_name="Dissolution Q(45)",
                reading=diss_val,
                timestamp=batch.start_time + timedelta(hours=4),
                status=m_status,
                step_name="Compression Quality Check"
            )

            # Weight variation drift for PRD-MET
            wt_base = 500.0
            if prod.code == "PRD-MET" and b_i >= 24:
                wt_base += (b_i - 23) * 1.8  # upward weight trend violating Nelson Rule 2 & 3
            wt_val = round(wt_base + random.gauss(0, 1.2), 1)

            m2 = Measurement(
                batch_id=batch.id,
                product_id=prod.id,
                cqa_name="Weight Variation (mg)",
                reading=wt_val,
                timestamp=batch.start_time + timedelta(hours=2),
                status="REVIEW" if wt_val > 512.0 else "PASS",
                step_name="Tablet Press Online Check"
            )
            db.add_all([m1, m2])

    # 6. Deviations and CAPAs (50 seeded)
    for dev_i in range(1, 51):
        is_hero = (dev_i == 1)
        sev = "Critical" if (is_hero or dev_i % 7 == 0) else ("Major" if dev_i % 2 == 0 else "Minor")
        st = "Open" if dev_i <= 18 else "Closed"
        d_no = f"DEV-2026-{1000 + dev_i}"
        
        dev = Deviation(
            deviation_no=d_no,
            title="Out-of-Trend Dissolution Q(45) in Atorvastatin Stage II Release" if is_hero else f"Quality excursion in packaging unit seal integrity #{dev_i}",
            severity=sev,
            status=st,
            due_date=today + timedelta(days=15 if st == "Open" else -30),
            product_id=products[0].id if is_hero else products[dev_i % len(products)].id,
            batch_no="B26029" if is_hero else f"B260{10 + (dev_i % 20)}",
            lot_no="LOT-MCC-8821" if is_hero else None,
            probable_root_cause="Micro-fine excipient particle size excursion & granulator calibration offset" if is_hero else None,
            is_overdue=(dev_i % 10 == 0)
        )
        db.add(dev)
        await db.flush()

        # Seed linked CAPA
        if dev_i <= 35:
            capa = CAPA(
                capa_no=f"CAPA-2026-{500 + dev_i}",
                title=f"Corrective action: {dev.title[:60]}",
                deviation_id=dev.id,
                category="Corrective" if dev_i % 3 != 0 else "Preventive",
                status="Open" if dev.status == "Open" else "Closed",
                action_plan="Quarantine suspect material lots, calibrate granulator RPM sensor, update SOP-PRD-401.",
                due_date=today + timedelta(days=30 if dev.status == "Open" else -15)
            )
            db.add(capa)

    # 7. Manufacturing OEE, Yield and Drift Alerts
    for d_offset in range(14, -1, -1):
        dt = today - timedelta(days=d_offset)
        for line in [line_pack, line_gran, line_comp]:
            avail = round(random.uniform(0.85, 0.96), 3)
            perf = round(random.uniform(0.82, 0.94), 3)
            qual = round(random.uniform(0.96, 0.99), 3)
            oee_val = round(avail * perf * qual * 100.0, 1)
            oee_rec = OEEData(
                line_id=line.id,
                date=dt,
                shift="Shift 1",
                availability=round(avail * 100, 1),
                performance=round(perf * 100, 1),
                quality=round(qual * 100, 1),
                oee=oee_val,
                downtime_minutes=round((1.0 - avail) * 480.0, 1),
                speed_loss_minutes=round((1.0 - perf) * 400.0, 1),
                defect_count=int((1.0 - qual) * 1200)
            )
            db.add(oee_rec)

    drift_alert = DriftAlert(
        product_id=products[0].id,
        cqa_name="Dissolution Q(45)",
        line_id=line_comp.id,
        rule_triggered="Nelson Rule 2: 9 consecutive batches below process mean",
        first_detected_batch="B26022",
        confidence=0.94,
        status="ACTIVE",
        recommended_action="Immediate hold on lot LOT-MCC-8821 and granulator EQ-GRA-03 calibration check."
    )
    db.add(drift_alert)

    # 8. Regulatory Submissions, Checklist, Registrations (20), Commitments (15)
    sub = Submission(
        product_id=products[0].id,
        dossier_name="Atorvastatin 500mg EU Variation Type II",
        submission_type="Type II Variation",
        market="EU",
        authority="EMA",
        status="In Preparation",
        readiness_score=82.4,
        target_date=today + timedelta(days=60)
    )
    db.add(sub)
    await db.flush()

    ctd_items = [
        ("Module 1", "1.2", "Application Form", "COMPLETE"),
        ("Module 2", "2.3", "Quality Overall Summary", "COMPLETE"),
        ("Module 3", "3.2.S.2", "Manufacture of Drug Substance", "COMPLETE"),
        ("Module 3", "3.2.P.5.1", "Specification Validation & Batch Analysis", "PARTIAL"),
        ("Module 3", "3.2.P.8", "Stability Summary and Conclusions", "MISSING"),
    ]
    for m_mod, sec, title, st in ctd_items:
        db.add(CTDChecklistItem(submission_id=sub.id, ctd_module=m_mod, section_number=sec, section_title=title, status=st))

    # 20 Registrations
    authorities = [("US", "FDA"), ("EU", "EMA"), ("UK", "MHRA"), ("JP", "PMDA"), ("WHO", "WHO")]
    for reg_i in range(1, 21):
        mkt, auth = authorities[reg_i % len(authorities)]
        exp_days = 45 if reg_i <= 3 else (180 + reg_i * 30)
        reg = Registration(
            product_id=products[reg_i % len(products)].id,
            market=mkt,
            authority=auth,
            registration_no=f"REG-{auth}-202{reg_i}-99",
            status="EXPIRING_SOON" if exp_days <= 60 else "ACTIVE",
            approval_date=today - timedelta(days=700),
            expiry_date=today + timedelta(days=exp_days)
        )
        db.add(reg)

    # 15 Commitments
    for com_i in range(1, 16):
        due = today + timedelta(days=20 if com_i <= 3 else (60 + com_i * 25))
        com = Commitment(
            product_id=products[com_i % len(products)].id,
            source_doc=f"Post-approval commitment letter ref #{100+com_i}",
            commitment_text=f"Submit 24-month long-term stability data under Zone IVb storage conditions for batch verification.",
            owner="Stability Program Lead",
            due_date=due,
            status="AT_RISK" if com_i <= 2 else "OPEN",
            missing_risk=(com_i <= 2)
        )
        db.add(com)

    # 9. Supply Chain: 104 Weeks Demand, Forecast, Inventory (40 SKUs)
    for p_idx, p in enumerate(products):
        for dose in ["100mg", "200mg", "500mg", "1000mg"]:
            sku = f"SKU-{p.code[4:]}-{dose}"
            base_demand = random.uniform(800.0, 3500.0)
            
            # Stock & Inventory
            is_stockout_risk = (sku == "SKU-ATV-500mg" or sku == "SKU-MET-1000mg")
            stock = base_demand * (1.2 if is_stockout_risk else 5.5)
            lead_time = 30
            doc = round((stock / (base_demand / 7.0)), 1)
            
            inv = Inventory(
                sku=sku,
                product_id=p.id,
                current_stock_units=round(stock, 1),
                safety_stock_units=round(base_demand * 1.5, 1),
                reorder_point_units=round(base_demand * 4.0, 1),
                days_of_cover=doc,
                lead_time_days=lead_time,
                status="STOCKOUT_RISK" if is_stockout_risk else "HEALTHY"
            )
            db.add(inv)

            # Demand history (recent 8 weeks)
            for w in range(1, 9):
                dh = DemandHistory(
                    sku=sku,
                    product_id=p.id,
                    week_num=w,
                    record_date=today - timedelta(weeks=9 - w),
                    quantity_actual=round(base_demand + random.gauss(0, base_demand * 0.08), 1)
                )
                db.add(dh)

    # 10. Initial Cross-Module System Events
    evt1 = SystemEvent(
        module="Quality",
        event_type="LOT_ON_HOLD",
        title="Raw Material Lot LOT-MCC-8821 Placed on QA Hold",
        description="Quarantine triggered due to particle size excursion D50 = 45.8 um.",
        severity="HIGH",
        payload={"lot_no": "LOT-MCC-8821", "material": "Microcrystalline Cellulose"}
    )
    evt2 = SystemEvent(
        module="Manufacturing",
        event_type="DRIFT_DETECTED",
        title="Nelson Rule 2 Drift on Compression Line 3",
        description="Consecutive low dissolution values detected starting at Batch B26022.",
        severity="HIGH",
        payload={"line": "Line 3", "rule": "Nelson Rule 2"}
    )
    evt3 = SystemEvent(
        module="Supply",
        event_type="STOCKOUT_RISK",
        title="Days of Cover Alert: SKU-ATV-500mg below 15 days",
        description="Release hold on Batch B26029 reduces available supply below safety stock threshold.",
        severity="HIGH",
        payload={"sku": "SKU-ATV-500mg", "days_of_cover": 8.4}
    )
    db.add_all([evt1, evt2, evt3])

    # 11. Initial Audit Log
    log = AuditLog(
        action="DATABASE_INITIALIZED",
        entity_type="SYSTEM",
        entity_id="SYS_BOOTSTRAP",
        performed_by="system",
        user_role="Admin",
        reason="Initial synthetic data seed execution conforming to Blueprint Section 5",
        timestamp=datetime.now(timezone.utc)
    )
    db.add(log)

    await db.commit()
    print("Database seeding completed successfully.")
    return {"status": "SUCCESS", "products_seeded": len(products)}
