from functools import lru_cache
from typing import Annotated, Literal
from urllib.parse import quote

from dotenv import load_dotenv
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# Load .env into process environment for libraries (e.g., Alembic) that read os.environ directly.
load_dotenv()


class Settings(BaseSettings):
    """Application settings loaded strictly from environment variables / .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "ScanWise AI API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )
    cors_origin_regex: str | None = None

    # Database (required from env; never hardcode credentials)
    database_url: str = Field(..., description="SQLAlchemy async database URL")
    db_echo: bool = False

    # Security & JWT (required from env; never hardcode secrets)
    jwt_secret_key: str = Field(..., min_length=32)
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "scanwise-api"
    jwt_audience: str = "scanwise-web"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    # Feature Flags & Compliance
    medicine_feature_enabled: bool = False
    dpdp_policy_version: str = "v1.0-DPDP"

    # External Providers & Storage
    storage_bucket: str = "scanwise-media-in"
    storage_endpoint_url: str = ""
    storage_region: str = "ap-south-1"
    storage_access_key: str = ""
    storage_secret_key: str = ""
    local_media_dir: str = "./media_storage"

    ocr_provider: str = "deterministic_stub"
    llm_provider: str = "deterministic_stub"
    llm_api_key: str = ""
    oidc_issuer_url: str = ""
    oidc_audience: str = ""
    sms_otp_provider: str = "stub"
    email_confirmation_required: bool = False

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        if isinstance(value, list):
            return [str(v).strip() for v in value if str(v).strip()]
        return ["http://localhost:3000"]

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, value: object) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("DATABASE_URL must be a non-empty connection string.")
        raw = value.strip()
        if "://" not in raw:
            return raw

        scheme, rest = raw.split("://", 1)
        if scheme in ("postgres", "postgresql", "postgresql+psycopg2"):
            scheme = "postgresql+asyncpg"

        # Safely percent-encode reserved characters (e.g. '#') inside the password segment if unescaped.
        if "@" in rest:
            userinfo, host_part = rest.rsplit("@", 1)
            if ":" in userinfo:
                user, password = userinfo.split(":", 1)
                if "#" in password or " " in password:
                    password = quote(password, safe="%")
                userinfo = f"{user}:{password}"
            rest = f"{userinfo}@{host_part}"

        return f"{scheme}://{rest}"

    @property
    def effective_cors_origin_regex(self) -> str | None:
        if self.cors_origin_regex:
            return self.cors_origin_regex
        if self.app_env in ("development", "test"):
            return r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
        return None

    @property
    def async_database_url(self) -> str:
        """Return an async-compatible SQLAlchemy URL (asyncpg works with Windows ProactorEventLoop)."""
        url = self.database_url
        if url.startswith("postgresql+psycopg://"):
            url = url.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql+asyncpg://") and "sslmode=" in url:
            url = url.replace("sslmode=", "ssl=")
        return url

    @property
    def sync_database_url(self) -> str:
        """Return a synchronous SQLAlchemy URL for Alembic migrations."""
        url = self.database_url
        if "+aiosqlite" in url:
            return url.replace("+aiosqlite", "")
        if "+asyncpg" in url:
            url = url.replace("+asyncpg", "+psycopg", 1)
        if "ssl=" in url and "sslmode=" not in url:
            url = url.replace("ssl=", "sslmode=")
        return url


@lru_cache
def get_settings() -> Settings:
    """Cached Settings instance."""
    return Settings()
