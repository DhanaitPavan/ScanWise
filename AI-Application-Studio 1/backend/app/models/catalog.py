from datetime import datetime

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, new_id, utc_now


class EvidenceSource(TimestampMixin, Base):
    """External authoritative product or food composition source registry."""

    __tablename__ = "evidence_sources"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("src"))
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    adapter: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    schedule: Mapped[str] = mapped_column(String(80), nullable=False)
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_status: Mapped[str] = mapped_column(String(24), default="success", nullable=False)
    records_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    ingestion_runs: Mapped[list["IngestionRun"]] = relationship(
        back_populates="source", cascade="all, delete-orphan"
    )


class IngestionRun(Base):
    """Execution history for scheduled or manual data source ingestion jobs."""

    __tablename__ = "ingestion_runs"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("run"))
    source_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("evidence_sources.id", ondelete="CASCADE"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(String(24), default="running", nullable=False)
    records_processed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    source: Mapped["EvidenceSource"] = relationship(back_populates="ingestion_runs")


class Product(TimestampMixin, Base):
    """Canonical product entity shared across pack-size variants."""

    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("prd"))
    brand: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(200), index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="food", nullable=False)
    market: Mapped[str] = mapped_column(String(16), default="IN", nullable=False)

    variants: Mapped[list["ProductVariant"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )


class ProductVariant(TimestampMixin, Base):
    """Specific pack size / barcode variant with verified evidence nutrition and ingredients."""

    __tablename__ = "product_variants"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("var"))
    product_id: Mapped[str] = mapped_column(
        String(40), ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False
    )
    pack_size: Mapped[str] = mapped_column(String(64), nullable=False)
    serving_size: Mapped[str] = mapped_column(String(64), default="100 g", nullable=False)
    barcode: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, nullable=True)
    ingredients_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    nutrition_rows: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    source_name: Mapped[str] = mapped_column(String(160), default="OpenFoodFacts India", nullable=False)
    source_type: Mapped[str] = mapped_column(String(40), default="openfoodfacts", nullable=False)
    evidence_version: Mapped[str] = mapped_column(String(40), default="ev-2026-12-01", nullable=False)

    product: Mapped["Product"] = relationship(back_populates="variants")


class WholeFoodNutrient(Base):
    """NatureFirst whole-food nutrient composition reference rows (IFCT / USDA)."""

    __tablename__ = "whole_food_nutrients"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("wfn"))
    nutrient: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    food_name: Mapped[str] = mapped_column(String(160), nullable=False)
    local_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    amount_per_100g: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(24), nullable=False)
    source: Mapped[str] = mapped_column(String(120), nullable=False)
    dietary_tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    caveat: Mapped[str] = mapped_column(Text, nullable=False)
