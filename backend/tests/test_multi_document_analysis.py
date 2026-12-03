import io
import pytest
import openpyxl
from backend.app.api.knowledge import extract_document_pages, extract_structured_table_from_text
from backend.app.services.answer_service import AnswerService

def test_spreadsheet_extraction_xlsx_and_csv():
    # 1. Test XLSX extraction
    wb = openpyxl.Workbook()
    ws1 = wb.active
    ws1.title = "Release_Specs"
    ws1.append(["Parameter", "Specification", "Result", "Status"])
    ws1.append(["Assay", "98.0 - 102.0 %", "99.4 %", "PASS"])
    ws1.append(["Dissolution", "Q >= 80% at 30 min", "88 %", "PASS"])
    
    ws2 = wb.create_sheet(title="Impurities")
    ws2.append(["Impurity", "Limit", "Result"])
    ws2.append(["Impurity A", "<= 0.15%", "0.04%"])

    bio = io.BytesIO()
    wb.save(bio)
    xlsx_bytes = bio.getvalue()

    pages = extract_document_pages("batch_spec_analysis.xlsx", xlsx_bytes)
    assert len(pages) >= 2
    assert any("Release_Specs" in p["section"] for p in pages)
    assert any("Impurities" in p["section"] for p in pages)
    assert any("99.4 %" in p["text"] for p in pages)

    # 2. Test CSV extraction
    csv_content = "Batch_ID,Potency,pH,Sterility\nLOT-8821,99.8,6.8,Pass\nLOT-8822,101.2,6.9,Pass\n".encode("utf-8")
    csv_pages = extract_document_pages("batch_trending.csv", csv_content)
    assert len(csv_pages) >= 1
    assert "LOT-8821" in csv_pages[0]["text"]
    assert "LOT-8822" in csv_pages[0]["text"]

def test_structured_table_extraction():
    markdown_text = (
        "Based on the comparison between Batch 101 and Batch 102:\n\n"
        "| Batch | Assay (%) | pH | Dissolution (%) | Disposition |\n"
        "| :--- | :--- | :--- | :--- | :--- |\n"
        "| Lot A-101 | 99.4 | 6.8 | 88.2 | Conforms |\n"
        "| Lot B-102 | 97.1 | 6.2 | 74.0 | Out of Specification |\n\n"
        "Both batches were evaluated under ICH Q6A guidelines."
    )
    table_data = extract_structured_table_from_text(markdown_text, default_sheet="Batch_Comparison", default_range="Rows 1-2")
    assert table_data is not None
    assert len(table_data["columns"]) == 5
    assert len(table_data["records"]) == 2
    assert table_data["total_count"] == 2
    assert table_data["records"][0]["Batch"] == "Lot A-101"
    assert table_data["records"][0]["Assay (%)"] == "99.4"
    assert table_data["records"][1]["Batch"] == "Lot B-102"
    assert table_data["source_sheet"] == "Batch_Comparison"

def test_answer_service_multi_doc_prompt():
    svc = AnswerService()
    sys_prompt, user_prompt = svc.build_prompts(
        query="Compare the dissolution results between Batch 101 and Batch 102",
        evidence_blocks=[
            "[Document: Batch_101.pdf | Page 1]\nDissolution: 88.5% at 30 min",
            "[Document: Batch_102.pdf | Page 2]\nDissolution: 72.1% at 30 min (OOS)"
        ]
    )
    assert "MULTI-DOCUMENT / ENTITY COMPARISON" in sys_prompt
    assert "Markdown comparison table" in sys_prompt
    assert "Batch_101.pdf" in user_prompt
    assert "Batch_102.pdf" in user_prompt
