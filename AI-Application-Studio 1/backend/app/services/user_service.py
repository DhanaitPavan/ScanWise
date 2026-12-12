from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.user import ConsentRecord, User
from app.schemas.user import ConsentRecordResponse, UpdatePreferencesRequest, UserProfileResponse


def to_user_profile(user: User) -> UserProfileResponse:
    """Map User ORM entity to UserProfileResponse."""
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        name=user.name,
        locale=user.locale,  # type: ignore[arg-type]
        role=user.role,  # type: ignore[arg-type]
        declared_allergens=list(user.declared_allergens or []),
        avoid_list=list(user.avoid_list or []),
    )


async def update_user_preferences(
    db: AsyncSession, user: User, payload: UpdatePreferencesRequest
) -> UserProfileResponse:
    """Persist language, declared allergens, and avoid list for the authenticated user."""
    if payload.language is not None:
        user.locale = payload.language
    if payload.declared_allergens is not None:
        user.declared_allergens = [a.strip() for a in payload.declared_allergens if a.strip()]
    if payload.avoid_list is not None:
        user.avoid_list = [item.strip() for item in payload.avoid_list if item.strip()]

    await db.commit()
    await db.refresh(user)
    return to_user_profile(user)


async def list_user_consents(db: AsyncSession, user_id: str) -> list[ConsentRecordResponse]:
    """Return DPDP consent history for the user."""
    result = await db.execute(
        select(ConsentRecord).where(ConsentRecord.user_id == user_id).order_by(ConsentRecord.granted_at.desc())
    )
    records = result.scalars().all()
    return [
        ConsentRecordResponse(
            id=c.id,
            purpose=c.purpose,
            policy_version=c.policy_version,
            granted_at=c.granted_at.date().isoformat(),
            revoked_at=c.revoked_at.date().isoformat() if c.revoked_at else None,
        )
        for c in records
    ]


async def revoke_user_consent(db: AsyncSession, user_id: str, consent_id: str) -> ConsentRecordResponse:
    """Revoke a specific DPDP consent record owned by the user."""
    result = await db.execute(
        select(ConsentRecord).where(ConsentRecord.id == consent_id, ConsentRecord.user_id == user_id)
    )
    consent = result.scalar_one_or_none()
    if not consent:
        raise NotFoundError("Consent record not found.")

    if consent.revoked_at is None:
        consent.revoked_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(consent)

    return ConsentRecordResponse(
        id=consent.id,
        purpose=consent.purpose,
        policy_version=consent.policy_version,
        granted_at=consent.granted_at.date().isoformat(),
        revoked_at=consent.revoked_at.date().isoformat() if consent.revoked_at else None,
    )


async def delete_user_account(db: AsyncSession, user: User) -> None:
    """Delete user account and cascade-delete scans, reports, reminders, and consents."""
    await db.delete(user)
    await db.commit()
