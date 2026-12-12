from collections import defaultdict
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.catalog import Product, ProductVariant
from app.models.reminder import ExpiryReminder
from app.models.scan import Scan, ScanCandidate, ScanExtractedField
from app.models.user import User
from app.schemas.scan import (
    CandidateVariantSchema,
    ConfirmScanRequest,
    ConfirmScanResponse,
    CreateScanRequest,
    CreateScanResponse,
    DashboardActivityPoint,
    DashboardResponse,
    ExtractedFieldSchema,
    QualityGateResultSchema,
    ScanDetailResponse,
    ScanHistoryPageResponse,
    ScanRecordResponse,
)
from app.services.gtin import is_valid_gtin
from app.services.quality_gate import evaluate_image_quality
from app.services.report_service import generate_report_for_scan
from app.services.safety_gate import check_category_gate
from app.services.storage_service import delete_local_media

DEFAULT_EXTRACTION_TEMPLATES = [
    ("brand", "Brand", "Unconfirmed Brand", 0.65),
    ("name", "Product name", "Packaged Product", 0.65),
    ("pack_size", "Pack size", "1 unit", 0.60),
    ("ingredients", "Ingredients", "", 0.55),
    ("warnings", "Label warnings", "", 0.55),
    ("expiry", "Expiry date", "", 0.50),
]


def _scan_to_record_dto(scan: Scan, report_id: str | None = None) -> ScanRecordResponse:
    return ScanRecordResponse(
        id=scan.id,
        state=scan.state,  # type: ignore[arg-type]
        category=scan.category,  # type: ignore[arg-type]
        product_name=scan.product_name,
        brand=scan.brand,
        barcode=scan.barcode,
        pack_size=scan.pack_size,
        confidence=scan.confidence,
        created_at=scan.created_at.isoformat(),
        report_id=report_id if report_id is not None else (scan.report.id if scan.report else None),
        notes=scan.notes,
        expiry_date=scan.expiry_date,
        allergen_potential_matches=list(scan.allergen_potential_matches or []),
    )


async def create_scan(
    db: AsyncSession,
    *,
    user: User,
    payload: CreateScanRequest,
    idempotency_key: str | None,
) -> CreateScanResponse:
    """Create a scan idempotently, run GTIN/quality/resolution stages, and persist state."""
    if idempotency_key:
        existing_res = await db.execute(
            select(Scan)
            .options(selectinload(Scan.report))
            .where(Scan.user_id == user.id, Scan.idempotency_key == idempotency_key)
        )
        existing_scan = existing_res.scalar_one_or_none()
        if existing_scan:
            return CreateScanResponse(
                scan_id=existing_scan.id,
                state=existing_scan.state,  # type: ignore[arg-type]
                report_id=existing_scan.report.id if existing_scan.report else None,
            )

    if payload.barcode:
        cleaned_barcode = payload.barcode.strip()
        if not is_valid_gtin(cleaned_barcode):
            raise ValidationAppError(
                "Invalid GTIN/EAN barcode check digit. Expected 8, 12, 13, or 14 valid digits.",
                code="INVALID_GTIN",
            )
    else:
        cleaned_barcode = None

    scan = Scan(
        user_id=user.id,
        idempotency_key=idempotency_key,
        state="created",
        barcode=cleaned_barcode,
        media_keys=list(payload.media_keys or []),
    )
    db.add(scan)
    await db.flush()

    # Photo flow: run deterministic quality gate
    if scan.media_keys:
        quality = evaluate_image_quality(scan.media_keys)
        scan.quality_gate = quality.model_dump(by_alias=True)
        if not quality.passed:
            scan.state = "retake_required"
            scan.detail = quality.guidance
            await db.commit()
            return CreateScanResponse(scan_id=scan.id, state="retake_required")

    # Barcode resolution
    if cleaned_barcode:
        match_res = await db.execute(
            select(ProductVariant, Product)
            .join(Product, ProductVariant.product_id == Product.id)
            .where(ProductVariant.barcode == cleaned_barcode)
        )
        matched = match_res.first()
        if matched:
            variant, product = matched
            allowed, block_reason = await check_category_gate(db, product.category, scan.id)
            if not allowed:
                scan.state = "blocked"
                scan.category = product.category
                scan.brand = product.brand
                scan.product_name = product.name
                scan.detail = block_reason
                await db.commit()
                return CreateScanResponse(scan_id=scan.id, state="blocked")

            scan.category = product.category
            scan.brand = product.brand
            scan.product_name = product.name
            scan.pack_size = variant.pack_size
            scan.resolved_variant_id = variant.id
            scan.confidence = 0.98
            scan.state = "complete"
            report = await generate_report_for_scan(db, scan=scan, user=user, variant=variant, product=product)
            await db.commit()
            return CreateScanResponse(scan_id=scan.id, state="complete", report_id=report.id)

    # Unresolved barcode or photo upload -> populate candidate variants & extracted fields for user confirmation
    scan.state = "needs_confirmation"
    scan.confidence = 0.72
    scan.detail = "Please review extracted label fields and select the matching product variant."

    for key, label, default_val, conf in DEFAULT_EXTRACTION_TEMPLATES:
        val = default_val
        if key == "brand" and cleaned_barcode:
            val = "Unlisted Brand"
        db.add(
            ScanExtractedField(
                scan_id=scan.id,
                field_key=key,
                label=label,
                value=val,
                confidence=conf,
                status="partially_verified",
                user_corrected=False,
            )
        )

    candidates_res = await db.execute(
        select(ProductVariant, Product).join(Product, ProductVariant.product_id == Product.id).limit(3)
    )
    for rank, (variant, product) in enumerate(candidates_res.all(), start=1):
        db.add(
            ScanCandidate(
                scan_id=scan.id,
                variant_id=variant.id,
                product_id=product.id,
                brand=product.brand,
                name=product.name,
                pack_size=variant.pack_size,
                barcode=variant.barcode,
                market=product.market,
                confidence=round(0.85 - (rank - 1) * 0.08, 2),
                category=product.category,
                rank=rank,
            )
        )

    await db.commit()
    return CreateScanResponse(scan_id=scan.id, state="needs_confirmation")


async def get_scan_detail(db: AsyncSession, scan_id: str, user_id: str) -> ScanDetailResponse:
    """Return scan state, extracted fields, candidate variants, and quality gate for owner."""
    res = await db.execute(
        select(Scan)
        .options(
            selectinload(Scan.extracted_fields),
            selectinload(Scan.candidates),
            selectinload(Scan.report),
        )
        .where(Scan.id == scan_id, Scan.user_id == user_id)
    )
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")

    return ScanDetailResponse(
        scan_id=scan.id,
        state=scan.state,  # type: ignore[arg-type]
        report_id=scan.report.id if scan.report else None,
        extracted_fields=[
            ExtractedFieldSchema(
                key=f.field_key,
                label=f.label,
                value=f.value,
                confidence=f.confidence,
                status=f.status,  # type: ignore[arg-type]
                user_corrected=f.user_corrected,
            )
            for f in scan.extracted_fields
        ]
        or None,
        candidates=[
            CandidateVariantSchema(
                variant_id=c.variant_id,
                product_id=c.product_id,
                brand=c.brand,
                name=c.name,
                pack_size=c.pack_size,
                barcode=c.barcode,
                market=c.market,
                confidence=c.confidence,
                category=c.category,  # type: ignore[arg-type]
            )
            for c in sorted(scan.candidates, key=lambda x: x.rank)
        ]
        or None,
        quality_gate=QualityGateResultSchema(**scan.quality_gate) if scan.quality_gate else None,
        detail=scan.detail,
    )


async def patch_scan_extractions(
    db: AsyncSession, scan_id: str, user_id: str, fields: dict[str, str]
) -> ScanRecordResponse:
    """Apply user corrections to extracted OCR fields."""
    res = await db.execute(
        select(Scan)
        .options(selectinload(Scan.extracted_fields), selectinload(Scan.report))
        .where(Scan.id == scan_id, Scan.user_id == user_id)
    )
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")

    field_map = {f.field_key: f for f in scan.extracted_fields}
    for key, new_val in fields.items():
        if key in field_map:
            field_row = field_map[key]
            if field_row.value != new_val:
                field_row.value = new_val
                field_row.status = "user_entered"
                field_row.user_corrected = True
        else:
            db.add(
                ScanExtractedField(
                    scan_id=scan.id,
                    field_key=key,
                    label=key.replace("_", " ").title(),
                    value=new_val,
                    confidence=1.0,
                    status="user_entered",
                    user_corrected=True,
                )
            )

    if "brand" in fields and fields["brand"].strip():
        scan.brand = fields["brand"].strip()
    if "name" in fields and fields["name"].strip():
        scan.product_name = fields["name"].strip()
    if "pack_size" in fields and fields["pack_size"].strip():
        scan.pack_size = fields["pack_size"].strip()
    if "expiry" in fields and fields["expiry"].strip():
        scan.expiry_date = fields["expiry"].strip()

    await db.commit()
    await db.refresh(scan)
    return _scan_to_record_dto(scan)


async def confirm_scan(
    db: AsyncSession, scan_id: str, user: User, payload: ConfirmScanRequest
) -> ConfirmScanResponse:
    """Confirm candidate variant or manual fields and generate the cited ProductReport."""
    res = await db.execute(
        select(Scan)
        .options(selectinload(Scan.extracted_fields), selectinload(Scan.report))
        .where(Scan.id == scan_id, Scan.user_id == user.id)
    )
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")

    if scan.report:
        return ConfirmScanResponse(scan_id=scan.id, report_id=scan.report.id)

    variant: ProductVariant | None = None
    product: Product | None = None
    if payload.variant_id:
        v_res = await db.execute(
            select(ProductVariant, Product)
            .join(Product, ProductVariant.product_id == Product.id)
            .where(ProductVariant.id == payload.variant_id)
        )
        matched = v_res.first()
        if not matched:
            raise NotFoundError("Selected variant not found.")
        variant, product = matched
        scan.resolved_variant_id = variant.id
        scan.brand = product.brand
        scan.product_name = product.name
        scan.pack_size = variant.pack_size
        scan.category = product.category
        scan.confidence = 0.95

    allowed, block_reason = await check_category_gate(db, scan.category, scan.id)
    if not allowed:
        scan.state = "blocked"
        scan.detail = block_reason
        await db.commit()
        raise ValidationAppError(block_reason or "Category blocked by safety policy.", code="CATEGORY_BLOCKED")

    manual_map = dict(payload.manual_entry or {})
    for field in scan.extracted_fields:
        manual_map.setdefault(field.field_key, field.value)

    report = await generate_report_for_scan(
        db, scan=scan, user=user, variant=variant, product=product, manual_entry=manual_map
    )
    scan.state = "complete"
    await db.commit()
    return ConfirmScanResponse(scan_id=scan.id, report_id=report.id)


async def list_scan_history(
    db: AsyncSession, user_id: str, cursor: str | None = None, limit: int = 20
) -> ScanHistoryPageResponse:
    """Return cursor-paginated scan history ordered newest-first."""
    stmt = (
        select(Scan)
        .options(selectinload(Scan.report))
        .where(Scan.user_id == user_id)
        .order_by(Scan.created_at.desc(), Scan.id.desc())
        .limit(limit + 1)
    )
    if cursor:
        try:
            cursor_dt = datetime.fromisoformat(cursor)
            stmt = stmt.where(Scan.created_at < cursor_dt)
        except ValueError as exc:
            raise ValidationAppError("Invalid pagination cursor.", code="INVALID_CURSOR") from exc

    res = await db.execute(stmt)
    rows = list(res.scalars().all())
    next_cursor = None
    if len(rows) > limit:
        rows = rows[:limit]
        next_cursor = rows[-1].created_at.isoformat()

    return ScanHistoryPageResponse(
        items=[_scan_to_record_dto(s) for s in rows],
        next_cursor=next_cursor,
    )


async def update_scan_notes(db: AsyncSession, scan_id: str, user_id: str, notes: str) -> ScanRecordResponse:
    """Persist user notes on a scan owned by the user."""
    res = await db.execute(
        select(Scan).options(selectinload(Scan.report)).where(Scan.id == scan_id, Scan.user_id == user_id)
    )
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")
    scan.notes = notes
    await db.commit()
    await db.refresh(scan)
    return _scan_to_record_dto(scan)


async def delete_scan(db: AsyncSession, scan_id: str, user_id: str) -> None:
    """Delete a scan, its local/stored label images, and derived reports/reminders."""
    res = await db.execute(select(Scan).where(Scan.id == scan_id, Scan.user_id == user_id))
    scan = res.scalar_one_or_none()
    if not scan:
        raise NotFoundError("Scan not found.")
    media_keys = list(scan.media_keys or [])
    await db.delete(scan)
    await db.commit()
    delete_local_media(media_keys)


async def get_dashboard_summary(db: AsyncSession, user_id: str) -> DashboardResponse:
    """Aggregate KPI counts, 7-day activity, and recent scans for the user dashboard."""
    scans_res = await db.execute(
        select(Scan)
        .options(selectinload(Scan.report))
        .where(Scan.user_id == user_id)
        .order_by(Scan.created_at.desc())
    )
    scans = list(scans_res.scalars().all())

    rem_res = await db.execute(
        select(ExpiryReminder).where(ExpiryReminder.user_id == user_id, ExpiryReminder.status == "scheduled")
    )
    reminders_count = len(rem_res.scalars().all())

    day_buckets: dict[str, dict[str, int]] = defaultdict(lambda: {"barcode": 0, "photo": 0})
    days_order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    for scan in scans:
        day_name = scan.created_at.strftime("%a")
        if scan.barcode:
            day_buckets[day_name]["barcode"] += 1
        else:
            day_buckets[day_name]["photo"] += 1

    activity = [
        DashboardActivityPoint(
            day=d,
            barcode=day_buckets[d]["barcode"],
            photo=day_buckets[d]["photo"],
        )
        for d in days_order
    ]

    return DashboardResponse(
        total_scans=len(scans),
        verified_reports=sum(1 for s in scans if s.state == "complete"),
        allergen_alert_count=sum(1 for s in scans if len(s.allergen_potential_matches or []) > 0),
        reminders_count=reminders_count,
        activity=activity,
        recent_scans=[_scan_to_record_dto(s) for s in scans[:10]],
    )
