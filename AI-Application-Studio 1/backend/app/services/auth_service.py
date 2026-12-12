import re
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import ConflictError, UnauthorizedError, ValidationAppError
from app.core.security import (
    ACCESS_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    create_jwt_token,
    decode_jwt_token,
    hash_password,
    verify_password,
)
from app.models.user import ConsentRecord, User
from app.schemas.user import RegisterRequest, TokenResponse

# Ephemeral OTP store for stubbed SMS gateway (production should use Redis + SMS provider)
_OTP_STORE: dict[str, tuple[str, datetime]] = {}


def normalize_indian_phone(raw_phone: str) -> str:
    """Normalize a 10-digit or +91 Indian mobile number to +91XXXXXXXXXX."""
    digits = re.sub(r"\D", "", raw_phone)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) != 10:
        raise ValidationAppError("Enter a valid 10-digit Indian mobile number.", code="INVALID_PHONE")
    return f"+91{digits}"


async def register_user(db: AsyncSession, payload: RegisterRequest) -> tuple[User, bool]:
    """Create a new user account and record mandatory DPDP consent."""
    if not payload.consent:
        raise ValidationAppError(
            "Explicit DPDP Act 2023 consent is required to register.",
            code="CONSENT_REQUIRED",
        )

    normalized_email = payload.email.lower().strip()
    existing = await db.execute(select(User).where(User.email == normalized_email))
    if existing.scalar_one_or_none():
        raise ConflictError("An account with this email already exists.", code="EMAIL_EXISTS")

    settings = get_settings()
    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        locale=payload.locale,
        role="user",
        email_verified=not settings.email_confirmation_required,
    )
    db.add(user)
    await db.flush()

    consent = ConsentRecord(
        user_id=user.id,
        purpose="Scan history, label storage & allergen matching (India region)",
        policy_version=settings.dpdp_policy_version,
    )
    db.add(consent)
    await db.commit()
    await db.refresh(user)
    return user, settings.email_confirmation_required


async def authenticate_email_user(db: AsyncSession, email: str, password: str) -> User:
    """Verify email/password credentials and return active user."""
    normalized_email = email.lower().strip()
    result = await db.execute(select(User).where(User.email == normalized_email, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user or not user.password_hash or not verify_password(password, user.password_hash):
        raise UnauthorizedError("Invalid email or password.")
    if not user.email_verified:
        raise UnauthorizedError("Please confirm your email address before signing in.")
    return user


def send_phone_otp(raw_phone: str) -> str:
    """Generate and store a 6-digit OTP for phone sign-in (stubbed SMS delivery)."""
    phone = normalize_indian_phone(raw_phone)
    otp = f"{secrets.randbelow(900000) + 100000}"
    _OTP_STORE[phone] = (otp, datetime.now(UTC) + timedelta(minutes=5))
    return otp


async def verify_phone_otp(db: AsyncSession, raw_phone: str, otp: str) -> User:
    """Verify a 6-digit OTP and sign in or provision the phone user."""
    phone = normalize_indian_phone(raw_phone)
    entry = _OTP_STORE.get(phone)
    if not entry:
        raise UnauthorizedError("OTP not found or expired.")
    expected_otp, expires_at = entry
    if datetime.now(UTC) > expires_at or not secrets.compare_digest(otp, expected_otp):
        raise UnauthorizedError("Invalid or expired verification code.")
    _OTP_STORE.pop(phone, None)

    result = await db.execute(select(User).where(User.phone == phone, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user:
        user = User(
            email=f"{phone.replace('+', '')}@phone.scanwise.local",
            phone=phone,
            name="ScanWise User",
            locale="en",
            role="user",
            email_verified=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    return user


def issue_tokens(user: User, response: Response) -> TokenResponse:
    """Mint access and refresh JWTs and attach HttpOnly session cookies."""
    settings = get_settings()
    access_delta = timedelta(minutes=settings.access_token_expire_minutes)
    refresh_delta = timedelta(days=settings.refresh_token_expire_days)

    access_token = create_jwt_token(subject=user.id, role=user.role, token_type="access", expires_delta=access_delta)
    refresh_token = create_jwt_token(subject=user.id, role=user.role, token_type="refresh", expires_delta=refresh_delta)

    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=int(access_delta.total_seconds()),
        path="/",
    )
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=int(refresh_delta.total_seconds()),
        path="/",
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=int(access_delta.total_seconds()),
    )


async def refresh_user_tokens(db: AsyncSession, refresh_token: str, response: Response) -> TokenResponse:
    """Validate a refresh token and issue a fresh token pair."""
    payload = decode_jwt_token(refresh_token, expected_type="refresh")
    user_id = str(payload["sub"])
    result = await db.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user:
        raise UnauthorizedError("User account not found or inactive.")
    return issue_tokens(user, response)


def clear_auth_cookies(response: Response) -> None:
    """Remove session cookies on logout."""
    response.delete_cookie(ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(REFRESH_COOKIE_NAME, path="/")
