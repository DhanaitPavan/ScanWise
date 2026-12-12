from fastapi import APIRouter, Depends, Request, Response, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import UnauthorizedError
from app.core.security import REFRESH_COOKIE_NAME
from app.schemas.user import (
    LoginRequest,
    OtpSendRequest,
    OtpVerifyRequest,
    RegisterRequest,
    RegisterResponse,
    TokenResponse,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new ScanWise account with DPDP consent",
)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)) -> RegisterResponse:
    user, requires_confirmation = await auth_service.register_user(db, payload)
    return RegisterResponse(
        user_id=user.id,
        email=user.email,
        requires_confirmation=requires_confirmation,
    )


@router.post("/login", response_model=TokenResponse, summary="Sign in with email and password")
async def login(
    payload: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    user = await auth_service.authenticate_email_user(db, payload.email, payload.password)
    return auth_service.issue_tokens(user, response)


@router.post("/otp/send", summary="Send 6-digit SMS OTP for +91 mobile sign-in")
async def send_otp(payload: OtpSendRequest) -> dict[str, str]:
    auth_service.send_phone_otp(payload.phone)
    return {"status": "sent"}


@router.post("/otp/verify", response_model=TokenResponse, summary="Verify 6-digit phone OTP")
async def verify_otp(
    payload: OtpVerifyRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    user = await auth_service.verify_phone_otp(db, payload.phone, payload.otp)
    return auth_service.issue_tokens(user, response)


@router.post("/refresh", response_model=TokenResponse, summary="Rotate access & refresh tokens")
async def refresh_token(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    token = (payload.refresh_token if payload else None) or request.cookies.get(REFRESH_COOKIE_NAME)
    if not token:
        raise UnauthorizedError("Missing refresh token.")
    return await auth_service.refresh_user_tokens(db, token, response)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Clear session cookies")
async def logout(response: Response) -> None:
    auth_service.clear_auth_cookies(response)
