from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.reminder import CreateReminderRequest, ExpiryReminderResponse, ReminderListResponse
from app.services import reminder_service

router = APIRouter(tags=["Expiry Reminders"])


@router.post(
    "/scans/{scan_id}/reminders",
    response_model=ExpiryReminderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule an expiry reminder for a user-confirmed date",
)
async def create_scan_reminder(
    scan_id: str,
    payload: CreateReminderRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExpiryReminderResponse:
    return await reminder_service.create_reminder(
        db,
        user_id=current_user.id,
        scan_id=scan_id,
        expiry_date=payload.expiry_date,
        remind_days_before=payload.remind_days_before,
    )


@router.get("/reminders", response_model=ReminderListResponse, summary="List user expiry reminders")
async def get_reminders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReminderListResponse:
    return await reminder_service.list_reminders(db, current_user.id)


@router.delete("/reminders/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Cancel/delete an expiry reminder")
async def delete_reminder(
    reminder_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await reminder_service.delete_reminder(db, current_user.id, reminder_id)
