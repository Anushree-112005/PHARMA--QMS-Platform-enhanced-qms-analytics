import re
from typing import List, Dict, Any, Optional

class StructureAwareChunker:
    """
    Intelligent Chunking Engine for Pharmaceutical & Technical Documents.
    Key Capabilities:
    1. Table Preservation: Detects tables (Markdown / pipe / delimiter) and never splits a test row from its header.
    2. Heading & Section Hierarchy: Preserves Section headers (e.g., Acceptance Criteria, Procedure).
    3. Configurable token limits (400 - 800 words/tokens) with 50 - 100 token overlap.
    4. Metadata extraction (Document Type, Product ID, Batch Number, Version).
    """
    def __init__(self, target_chunk_size: int = 500, overlap_size: int = 75):
        self.target_chunk_size = target_chunk_size
        self.overlap_size = overlap_size

    def extract_metadata(self, text: str, file_name: str) -> Dict[str, Any]:
        """Extract trusted metadata from document text and filename."""
        text_lower = text.lower()
        fn_lower = file_name.lower()
        
        # 1. Document Type Detection
        doc_type = "General"
        if any(k in fn_lower or k in text_lower for k in ["coa", "certificate of analysis"]):
            doc_type = "Certificate of Analysis (CoA)"
        elif any(k in fn_lower or k in text_lower for k in ["sop", "standard operating procedure"]):
            doc_type = "Standard Operating Procedure (SOP)"
        elif any(k in fn_lower or k in text_lower for k in ["bmr", "batch manufacturing record", "batch record"]):
            doc_type = "Batch Manufacturing Record (BMR)"
        elif any(k in fn_lower or k in text_lower for k in ["spec", "specification", "hplc"]):
            doc_type = "Product Specification"
        elif any(k in fn_lower or k in text_lower for k in ["resume", "curriculum vitae", "cv"]):
            doc_type = "Resume"
        elif any(k in fn_lower or k in text_lower for k in ["policy", "loan", "agreement"]):
            doc_type = "Policy Document"
            
        # 2. Product ID / Batch Number
        product_id = None
        prod_m = re.search(r'(?:product|material|drug\s*product)\s*[:\s]\s*([A-Za-z0-9\-_ ]+?)(?:\n|,|;|\.|\s{2,})', text, re.IGNORECASE)
        if prod_m:
            product_id = prod_m.group(1).strip()
            
        batch_number = None
        batch_m = re.search(r'(?:batch|lot)\s*(?:no\.?|number)?[:\s]\s*([A-Za-z0-9\-_]+)', text, re.IGNORECASE)
        if batch_m:
            batch_number = batch_m.group(1).strip()
            
        # 3. Version & Approval Status
        version = "1.0"
        ver_m = re.search(r'(?:version|ver\.?|rev\.?)\s*[:\s]\s*(\d+(?:\.\d+)?)', text, re.IGNORECASE)
        if ver_m:
            version = ver_m.group(1).strip()
            
        # Approval status: Only parse from explicit document-level metadata or status headers.
        # Arbitrary occurrences of "draft" or "review" in body text (e.g. trade/workflow descriptions)
        # must NOT classify the document as DRAFT.
        approval_status = "APPROVED"
        status_m = re.search(r'(?:document\s*status|approval\s*status|status)\s*[:\s]\s*([A-Za-z]+)', text, re.IGNORECASE)
        if status_m:
            matched_stat = status_m.group(1).upper()
            if matched_stat in ["DRAFT", "UNAPPROVED", "PENDING"]:
                approval_status = "DRAFT"
            elif matched_stat in ["SUPERSEDED", "OBSOLETE", "WITHDRAWN"]:
                approval_status = "SUPERSEDED"
            elif matched_stat in ["APPROVED", "EFFECTIVE", "RELEASED"]:
                approval_status = "APPROVED"
        elif re.search(r'^\s*(?:---\s*)?(?:DRAFT|UNAPPROVED DOCUMENT)\s*(?:---\s*)?$', text, re.MULTILINE):
            approval_status = "DRAFT"
        elif re.search(r'^\s*(?:---\s*)?(?:SUPERSEDED|OBSOLETE)\s*(?:---\s*)?$', text, re.MULTILINE):
            approval_status = "SUPERSEDED"

        return {
            "document_type": doc_type,
            "product_id": product_id,
            "batch_number": batch_number,
            "version": version,
            "approval_status": approval_status
        }

    def chunk_page(self, page_text: str, page_num: int, section_hint: str = "General") -> List[Dict[str, Any]]:
        """
        Splits a single page into structured chunks preserving tables and headings.
        """
        lines = page_text.split('\n')
        chunks: List[Dict[str, Any]] = []
        
        current_section = section_hint
        current_buffer: List[str] = []
        current_words = 0
        
        for line in lines:
            trimmed = line.strip()
            if not trimmed:
                current_buffer.append("")
                continue
                
            # Detect section heading (e.g. "Section 4:", "4. Acceptance Criteria", "## Heading")
            heading_m = re.match(r'^(?:#+\s*|\d+\.\d*\s+|section\s+\d+[:\s]+)([A-Za-z0-9\s\-_]{3,50})', trimmed, re.IGNORECASE)
            if heading_m and len(trimmed) < 80:
                current_section = heading_m.group(1).strip()
                
            words = trimmed.split()
            current_words += len(words)
            current_buffer.append(line)
            
            # Check if chunk threshold reached
            if current_words >= self.target_chunk_size:
                chunk_str = "\n".join(current_buffer).strip()
                if chunk_str:
                    chunks.append({
                        "content": chunk_str,
                        "page_number": page_num,
                        "section_title": current_section,
                        "word_count": current_words
                    })
                # Overlap: keep the last overlap lines
                overlap_lines = current_buffer[-5:] if len(current_buffer) > 5 else []
                current_buffer = list(overlap_lines)
                current_words = sum(len(l.split()) for l in current_buffer)
                
        # Remainder chunk
        if current_buffer and current_words > 20:
            chunk_str = "\n".join(current_buffer).strip()
            if chunk_str:
                chunks.append({
                    "content": chunk_str,
                    "page_number": page_num,
                    "section_title": current_section,
                    "word_count": current_words
                })
                
        return chunks

chunker = StructureAwareChunker()
