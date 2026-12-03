import os
import csv
import json
import logging
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.models.quality import Product, Specification, Batch, Measurement, Deviation, MaterialLot, Equipment, Line, Site

logger = logging.getLogger(__name__)

class KagglePharmaImporter:
    """
    Ingests and normalizes real Kaggle pharmaceutical manufacturing, quality control,
    and adverse event datasets into the Pharma Intelligence relational schema.
    """

    @staticmethod
    async def import_csv_data(
        session: AsyncSession,
        csv_file_path: str,
        dataset_type: str = "batch_quality"
    ) -> Dict[str, Any]:
        """
        Parses a Kaggle CSV file and loads normalized records into PostgreSQL.
        """
        if not os.path.exists(csv_file_path):
            return {"status": "error", "message": f"File not found: {csv_file_path}"}

        imported_count = 0
        records_flagged = 0

        # Query existing products
        res = await session.execute(select(Product))
        products = res.scalars().all()
        prod_map = {p.code: p for p in products}

        if not products:
            default_prod = Product(
                name="Atorvastatin Calcium Trihydrate 500mg",
                code="PRD-ATV",
                dosage_form="Tablet",
                strength="500 mg",
                description="Kaggle Quality Control Ingestion Target"
            )
            session.add(default_prod)
            await session.flush()
            prod_map["PRD-ATV"] = default_prod

        target_prod = list(prod_map.values())[0]

        # Query existing line
        res_line = await session.execute(select(Line))
        line = res_line.scalars().first()
        line_id = line.id if line else "LIN-01"

        with open(csv_file_path, mode="r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            rows = list(reader)

        for idx, row in enumerate(rows):
            r = {k.strip().lower().replace(" ", "_"): v.strip() for k, v in row.items() if k}

            batch_no = r.get("batch_no") or r.get("batch_id") or r.get("batch") or f"KG-B{26100 + idx:05d}"
            
            existing_batch = await session.execute(select(Batch).where(Batch.batch_no == batch_no))
            if existing_batch.scalars().first():
                continue

            status = r.get("status", "RELEASED").upper()
            if status not in ["RELEASED", "ON_HOLD", "REJECTED", "IN_PROCESS"]:
                status = "ON_HOLD" if "fail" in status.lower() or "oos" in status.lower() else "RELEASED"

            start_time = datetime.now(timezone.utc) - timedelta(days=len(rows) - idx)

            batch = Batch(
                batch_no=batch_no,
                product_id=target_prod.id,
                line_id=line_id,
                start_time=start_time,
                end_time=start_time + timedelta(hours=14),
                status=status,
                batch_size=float(r.get("batch_size", 120000.0)),
                campaign=r.get("campaign", "KAGGLE-2026")
            )
            session.add(batch)
            await session.flush()

            # Process parameters as measurements
            params = [
                ("Dissolution Q(45)", r.get("dissolution_rate") or r.get("dissolution") or r.get("q45")),
                ("Assay / Potency", r.get("assay_potency") or r.get("assay") or r.get("potency")),
                ("Average Weight", r.get("tablet_weight") or r.get("weight")),
                ("Total Impurities", r.get("impurities") or r.get("impurity")),
            ]

            for param_name, raw_val in params:
                if raw_val:
                    try:
                        val = float(raw_val.replace("%", "").replace("mg", "").strip())
                        meas_status = "OOS" if (param_name == "Dissolution Q(45)" and val < 80.0) else "PASS"
                        meas = Measurement(
                            batch_id=batch.id,
                            product_id=target_prod.id,
                            cqa_name=param_name,
                            reading=val,
                            timestamp=start_time + timedelta(hours=6),
                            status=meas_status
                        )
                        session.add(meas)
                    except ValueError:
                        pass

            # If row mentions deviation or defect
            defect = r.get("defect_issue") or r.get("deviation") or r.get("defect") or r.get("issue")
            if defect and defect.lower() not in ["none", "na", "null", "clean", ""]:
                records_flagged += 1
                dev = Deviation(
                    deviation_no=f"DEV-KG-{idx:04d}",
                    title=f"Kaggle QC Issue: {defect}",
                    severity="Critical" if "oos" in defect.lower() or "critical" in defect.lower() else "Major",
                    status="Open",
                    due_date=(start_time + timedelta(days=30)).date(),
                    product_id=target_prod.id,
                    batch_no=batch.batch_no,
                    probable_root_cause=f"Flagged in Kaggle dataset: {defect}"
                )
                session.add(dev)

            imported_count += 1

        await session.commit()

        return {
            "status": "success",
            "imported_batches": imported_count,
            "flagged_issues": records_flagged,
            "product_linked": target_prod.name,
            "source_file": csv_file_path
        }
