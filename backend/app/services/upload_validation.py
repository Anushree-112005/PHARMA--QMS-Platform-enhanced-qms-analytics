"""Bounded file ingestion shared by document APIs. Preserve originals by digest."""

from pathlib import Path
import hashlib
import io
import zipfile
from fastapi import HTTPException

MAX_BYTES = 20 * 1024 * 1024


def safe_filename(name):
    name = (name or "document").replace("\\", "/").split("/")[-1].replace("\x00", "")
    if not name or len(name) > 200:
        raise HTTPException(422, "Use a file name between 1 and 200 characters.")
    return name


async def read_upload(file):
    content = await file.read(MAX_BYTES + 1)
    if not content or len(content) > MAX_BYTES:
        raise HTTPException(422, "Documents must contain data and be 20 MB or smaller.")
    name = safe_filename(file.filename)
    ext = Path(name).suffix.lower()
    if ext == ".pdf" and not content.lstrip().startswith(b"%PDF-"):
        raise HTTPException(
            422,
            "The file is not a valid PDF. Upload the original PDF or a supported text document.",
        )
    if ext in {".docx", ".xlsx", ".pptx"}:
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                if sum(i.file_size for i in archive.infolist()) > 100 * 1024 * 1024:
                    raise HTTPException(422, "Expanded document exceeds 100 MB.")
                marker = {
                    ".docx": "word/document.xml",
                    ".xlsx": "xl/workbook.xml",
                    ".pptx": "ppt/presentation.xml",
                }[ext]
                if marker not in archive.namelist():
                    raise ValueError()
        except (zipfile.BadZipFile, ValueError):
            raise HTTPException(
                422,
                "The file is not a readable Office document. Export it again as DOCX or XLSX.",
            )
    return content


def preserve_original(content, folder):
    digest = hashlib.sha256(content).hexdigest()
    root = Path(__file__).resolve().parent.parent / "uploads" / folder
    root.mkdir(parents=True, exist_ok=True)
    path = root / digest
    if not path.exists():
        path.write_bytes(content)
    return str(path), digest
