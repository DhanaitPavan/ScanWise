from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import Depends, Request
from jwt import InvalidTokenError
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.models.user import User

password_hasher = PasswordHash.recommended()

ACCESS_COOKIE_NAME = "scanwise_access_token"
REFRESH_COOKIE_NAME = "scanwise_refresh_token"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against its stored hash."""
    return password_hasher.verify(plain_password, hashed_password)


def create_jwt_token(
    *,
    subject: str,
    role: str,
    token_type: str,
    expires_delta: timedelta,
) -> str:
    """Create a signed JWT token with issuer, audience, expiry, and role claims."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": token_type,
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_jwt_token(token: str, expected_type: str = "access") -> dict[str, Any]:
    """Decode and validate a JWT token's signature, issuer, audience, expiry, and type."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            issuer=settings.jwt_issuer,
            audience=settings.jwt_audience,
            options={"require": ["sub", "exp", "iss", "aud", "type"]},
        )
    except InvalidTokenError as exc:
        raise UnauthorizedError("Invalid or expired authentication token.") from exc

    if payload.get("type") != expected_type:
        raise UnauthorizedError("Invalid token type.")
    return payload


def extract_bearer_or_cookie_token(request: Request) -> str:
    """Extract JWT from Authorization Bearer header or HttpOnly access cookie."""
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token

    cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
    if cookie_token:
        return cookie_token

    raise UnauthorizedError("Missing authentication credentials.")


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """Resolve and validate the currently authenticated active user."""
    token = extract_bearer_or_cookie_token(request)
    payload = decode_jwt_token(token, expected_type="access")
    user_id = str(payload["sub"])

    result = await db.execute(select(User).where(User.id == user_id, User.is_active.is_(True)))
    user = result.scalar_one_or_none()
    if not user:
        raise UnauthorizedError("User account not found or inactive.")
    return user


def require_roles(*allowed_roles: str):
    """Dependency factory enforcing RBAC roles (e.g., admin, reviewer)."""

    async def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise ForbiddenError("Insufficient permissions for this operation.")
        return current_user

    return _role_guard
