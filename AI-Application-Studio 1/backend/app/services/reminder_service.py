from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.reminder import ExpiryReminder
from app.models.scan import Scan
from app.schemas.reminder import ExpiryReminderResponse, ReminderListResponse


def _to_reminder_dto(rem: ExpiryReminder) -> ExpiryReminderResponse:
    return ExpiryReminderResponse(
        id=rem.id,
        scan_id=rem.scan_id,
        product_name=rem.product_name,
        brand=rem.brand,
        expiry_date=rem.expiry_date,
        remind_days_before=rem.remind_days_before,
        status=rem.status,  # type: ignore[arg-type]
    )


async def create_reminder(
    db: AsyncSession,
    *,
    user_id: str,
    scan_id: str,
    expiry_date: date,
    remind_days_before: int,
) -> ExpiryReminderResponse:
    """Schedule an expiry reminder for a scan owned by the user."""
    res = await db.execute(select(Scan).where(Scan.id == scan_id, Scan.user_id == user_id))
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")

    expiry_iso = expiry_date.isoformat()
    scan.expiry_date = expiry_iso

    reminder = ExpiryReminder(
        user_id=user_id,
        scan_id=scan.id,
        product_name=scan.product_name,
        brand=scan.brand,
        expiry_date=expiry_iso,
        remind_days_before=remind_days_before,
        status="scheduled",
    )
    db.add(reminder)
    await db.commit()
    await db.refresh(reminder)
    return _to_reminder_dto(reminder)


async def list_reminders(db: AsyncSession, user_id: str) -> ReminderListResponse:
    """List scheduled and sent reminders for the authenticated user."""
    res = await db.execute(
        select(ExpiryReminder)
        .where(ExpiryReminder.user_id == user_id, ExpiryReminder.status != "cancelled")
        .order_by(ExpiryReminder.expiry_date.asc())
    )
    return ReminderListResponse(items=[_to_reminder_dto(r) for r in res.scalars().all()])


async def delete_reminder(db: AsyncSession, user_id: str, reminder_id: str) -> None:
    """Delete or cancel a reminder owned by the user."""
    res = await db.execute(
        select(ExpiryReminder).where(ExpiryReminder.id == reminder_id, ExpiryReminder.user_id == user_id)
    )
    reminder = res.scalar_one_or_none()
    if not reminder:
        raise NotFoundError("Reminder not found.")
    await db.delete(reminder)
    await db.commit()
