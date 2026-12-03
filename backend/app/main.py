from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.core.security import get_current_user, protect_api_mutation
from fastapi import Depends
from backend.app.api import workspace
from backend.app.models import workflow
from backend.app.core.database import init_db, AsyncSessionLocal
from backend.app.seed.generator import seed_database
from backend.app.seed.qms_seeder import seed_qms_foundation
from backend.app.seed.acceptance_scenario import ensure_acceptance_scenario_master_data
from backend.app.seed.qms_extended_seeder import seed_extended_qms_modules
from backend.app.api import (
    auth, qms, qms_modules, variant_analysis, knowledge, agents, audit, events, analytics_platform, ai_analytics
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize database tables and seed synthetic data
    await init_db()
    if settings.SEED_DEMO_DATA:
        async with AsyncSessionLocal() as session:
            await seed_database(session)
            await seed_qms_foundation(session)
            await ensure_acceptance_scenario_master_data(session)
            await seed_extended_qms_modules(session)
    else:
        async with AsyncSessionLocal() as session:
            await ensure_acceptance_scenario_master_data(session)
            await seed_extended_qms_modules(session)
    yield
    # Shutdown

app = FastAPI(
    title="Pharma QMS & Variant Intelligence Enterprise API",
    version=settings.VERSION,
    description="Pharmaceutical Quality Management System (QMS AI Dashboard) and Specification-Based Multi-Document Variant Analysis Engine",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all for development and local preview
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API v1 Routers (Active GxP Scope)
api_v1_prefix = settings.API_V1_STR
app.include_router(auth.router, prefix=api_v1_prefix)
app.include_router(qms.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(qms_modules.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(variant_analysis.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(knowledge.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(agents.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(audit.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(events.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(workspace.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(analytics_platform.router, prefix=api_v1_prefix, dependencies=[Depends(protect_api_mutation)])
app.include_router(ai_analytics.router, prefix=api_v1_prefix)

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "data_mode": "demonstration" if settings.SEED_DEMO_DATA else "unseeded",
        "status_statement": "Quality management development system; regulatory validation required before regulated use"
    }

@app.get("/")
async def root():
    return {
        "message": "Pharma Intelligence Panel API is running",
        "docs_url": "/docs",
        "version": settings.VERSION
    }
