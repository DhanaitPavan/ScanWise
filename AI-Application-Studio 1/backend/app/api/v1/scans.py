import json
from collections.abc import AsyncGenerator

from fastapi import APIRouter, Depends, Header, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.scan import (
    ConfirmScanRequest,
    ConfirmScanResponse,
    CreateScanRequest,
    CreateScanResponse,
    PatchExtractionsRequest,
    PatchScanNotesRequest,
    ScanDetailResponse,
    ScanRecordResponse,
)
from app.services import scan_service
from app.services.seed_service import ensure_reference_data

router = APIRouter(prefix="/scans", tags=["Scans"])


@router.post("", response_model=CreateScanResponse, status_code=status.HTTP_201_CREATED, summary="Create a product scan")
async def create_scan(
    payload: CreateScanRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CreateScanResponse:
    await ensure_reference_data(db)
    return await scan_service.create_scan(
        db,
        user=current_user,
        payload=payload,
        idempotency_key=idempotency_key,
    )


@router.get("/{scan_id}", response_model=ScanDetailResponse, summary="Get scan state, extractions, and candidates")
async def get_scan(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScanDetailResponse:
    return await scan_service.get_scan_detail(db, scan_id, current_user.id)


@router.get("/{scan_id}/events", summary="Stream scan progress events via SSE")
async def stream_scan_events(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    detail = await scan_service.get_scan_detail(db, scan_id, current_user.id)

    async def event_stream() -> AsyncGenerator[str, None]:
        payload = json.dumps(detail.model_dump())
        yield f"event: scan_state\ndata: {payload}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.patch("/{scan_id}/extractions", response_model=ScanRecordResponse, summary="Patch user-corrected label fields")
async def patch_extractions(
    scan_id: str,
    payload: PatchExtractionsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScanRecordResponse:
    return await scan_service.patch_scan_extractions(db, scan_id, current_user.id, payload.fields)


@router.post("/{scan_id}/confirm", response_model=ConfirmScanResponse, summary="Confirm variant/fields and generate report")
async def confirm_scan(
    scan_id: str,
    payload: ConfirmScanRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConfirmScanResponse:
    await ensure_reference_data(db)
    return await scan_service.confirm_scan(db, scan_id, current_user, payload)


@router.patch("/{scan_id}", response_model=ScanRecordResponse, summary="Update scan notes")
async def update_scan_notes(
    scan_id: str,
    payload: PatchScanNotesRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScanRecordResponse:
    return await scan_service.update_scan_notes(db, scan_id, current_user.id, payload.notes)


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete scan, media, and derived data")
async def delete_scan(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await scan_service.delete_scan(db, scan_id, current_user.id)
