from typing import AsyncGenerator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from backend.app.core.config import settings

# PostgreSQL Async Engine configuration with pool pre-ping
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    future=True,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)

class Base(DeclarativeBase):
    pass

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

async def install_audit_protection(conn):
    if conn.dialect.name == 'postgresql':
        await conn.execute(text("""
        CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
        RETURNS TRIGGER AS $$
        BEGIN
            RAISE EXCEPTION 'Audit entries are append-only';
        END;
        $$ LANGUAGE plpgsql;
        """))
        await conn.execute(text("""
        DROP TRIGGER IF EXISTS audit_logs_no_update_delete ON audit_logs;
        """))
        await conn.execute(text("""
        CREATE TRIGGER audit_logs_no_update_delete
        BEFORE UPDATE OR DELETE ON audit_logs
        FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
        """))

async def init_db():
    import backend.app.models  # Ensure all model tables are registered on Base.metadata
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await install_audit_protection(conn)
        # Ensure new columns on existing tables
        if conn.dialect.name == 'postgresql':
            col_stmts = [
                "ALTER TABLE products ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE",
                "ALTER TABLE products ADD COLUMN IF NOT EXISTS storage_conditions VARCHAR(200) DEFAULT 'Store below 25°C in a dry place'",
                "ALTER TABLE products ADD COLUMN IF NOT EXISTS shelf_life_months INTEGER DEFAULT 24",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS version VARCHAR(20) DEFAULT 'v1.0'",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Approved'",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS effective_date DATE",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS approved_by VARCHAR(100)",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS sop_document_id VARCHAR(64)",
                "ALTER TABLE specifications ADD COLUMN IF NOT EXISTS sop_number VARCHAR(100) DEFAULT 'SOP-QC-701'",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS formulation_id VARCHAR(64)",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS department_id VARCHAR(64)",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS department_name VARCHAR(100) DEFAULT 'Manufacturing / Production'",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS manufacturing_date DATE",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS expiry_date DATE",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS released_by VARCHAR(100)",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS release_date DATE",
                "ALTER TABLE batches ADD COLUMN IF NOT EXISTS release_comments TEXT",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS manufacturing_date DATE",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS replicate_no INTEGER DEFAULT 1",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS source_doc_id VARCHAR(64)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS source_file_hash VARCHAR(64)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS product_id VARCHAR(100)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS equipment_id VARCHAR(100)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS recorded_timestamp VARCHAR(64)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS extraction_confidence FLOAT DEFAULT 0.95",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS verification_status VARCHAR(40) DEFAULT 'AUTO_VERIFIED'",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS verified_by VARCHAR(100)",
                "ALTER TABLE batch_variation_observations ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ",
                "ALTER TABLE statistical_run_records ALTER COLUMN dataset_id DROP NOT NULL",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS product_name VARCHAR(200)",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS dataset_ids JSON",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS current_batch_ids JSON",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS baseline_batch_ids JSON",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS run_config JSON",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS input_data_hash VARCHAR(64)",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS results_payload JSON",
                "ALTER TABLE statistical_run_records ADD COLUMN IF NOT EXISTS alert_count INTEGER DEFAULT 0",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS root_cause_status VARCHAR(60) DEFAULT 'Suspected'",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS event_occurred_at TIMESTAMPTZ",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS initial_logging_sla_days INTEGER DEFAULT 3",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS investigation_sla_days INTEGER DEFAULT 30",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS sla_due_date TIMESTAMPTZ",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS linked_capa_id VARCHAR(64)",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS linked_capa_no VARCHAR(64)",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS chronology_log JSON",
                "ALTER TABLE ai_investigation_sessions ADD COLUMN IF NOT EXISTS evidence_items JSON",
                "ALTER TABLE investigation_why_turns ADD COLUMN IF NOT EXISTS branch_id VARCHAR(50) DEFAULT 'MAIN'",
                "ALTER TABLE investigation_why_turns ADD COLUMN IF NOT EXISTS parent_turn_number INTEGER",
                "ALTER TABLE investigation_why_turns ADD COLUMN IF NOT EXISTS ai_evaluation TEXT",
                "ALTER TABLE investigation_why_turns ADD COLUMN IF NOT EXISTS contradiction_flag BOOLEAN DEFAULT FALSE",
            ]
            for stmt in col_stmts:
                await conn.execute(text(stmt))
