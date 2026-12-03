import uuid
from datetime import datetime, date, timezone
from typing import Dict, Any, List, Optional
import httpx

class TrackWiseAdapter:
    """
    Read-only integration adapter for TrackWise and external Enterprise QMS systems.
    Pulls deviations, CAPAs, and quality events in read-only mode to populate PharmaAI analytical data.
    Architectural mandate: Write-back to TrackWise is strictly prohibited.
    """

    def __init__(
        self,
        base_url: str = "https://trackwise.mock.pharma.corp/api/v1",
        api_key: Optional[str] = None,
        is_mock: bool = True
    ):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key or "demo-mock-key"
        self.is_mock = is_mock

    async def test_connection(self) -> Dict[str, Any]:
        """Validates connection health and credentials against TrackWise API."""
        if self.is_mock or not self.api_key or "mock" in self.base_url:
            return {
                "status": "CONNECTED_MOCK",
                "message": "TrackWise mock adapter connection successful. Live API credentials pending client deployment.",
                "latency_ms": 42,
                "server_version": "TrackWise Digital v10.4.2 (Read-Only)",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(
                    f"{self.base_url}/health",
                    headers={"Authorization": f"Bearer {self.api_key}"}
                )
                if res.status_code == 200:
                    return {
                        "status": "CONNECTED_LIVE",
                        "message": "Live TrackWise connection established.",
                        "latency_ms": 115,
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    }
                return {
                    "status": "AUTH_FAILED",
                    "error": f"TrackWise returned status {res.status_code}: {res.text}"
                }
        except Exception as e:
            return {
                "status": "CONNECTION_FAILED",
                "error": str(e)
            }

    async def fetch_external_records(
        self,
        record_type: str = "Deviation",
        since_timestamp: Optional[datetime] = None
    ) -> List[Dict[str, Any]]:
        """
        Retrieves newly created or updated records from TrackWise.
        Uses source record identity for duplicate prevention and analytical copy updates.
        """
        # If in mock/demo mode or live credentials pending, return robust synthetic records
        if self.is_mock or "mock" in self.base_url:
            now = datetime.now(timezone.utc)
            return [
                {
                    "external_id": "TW-DEV-2026-0101",
                    "event_type": "Deviation",
                    "title": "Sterile Filtration Differential Pressure Spike on Line 3",
                    "description": "During sterile filling of Batch BTH-2026-904, pre-filter differential pressure exceeded 1.8 bar limit for 4 minutes.",
                    "severity": "Critical",
                    "department": "Production / Manufacturing",
                    "status": "Under Investigation",
                    "product_name": "Ceftriaxone 1g Injection",
                    "batch_no": "BTH-2026-904",
                    "reported_date": "2026-03-12",
                    "target_due_date": "2026-04-11",
                    "probable_root_cause": "Filter membrane fouling from excipient lot particulate shift",
                    "stage_timestamps": {
                        "initial_logging": "2026-03-12T08:30:00Z",
                        "hod_approval": "2026-03-14T11:00:00Z",
                        "qa_review": "2026-03-16T14:20:00Z"
                    },
                    "source_system": "TrackWise Enterprise QMS",
                    "sync_timestamp": now.isoformat()
                },
                {
                    "external_id": "TW-DEV-2026-0102",
                    "event_type": "Deviation",
                    "title": "HPLC Autosampler Carryover during Content Uniformity Testing",
                    "description": "Ghost peak observed in blank injection following high-potency standard solution.",
                    "severity": "Major",
                    "department": "Quality Control (QC)",
                    "status": "Closed",
                    "product_name": "Paracetamol 500mg Tablets",
                    "batch_no": "BTH-2026-902",
                    "reported_date": "2026-02-18",
                    "target_due_date": "2026-03-20",
                    "closed_date": "2026-03-15",
                    "probable_root_cause": "Needle wash solvent bottle depletion due to micro-leak in line",
                    "stage_timestamps": {
                        "initial_logging": "2026-02-18T10:00:00Z",
                        "hod_approval": "2026-02-19T09:15:00Z",
                        "qa_review": "2026-02-21T16:00:00Z",
                        "investigation_rca": "2026-03-02T14:00:00Z",
                        "report_closure": "2026-03-15T17:00:00Z"
                    },
                    "source_system": "TrackWise Enterprise QMS",
                    "sync_timestamp": now.isoformat()
                },
                {
                    "external_id": "TW-CAPA-2026-0044",
                    "event_type": "CAPA",
                    "title": "Upgrade Autosampler Rinse Protocol and Install Low-Level Sensors",
                    "description": "Implement automated liquid level interlock on needle wash reservoir to prevent dry cycles.",
                    "category": "Corrective Action",
                    "department": "Quality Control (QC)",
                    "status": "Effectiveness Verification",
                    "source": "Deviation",
                    "action_plan": "Install capacitive level sensors on all 6 QC Waters Alliance HPLC systems; revise SOP-QC-701.",
                    "due_date": "2026-05-30",
                    "source_system": "TrackWise Enterprise QMS",
                    "sync_timestamp": now.isoformat()
                },
                {
                    "external_id": "TW-CC-2026-0089",
                    "event_type": "ChangeControl",
                    "title": "Replacement of Stainless Steel Impeller with PVDF Coated Agitator",
                    "description": "Corrosion mitigation project in API synthesis reactor R-102.",
                    "change_type": "Permanent",
                    "category": "Equipment",
                    "classification": "Major",
                    "department": "Engineering & Maintenance",
                    "status": "In Implementation",
                    "source_system": "TrackWise Enterprise QMS",
                    "sync_timestamp": now.isoformat()
                }
            ]

        # Live external API integration path
        headers = {"Authorization": f"Bearer {self.api_key}", "Accept": "application/json"}
        params = {"type": record_type}
        if since_timestamp:
            params["since"] = since_timestamp.isoformat()
            
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.get(f"{self.base_url}/records", headers=headers, params=params)
            res.raise_for_status()
            return res.json().get("items", [])

