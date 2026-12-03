from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy import String, Integer, DateTime, Boolean, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column
from backend.app.models.base import BaseModel

class KnowledgeDocument(BaseModel):
    __tablename__ = "knowledge_documents"
    
    file_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    file_type: Mapped[str] = mapped_column(String(50), default="pdf")
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    category: Mapped[str] = mapped_column(String(100), default="Batch Record", index=True)
    total_pages: Mapped[int] = mapped_column(Integer, default=1)
    total_chunks: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(50), default="INDEXED", index=True)  # INDEXED, PROCESSING, ERROR
    content_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    full_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    meta_info: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)

class DocumentChunk(BaseModel):
    __tablename__ = "document_chunks"
    
    document_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0)
    page_number: Mapped[int] = mapped_column(Integer, default=1)
    section_title: Mapped[str] = mapped_column(String(200), default="General", index=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    keywords: Mapped[List[str]] = mapped_column(JSON, default=list)
    
    # Metadata for 1,000+ Multi-Document Enterprise RAG
    document_type: Mapped[str] = mapped_column(String(100), default="General", index=True)
    product_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    batch_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    version: Mapped[str] = mapped_column(String(50), default="1.0", index=True)
    approval_status: Mapped[str] = mapped_column(String(50), default="APPROVED", index=True)
    effective_date: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    embedding: Mapped[Optional[List[float]]] = mapped_column(JSON, nullable=True)
