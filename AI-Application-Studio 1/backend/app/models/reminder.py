from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, new_id

if TYPE_CHECKING:
    from app.models.scan import Scan
    from app.models.user import User


class ExpiryReminder(TimestampMixin, Base):
    """User-confirmed product expiry reminder."""

    __tablename__ = "expiry_reminders"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("rem"))
    user_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    scan_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=False
    )
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    brand: Mapped[str] = mapped_column(String(120), nullable=False)
    expiry_date: Mapped[str] = mapped_column(String(20), nullable=False)
    remind_days_before: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="scheduled", nullable=False)

    user: Mapped["User"] = relationship(back_populates="reminders")
    scan: Mapped["Scan"] = relationship(back_populates="reminders")
