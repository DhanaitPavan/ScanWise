from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import DateTime
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


def new_id(prefix: str) -> str:
    """Generate a prefixed unique string identifier (e.g. usr_..., scn_..., rpt_...)."""
    return f"{prefix}_{uuid4().hex[:16]}"


class Base(DeclarativeBase):
    """Declarative base for all ScanWise SQLAlchemy ORM models."""


class TimestampMixin:
    """Reusable created_at / updated_at columns."""

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )
