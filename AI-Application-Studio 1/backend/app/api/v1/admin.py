from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_roles
from app.models.user import User
from app.schemas.admin import (
    AdminSourcesResponse,
    IngestionRunsResponse,
    IngestionRunTriggerResponse,
    ResolveReviewRequest,
    ReviewQueueResponse,
    SafetyBlocksResponse,
)
from app.services import admin_service
from app.services.seed_service import ensure_reference_data

router = APIRouter(prefix="/admin", tags=["Admin & Governance"])


@router.get("/sources", response_model=AdminSourcesResponse, summary="List evidence sources")
async def get_sources(
    _staff: User = Depends(require_roles("reviewer", "admin")),
    db: AsyncSession = Depends(get_db),
) -> AdminSourcesResponse:
    await ensure_reference_data(db)
    return await admin_service.list_sources(db)


@router.post(
    "/sources/{source_id}/ingest",
    response_model=IngestionRunTriggerResponse,
    summary="Trigger evidence source ingestion",
)
async def trigger_ingestion(
    source_id: str,
    _admin: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
) -> IngestionRunTriggerResponse:
    await ensure_reference_data(db)
    run_id = await admin_service.trigger_ingestion(db, source_id)
    return IngestionRunTriggerResponse(run_id=run_id)


@router.get("/ingestion-runs", response_model=IngestionRunsResponse, summary="List recent ingestion runs")
async def get_ingestion_runs(
    _staff: User = Depends(require_roles("reviewer", "admin")),
    db: AsyncSession = Depends(get_db),
) -> IngestionRunsResponse:
    await ensure_reference_data(db)
    return await admin_service.list_ingestion_runs(db)


@router.get("/review-queue", response_model=ReviewQueueResponse, summary="List human review queue items")
async def get_review_queue(
    _staff: User = Depends(require_roles("reviewer", "admin")),
    db: AsyncSession = Depends(get_db),
) -> ReviewQueueResponse:
    await ensure_reference_data(db)
    return await admin_service.list_review_queue(db)


@router.post(
    "/review-queue/{item_id}/resolve",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Resolve a review queue item",
)
async def resolve_review_item(
    item_id: str,
    payload: ResolveReviewRequest,
    staff: User = Depends(require_roles("reviewer", "admin")),
    db: AsyncSession = Depends(get_db),
) -> None:
    await admin_service.resolve_review_item(db, item_id, staff.id, payload.resolution, payload.note)


@router.get("/safety-blocks", response_model=SafetyBlocksResponse, summary="List triggered safety-block logs")
async def get_safety_blocks(
    _staff: User = Depends(require_roles("reviewer", "admin")),
    db: AsyncSession = Depends(get_db),
) -> SafetyBlocksResponse:
    await ensure_reference_data(db)
    return await admin_service.list_safety_blocks(db)
