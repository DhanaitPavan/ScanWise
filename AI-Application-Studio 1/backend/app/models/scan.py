from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, new_id

if TYPE_CHECKING:
    from app.models.reminder import ExpiryReminder
    from app.models.report import ProductReport
    from app.models.user import User


class Scan(TimestampMixin, Base):
    """User-initiated scan state machine record."""

    __tablename__ = "scans"
    __table_args__ = (UniqueConstraint("user_id", "idempotency_key", name="uq_scans_user_idempotency"),)

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("scn"))
    user_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    idempotency_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
    state: Mapped[str] = mapped_column(String(32), default="created", index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="food", nullable=False)
    product_name: Mapped[str] = mapped_column(String(200), default="Unconfirmed Product", nullable=False)
    brand: Mapped[str] = mapped_column(String(120), default="Unknown Brand", nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(32), index=True, nullable=True)
    pack_size: Mapped[str | None] = mapped_column(String(64), nullable=True)
    media_keys: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    quality_gate: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    resolved_variant_id: Mapped[str | None] = mapped_column(
        String(40), ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    expiry_date: Mapped[str | None] = mapped_column(String(20), nullable=True)
    allergen_potential_matches: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship(back_populates="scans")
    extracted_fields: Mapped[list["ScanExtractedField"]] = relationship(
        back_populates="scan", cascade="all, delete-orphan", passive_deletes=True
    )
    candidates: Mapped[list["ScanCandidate"]] = relationship(
        back_populates="scan", cascade="all, delete-orphan", passive_deletes=True
    )
    report: Mapped["ProductReport | None"] = relationship(
        back_populates="scan", uselist=False, cascade="all, delete-orphan", passive_deletes=True
    )
    reminders: Mapped[list["ExpiryReminder"]] = relationship(
        back_populates="scan", cascade="all, delete-orphan", passive_deletes=True
    )


class ScanExtractedField(Base):
    """Per-field OCR extraction output with confidence and user-correction tracking."""

    __tablename__ = "scan_extracted_fields"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("fld"))
    scan_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=False
    )
    field_key: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    value: Mapped[str] = mapped_column(Text, default="", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="partially_verified", nullable=False)
    user_corrected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    scan: Mapped["Scan"] = relationship(back_populates="extracted_fields")


class ScanCandidate(Base):
    """Candidate product variant matches produced during scan resolution."""

    __tablename__ = "scan_candidates"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("cnd"))
    scan_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("scans.id", ondelete="CASCADE"), index=True, nullable=False
    )
    variant_id: Mapped[str] = mapped_column(String(40), nullable=False)
    product_id: Mapped[str] = mapped_column(String(40), nullable=False)
    brand: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    pack_size: Mapped[str] = mapped_column(String(64), nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(32), nullable=True)
    market: Mapped[str] = mapped_column(String(16), default="IN", nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="food", nullable=False)
    rank: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    scan: Mapped["Scan"] = relationship(back_populates="candidates")
