from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, new_id, utc_now

if TYPE_CHECKING:
    from app.models.scan import Scan


class ProductReport(Base):
    """Generated evidence-first product report with audit metadata and citations."""

    __tablename__ = "product_reports"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("rpt"))
    scan_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("scans.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    product_id: Mapped[str] = mapped_column(String(40), nullable=False)
    variant_id: Mapped[str] = mapped_column(String(40), nullable=False)
    brand: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    pack_size: Mapped[str] = mapped_column(String(64), nullable=False)
    serving_size: Mapped[str] = mapped_column(String(64), nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(32), nullable=True)
    category: Mapped[str] = mapped_column(String(32), default="food", nullable=False)
    market: Mapped[str] = mapped_column(String(16), default="IN", nullable=False)
    locale: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    identity_status: Mapped[str] = mapped_column(String(32), default="verified", nullable=False)
    safety_status: Mapped[str] = mapped_column(String(32), default="approved", nullable=False)
    model_version: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(40), nullable=False)
    evidence_version: Mapped[str] = mapped_column(String(40), nullable=False)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    ingredients: Mapped[dict] = mapped_column(JSON, nullable=False)
    nutrition: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    allergen_check: Mapped[dict] = mapped_column(JSON, nullable=False)
    sections: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)

    scan: Mapped["Scan"] = relationship(back_populates="report")
    citations: Mapped[list["Citation"]] = relationship(
        back_populates="report", cascade="all, delete-orphan", passive_deletes=True
    )
    translations: Mapped[list["ReportTranslation"]] = relationship(
        back_populates="report", cascade="all, delete-orphan", passive_deletes=True
    )


class Citation(Base):
    """Evidence source citation attached to a report."""

    __tablename__ = "citations"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("cit"))
    report_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("product_reports.id", ondelete="CASCADE"), index=True, nullable=False
    )
    source_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source_type: Mapped[str] = mapped_column(String(40), nullable=False)
    version_date: Mapped[str] = mapped_column(String(32), nullable=False)
    section: Mapped[str] = mapped_column(String(160), nullable=False)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)

    report: Mapped["ProductReport"] = relationship(back_populates="citations")


class ReportTranslation(Base):
    """Cached localized report payloads preserving structured facts and units."""

    __tablename__ = "report_translations"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("trn"))
    report_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("product_reports.id", ondelete="CASCADE"), index=True, nullable=False
    )
    locale: Mapped[str] = mapped_column(String(8), nullable=False)
    translated_sections: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    translated_ingredients_text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    report: Mapped["ProductReport"] = relationship(back_populates="translations")
