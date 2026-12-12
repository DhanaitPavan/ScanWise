from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import CamelModel, SupportedLocale, UserRole


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    locale: SupportedLocale = "en"
    consent: bool


class RegisterResponse(BaseModel):
    user_id: str
    email: EmailStr
    requires_confirmation: bool = Field(alias="requiresConfirmation", default=False)

    model_config = {"populate_by_name": True}


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class OtpSendRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)
    otp: str = Field(..., pattern=r"^\d{6}$")


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


class UserProfileResponse(CamelModel):
    id: str
    email: EmailStr
    name: str
    locale: SupportedLocale
    role: UserRole
    declared_allergens: list[str] = Field(alias="declaredAllergens")
    avoid_list: list[str] = Field(alias="avoidList")


class UpdatePreferencesRequest(BaseModel):
    language: SupportedLocale | None = None
    declared_allergens: list[str] | None = None
    avoid_list: list[str] | None = None


class ConsentRecordResponse(CamelModel):
    id: str
    purpose: str
    policy_version: str = Field(alias="policyVersion")
    granted_at: str = Field(alias="grantedAt")
    revoked_at: str | None = Field(default=None, alias="revokedAt")
