import urllib.request
import urllib.parse
import json
import time

BASE_URL = "http://127.0.0.1:8000/api/v1"

def login(username, password):
    data = urllib.parse.urlencode({"username": username, "password": password}).encode("utf-8")
    req = urllib.request.Request(
        f"{BASE_URL}/auth/token",
        data=data,
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode("utf-8"))["access_token"]

def api_call(path, method="GET", body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode("utf-8") if body else None
    req = urllib.request.Request(f"{BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            return e.code, json.loads(err_body)
        except Exception:
            return e.code, {"detail": err_body}

def run_acceptance_tests():
    print("=====================================================================")
    print(" PHARMAAI QMS — 12-POINT END-TO-END ACCEPTANCE SUITE")
    print(" Running Example: Paracetamol Tablet 500 mg, Batch PCM-2026-101, Assay 92%")
    print("=====================================================================\n")

    admin_token = login("admin", "adminpassword")
    qc_token = login("qc_analyst", "qcpassword")
    batch_token = login("batch_coord", "batchpassword")
    qa_mgr_token = login("qa_manager", "mgrpassword")
    auditor_token = login("compliance_auditor", "auditorpassword")

    # -------------------------------------------------------------------------
    # TEST 1: Master Data Retrieval
    # -------------------------------------------------------------------------
    print("TEST 1: Master Data Retrieval...")
    status, products = api_call("/qms/master/products", token=admin_token)
    assert status == 200 and len(products) > 0, "Failed to retrieve products"
    prod = products[0]

    status, formulations = api_call(f"/qms/master/formulations?product_id={prod['id']}", token=admin_token)
    assert status == 200 and len(formulations) > 0, "Failed to retrieve formulations"
    form = formulations[0]

    status, depts = api_call("/qms/master/departments", token=admin_token)
    assert status == 200 and len(depts) >= 5, "Failed to retrieve GxP departments"
    qc_dept = next(d for d in depts if d["code"] == "QC")
    prod_dept = next(d for d in depts if d["code"] == "PROD")

    status, specs = api_call(f"/qms/master/specifications?product_id={prod['id']}", token=admin_token)
    assert status == 200 and len(specs) > 0, "Failed to retrieve specifications"
    assay_spec = specs[0]

    print(f"  [PASSED] Product: {prod['name']}, Formulation: {form['code']}, Spec: {assay_spec['parameter_name']} [{assay_spec['lsl']}% - {assay_spec['usl']}%]")

    # -------------------------------------------------------------------------
    # TEST 2: Batch Creation in Batch Register
    # -------------------------------------------------------------------------
    print("\nTEST 2: Batch Creation in Batch Register...")
    unique_batch_no = f"PCM-2026-101-{int(time.time())}"
    status, batch = api_call("/qms/master/batches", method="POST", body={
        "batch_no": unique_batch_no,
        "product_id": prod["id"],
        "product_name": prod["name"],
        "formulation_id": form["id"],
        "formulation_code": form["code"],
        "department_id": prod_dept["id"],
        "department_name": prod_dept["name"],
        "batch_size": 200000,
        "unit": "Tablets",
        "manufacturing_date": "2026-10-20",
        "expiry_date": "2029-10-20"
    }, token=batch_token)
    assert status == 200, f"Failed to create batch: {batch}"
    print(f"  [PASSED] Created batch: {batch['batch_no']} linked to {prod['name']} and {form['code']}")

    # -------------------------------------------------------------------------
    # TEST 3: QC Result Recording & Automated OOS Flagging (92.0% < 95.0%)
    # -------------------------------------------------------------------------
    print("\nTEST 3: QC Result Recording & Automated OOS Flagging (92.0% < 95.0%)...")
    status, lab_test = api_call("/qms/lab-tests", method="POST", body={
        "batch_id": batch["id"],
        "batch_no": batch["batch_no"],
        "product_id": prod["id"],
        "product_name": prod["name"],
        "cqa_name": "Assay (Paracetamol Content)",
        "reading": 92.0,
        "unit": "%",
        "lsl": 95.0,
        "usl": 105.0,
        "target_value": 100.0,
        "sample_id": "SMP-PAR-001",
        "sample_type": "Finished Dosage Tablet",
        "instrument_id": "HPLC-04",
        "test_method": "HPLC Assay Method (IP/USP 2024)",
        "sop_number": "QC-SOP-ASSAY-001",
        "sop_version": "v1.0",
        "analyst": "qc_analyst",
        "equipment_name": "HPLC-04 (Waters Alliance e2695)"
    }, token=qc_token)
    assert status == 200, f"Failed to record lab test: {lab_test}"
    assert lab_test["status"] == "OOS", f"Expected OOS status, got {lab_test['status']}"
    assert "Below lower specification limit" in (lab_test.get("violation_rule") or ""), "OOS rule not flagged"
    print(f"  [PASSED] Test recorded: Reading={lab_test['reading']}%, Status={lab_test['status']}, Rule={lab_test['violation_rule']}")

    # -------------------------------------------------------------------------
    # TEST 4: Direct OOS Event & Investigation Creation
    # -------------------------------------------------------------------------
    print("\nTEST 4: Direct OOS Event & Investigation Creation...")
    test_id = lab_test["id"]
    status, oos_bundle = api_call(f"/qms/lab-tests/{test_id}/create-oos-event", method="POST", body={
        "title": f"Paracetamol assay below specification on batch {batch['batch_no']}",
        "severity": "Major",
        "investigator": "Dr. Sarah Jenkins",
        "immediate_containment": f"Batch {batch['batch_no']} electronically locked in quarantine hold. Retest samples secured."
    }, token=qc_token)
    assert status == 200, f"Failed to create OOS event: {oos_bundle}"
    event = oos_bundle["event"]
    inv = oos_bundle["investigation"]
    print(f"  [PASSED] Quality Event {event['event_no']} & Phase I Investigation {inv['investigation_no']} successfully created")
    print(f"  [PASSED] Sourced reading: {event['initial_result']}, Spec limits: {event['specification_limits']}")

    # -------------------------------------------------------------------------
    # TEST 5: Duplicate Event Prevention
    # -------------------------------------------------------------------------
    print("\nTEST 5: Duplicate Event Prevention...")
    dup_status, dup_res = api_call(f"/qms/lab-tests/{test_id}/create-oos-event", method="POST", body={
        "title": "Duplicate attempt"
    }, token=qc_token)
    assert dup_status == 409, f"Expected 409 Conflict, got {dup_status}"
    print(f"  [PASSED] Duplicate event creation successfully rejected with 409 Conflict")

    # -------------------------------------------------------------------------
    # TEST 6: Investigation Traceability & Physical Inspection Checklist
    # -------------------------------------------------------------------------
    print("\nTEST 6: Investigation Traceability & Physical Inspection Checklist...")
    status, dossier = api_call(f"/qms/investigations/{inv['id']}", token=qc_token)
    assert status == 200, "Failed to fetch investigation dossier"
    assert dossier["linked_lab_test"]["reading"] == 92.0, "Traceability to 92% reading failed"
    print(f"  [PASSED] Investigation references original test reading 92.0% and limits {dossier['linked_lab_test']['lsl']}-{dossier['linked_lab_test']['usl']}%")

    # Record physical inspection
    status, updated_inv = api_call(f"/qms/investigations/{inv['id']}/sections", method="PUT", body={
        "physical_inspection_status": "COMPLETED",
        "physical_inspection_justification": "Physical inspection of tablet cores, container seal integrity, and HPLC glassware completed per Phase I protocol.",
        "physical_inspection_findings": "100 tablets visually inspected. Tablet dimensions and color uniform. Glassware volumetric calibration checked and verified.",
        "new_interview": {
            "person": "Sneha Roy",
            "role": "QC Analyst",
            "statement": "Verified standard preparation and sample dilution. Chromatographic peak shape and retention time normal."
        }
    }, token=qc_token)
    assert status == 200, f"Failed to update sections: {updated_inv}"
    print("  [PASSED] Physical inspection status updated to COMPLETED with mandatory justification and interview logs")

    # -------------------------------------------------------------------------
    # TEST 7: Linking Deviation to Investigation
    # -------------------------------------------------------------------------
    print("\nTEST 7: Linking Deviation to Investigation...")
    status, deviation = api_call(f"/qms/investigations/{inv['id']}/link-deviation", method="POST", body={
        "title": "IBC Bin discharge valve seal abrasion excursion",
        "severity": "Major",
        "probable_root_cause": "Localized blend segregation during IBC bin gravity discharge",
        "justification": "Evidence confirms micro-abrasion on discharge valve causing uneven powder flow rate."
    }, token=qc_token)
    assert status == 200, f"Failed to link deviation: {deviation}"
    print(f"  [PASSED] Deviation {deviation['deviation_no']} linked to Investigation {inv['investigation_no']}")

    # -------------------------------------------------------------------------
    # TEST 8: Linking 6M Fishbone Root Cause Analysis (RCA)
    # -------------------------------------------------------------------------
    print("\nTEST 8: Linking 6M Fishbone Root Cause Analysis (RCA)...")
    status, rca = api_call(f"/qms/investigations/{inv['id']}/link-rca", method="POST", body={
        "title": f"6M Fishbone RCA for {inv['investigation_no']}",
        "methodology": "Fishbone (6M)",
        "primary_category": "Machine / Equipment",
        "root_cause_statement": "Localized blend segregation during IBC bin gravity discharge due to lack of internal flow-deflection baffles.",
        "fishbone_data": {
            "man": ["Analyst training verified current", "Operator followed batch record dispensing sequence"],
            "machine": ["IBC hopper gravity feed angle promotes localized fines accumulation", "Discharge valve operational"],
            "material": ["API particle size D50 within 45-55 microns", "Moisture content normal at 1.8%"],
            "method": ["Blending speed and duration complied with BMR step 4.1"],
            "measurement": ["HPLC Agilent 1260 calibrated; system suitability RSD 0.65%"],
            "milieu": ["Cleanroom Class D temperature 21°C and RH 42% nominal"]
        }
    }, token=qc_token)
    assert status == 200, f"Failed to link RCA: {rca}"
    print(f"  [PASSED] RCA {rca['rca_no']} linked with confirmed root cause: {rca['root_cause_statement']}")

    # -------------------------------------------------------------------------
    # TEST 9: Linking CAPA
    # -------------------------------------------------------------------------
    print("\nTEST 9: Linking CAPA...")
    status, capa = api_call(f"/qms/investigations/{inv['id']}/link-capa", method="POST", body={
        "title": f"CAPA: Baffle retrofit and hopper inspection for {batch['batch_no']}",
        "category": "Corrective & Preventive",
        "action_plan": "Retrofit IBC discharge hoppers with internal anti-segregation baffles; revise preventive maintenance SOP-ENG-204.",
        "effectiveness_check": "Perform blend uniformity sampling on next 3 consecutive commercial batches with RSD <= 3.0%."
    }, token=qc_token)
    assert status == 200, f"Failed to link CAPA: {capa}"
    print(f"  [PASSED] CAPA {capa['capa_no']} linked. Action plan: {capa['action_plan']}")

    # -------------------------------------------------------------------------
    # TEST 10: Linking Change Control
    # -------------------------------------------------------------------------
    print("\nTEST 10: Linking Change Control...")
    status, cc = api_call(f"/qms/investigations/{inv['id']}/link-change-control", method="POST", body={
        "title": "Retrofit IBC discharge hoppers with internal anti-segregation baffles",
        "classification": "Major",
        "change_type": "Equipment",
        "description_of_change": "Install 316L stainless steel internal baffle inserts into IBC hoppers to prevent core-flow powder segregation.",
        "justification": "Prevent recurrence of blend potency segregation identified during OOS investigation."
    }, token=qc_token)
    assert status == 200, f"Failed to link Change Control: {cc}"
    print(f"  [PASSED] Change Control {cc['change_no']} linked to investigation and event")

    # -------------------------------------------------------------------------
    # TEST 11: Security & Separation of Duties Checks
    # -------------------------------------------------------------------------
    print("\nTEST 11: Security & Separation of Duties Checks...")
    # 1. Unauthenticated request rejected (401)
    status, res_401 = api_call("/qms/master/batches", method="POST", body={"batch_no": "TEST"})
    assert status == 401, f"Expected 401, got {status}"
    print("  [PASSED] Unauthenticated mutation blocked (401)")

    # 2. Auditor mutation rejected (403)
    status, res_auditor = api_call(f"/qms/investigations/{inv['id']}/link-deviation", method="POST", body={"title": "Auditor hack"}, token=auditor_token)
    assert status == 403, f"Expected 403 for auditor mutation, got {status}"
    print("  [PASSED] Compliance Auditor mutation blocked (403 Forbidden)")

    # 3. System Administrator cannot sign quality lot disposition (403)
    status, res_admin_disp = api_call(f"/qms/investigations/{inv['id']}/disposition", method="POST", body={
        "lot_disposition": "Reject",
        "reason": "Sysadmin attempt"
    }, token=admin_token)
    assert status == 403, f"Expected 403 for admin lot disposition, got {status}"
    print("  [PASSED] System Administrator blocked from signing quality disposition (403 Forbidden)")

    # 4. Lead Investigator cannot self-approve lot disposition (403)
    status, res_self_disp = api_call(f"/qms/investigations/{inv['id']}/disposition", method="POST", body={
        "lot_disposition": "Reject",
        "reason": "Investigator self-approval attempt"
    }, token=qc_token)
    assert status == 403, f"Expected 403 for lead investigator self-approval, got {status}"
    print("  [PASSED] Lead Investigator self-approval blocked (403 Forbidden)")

    # -------------------------------------------------------------------------
    # TEST 12: Closure Gating & Final Authorized Disposition
    # -------------------------------------------------------------------------
    print("\nTEST 12: Closure Gating & Final Authorized Disposition...")
    # 1. Attempting to close event while investigation is still open should fail with 400
    status, close_attempt = api_call(f"/qms/events/{event['id']}/transition", method="POST", body={
        "new_status": "Closed",
        "reason": "Premature closure attempt"
    }, token=qa_mgr_token)
    assert status == 400, f"Expected 400 Bad Request for premature event closure, got {status}: {close_attempt}"
    print(f"  [PASSED] Premature Quality Event closure correctly blocked (400 Bad Request): {close_attempt.get('detail')}")

    # 2. Independent QA Manager electronically signs lot disposition
    status, signed_inv = api_call(f"/qms/investigations/{inv['id']}/disposition", method="POST", body={
        "lot_disposition": "Reject",
        "reason": "Batch PCM-2026-101 rejected due to confirmed localized blend segregation and sub-potent assay result.",
        "close_investigation": True
    }, token=qa_mgr_token)
    assert status == 200, f"Failed to sign disposition: {signed_inv}"
    assert signed_inv["lot_disposition"] == "Reject" and signed_inv["status"] == "Closed", "Investigation disposition/closure failed"
    print(f"  [PASSED] QA Manager signed lot disposition: {signed_inv['lot_disposition']}, Investigation closed: {signed_inv['status']}")

    # 3. Complete CAPA so event can be cleanly closed
    # Move CAPA to Completed
    status, _ = api_call(f"/qms/capas/{capa['id']}/status", method="PUT", body={
        "status": "Completed",
        "reason": "Hopper baffle retrofit fabrication completed and verified."
    }, token=qa_mgr_token)

    # 4. Now transition Quality Event to Closed with QA Manager authorization
    status, closed_event = api_call(f"/qms/events/{event['id']}/transition", method="POST", body={
        "new_status": "Closed",
        "reason": "All Phase I/II investigations, 6M RCA, CAPA actions, and QA disposition complete."
    }, token=qa_mgr_token)
    assert status == 200, f"Failed to close Quality Event: {closed_event}"
    assert closed_event["status"] == "Closed", "Quality Event status not Closed"
    print(f"  [PASSED] Quality Event {closed_event['event_no']} successfully transitioned to {closed_event['status']}")

    print("\n=====================================================================")
    print(" ALL 12 PHARMAAI END-TO-END ACCEPTANCE TESTS PASSED SUCCESSFULLY!")
    print("=====================================================================")

if __name__ == "__main__":
    run_acceptance_tests()

