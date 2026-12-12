from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.scan import DashboardResponse, ScanHistoryPageResponse
from app.schemas.user import ConsentRecordResponse, UpdatePreferencesRequest, UserProfileResponse
from app.services import scan_service, user_service

router = APIRouter(prefix="/users", tags=["Users & DPDP Privacy"])


@router.get("/me", response_model=UserProfileResponse, summary="Get authenticated user profile")
async def get_me(current_user: User = Depends(get_current_user)) -> UserProfileResponse:
    return user_service.to_user_profile(current_user)


@router.patch("/me/preferences", response_model=UserProfileResponse, summary="Update language, allergens, and avoid list")
async def update_preferences(
    payload: UpdatePreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserProfileResponse:
    return await user_service.update_user_preferences(db, current_user, payload)


@router.get("/me/consents", response_model=list[ConsentRecordResponse], summary="List DPDP consent records")
async def get_consents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ConsentRecordResponse]:
    return await user_service.list_user_consents(db, current_user.id)


@router.post(
    "/me/consents/{consent_id}/revoke",
    response_model=ConsentRecordResponse,
    summary="Revoke a DPDP consent record",
)
async def revoke_consent(
    consent_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConsentRecordResponse:
    return await user_service.revoke_user_consent(db, current_user.id, consent_id)


@router.get("/me/history", response_model=ScanHistoryPageResponse, summary="Cursor-paginated user scan history")
async def get_history(
    cursor: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ScanHistoryPageResponse:
    return await scan_service.list_scan_history(db, current_user.id, cursor=cursor, limit=limit)


@router.get("/me/dashboard", response_model=DashboardResponse, summary="Aggregated dashboard KPIs and recent activity")
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DashboardResponse:
    return await scan_service.get_dashboard_summary(db, current_user.id)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT, summary="Delete user account and all associated data")
async def delete_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await user_service.delete_user_account(db, current_user)
