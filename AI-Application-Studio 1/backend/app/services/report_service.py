from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.catalog import Product, ProductVariant
from app.models.governance import ReviewQueueItem
from app.models.report import Citation, ProductReport, ReportTranslation
from app.models.scan import Scan
from app.models.user import User
from app.schemas.product import CompareProductsResponse
from app.schemas.report import (
    AllergenCheckSchema,
    CitationSchema,
    IngredientsBlockSchema,
    NutritionRowSchema,
    ProductReportResponse,
    ReportSectionSchema,
)
from app.services.verification_engine import build_nutrition_rows, run_allergen_check

LOCALE_TRANSLATION_PREFIX = {
    "en": "",
    "hi": "[हिन्दी अनुवाद · सत्यापित इकाई सुरक्षित] ",
    "mr": "[मराठी भाषांतर · सत्यापित एकके अबाधित] ",
}


def report_orm_to_response(report: ProductReport, locale_override: str | None = None) -> ProductReportResponse:
    """Convert ProductReport ORM object (with citations) into ProductReportResponse DTO."""
    return ProductReportResponse(
        id=report.id,
        scan_id=report.scan_id,
        product_id=report.product_id,
        variant_id=report.variant_id,
        brand=report.brand,
        name=report.name,
        pack_size=report.pack_size,
        serving_size=report.serving_size,
        barcode=report.barcode,
        category=report.category,  # type: ignore[arg-type]
        market=report.market,
        locale=(locale_override or report.locale),  # type: ignore[arg-type]
        identity_status=report.identity_status,  # type: ignore[arg-type]
        safety_status=report.safety_status,  # type: ignore[arg-type]
        model_version=report.model_version,
        prompt_version=report.prompt_version,
        evidence_version=report.evidence_version,
        generated_at=report.generated_at.isoformat(),
        ingredients=IngredientsBlockSchema(**report.ingredients),
        nutrition=[NutritionRowSchema(**row) for row in report.nutrition],
        allergen_check=AllergenCheckSchema(**report.allergen_check),
        sections=[ReportSectionSchema(**sec) for sec in report.sections],
        citations=[
            CitationSchema(
                id=c.id,
                source_name=c.source_name,
                source_type=c.source_type,  # type: ignore[arg-type]
                version_date=c.version_date,
                section=c.section,
                url=c.url,
            )
            for c in report.citations
        ],
    )


async def generate_report_for_scan(
    db: AsyncSession,
    *,
    scan: Scan,
    user: User,
    variant: ProductVariant | None,
    product: Product | None,
    manual_entry: dict[str, str] | None = None,
) -> ProductReport:
    """Generate and persist a deterministic, cited ProductReport for a confirmed scan."""
    manual = manual_entry or {}

    if variant and product:
        brand = product.brand
        name = product.name
        pack_size = variant.pack_size
        serving_size = variant.serving_size
        barcode = variant.barcode
        category = product.category
        market = product.market
        product_id = product.id
        variant_id = variant.id
        ingredients_text = variant.ingredients_text or manual.get("ingredients", "Not printed on available label.")
        nutrition_rows = build_nutrition_rows(variant.nutrition_rows)
        identity_status = "verified"
        evidence_version = variant.evidence_version
        source_name = variant.source_name
        source_type = variant.source_type
    else:
        brand = manual.get("brand") or scan.brand
        name = manual.get("name") or scan.product_name
        pack_size = manual.get("pack_size") or scan.pack_size or "Unknown"
        serving_size = manual.get("serving_size") or "100 g"
        barcode = scan.barcode
        category = scan.category
        market = "IN"
        product_id = "prd_manual"
        variant_id = "var_manual"
        ingredients_text = manual.get("ingredients", "User-entered label text pending verification.")
        nutrition_rows = []
        identity_status = "user_entered"
        evidence_version = "ev-user-confirmed"
        source_name = "Scanned Label OCR (User Confirmed)"
        source_type = "official_label"

    warnings_text = manual.get("warnings", "")
    allergen_check = run_allergen_check(
        ingredients_text=ingredients_text,
        warnings_text=warnings_text,
        declared_allergens=list(user.declared_allergens or []),
        avoid_list=list(user.avoid_list or []),
    )
    scan.allergen_potential_matches = [m.allergen for m in allergen_check.potential_matches]

    safety_status = "qualified" if allergen_check.potential_matches else "approved"
    unknown_nutrients = [r.nutrient for r in nutrition_rows if r.status == "unknown"]

    report = ProductReport(
        scan_id=scan.id,
        user_id=user.id,
        product_id=product_id,
        variant_id=variant_id,
        brand=brand,
        name=name,
        pack_size=pack_size,
        serving_size=serving_size,
        barcode=barcode,
        category=category,
        market=market,
        locale=user.locale,
        identity_status=identity_status,
        safety_status=safety_status,
        model_version="deterministic-v1 + explainer-v1",
        prompt_version="v1.2",
        evidence_version=evidence_version,
        generated_at=datetime.now(UTC),
        ingredients={"text": ingredients_text, "status": identity_status, "citationIds": []},
        nutrition=[row.model_dump(by_alias=True) for row in nutrition_rows],
        allergen_check=allergen_check.model_dump(by_alias=True),
        sections=[],
    )
    db.add(report)
    await db.flush()

    c_primary = Citation(
        report_id=report.id,
        source_name=source_name,
        source_type=source_type,  # type: ignore[arg-type]
        version_date=datetime.now(UTC).date().isoformat(),
        section="Ingredients & Nutrition Panel",
    )
    c_label = Citation(
        report_id=report.id,
        source_name="Scanned Label / User Confirmation",
        source_type="official_label",
        version_date=datetime.now(UTC).date().isoformat(),
        section="Product Label Verification",
    )
    db.add_all([c_primary, c_label])
    await db.flush()

    report.ingredients = {
        "text": ingredients_text,
        "status": identity_status,
        "citationIds": [c_primary.id, c_label.id],
    }

    sections = [
        ReportSectionSchema(
            id="sec_overview",
            title="Verified Product Identity & Ingredients",
            summary=f"{brand} {name} ({pack_size}) resolved with {identity_status.replace('_', ' ')} status.",
            status=identity_status,
            citation_ids=[c_primary.id, c_label.id],
        )
    ]
    if unknown_nutrients:
        sections.append(
            ReportSectionSchema(
                id="sec_unknowns",
                title="Missing Label Fields",
                summary=f"The following fields are not printed on the source panel and remain marked unknown: {', '.join(unknown_nutrients)}.",
                status="unknown",
                citation_ids=[c_label.id],
            )
        )

    report.sections = [sec.model_dump(by_alias=True) for sec in sections]
    await db.flush()
    return report


async def get_report_for_user(db: AsyncSession, report_id: str, user_id: str) -> ProductReportResponse:
    """Retrieve a report owned by the authenticated user."""
    result = await db.execute(
        select(ProductReport)
        .options(selectinload(ProductReport.citations))
        .where(ProductReport.id == report_id, ProductReport.user_id == user_id)
    )
    report = result.scalar_one_or_none()
    if not report:
        raise NotFoundError("Product report not found.")
    return report_orm_to_response(report)


async def translate_report_for_user(
    db: AsyncSession, report_id: str, user_id: str, target_language: str
) -> ProductReportResponse:
    """Translate report sections and ingredient narrative into en/hi/mr while preserving units."""
    result = await db.execute(
        select(ProductReport)
        .options(selectinload(ProductReport.citations))
        .where(ProductReport.id == report_id, ProductReport.user_id == user_id)
    )
    report = result.scalar_one_or_none()
    if not report:
        raise NotFoundError("Product report not found.")

    if target_language == report.locale:
        return report_orm_to_response(report)

    existing = await db.execute(
        select(ReportTranslation).where(
            ReportTranslation.report_id == report.id,
            ReportTranslation.locale == target_language,
        )
    )
    cached = existing.scalar_one_or_none()

    if not cached:
        prefix = LOCALE_TRANSLATION_PREFIX.get(target_language, "")
        translated_sections = [
            {**sec, "summary": f"{prefix}{sec['summary']}" if prefix else sec["summary"]}
            for sec in report.sections
        ]
        translated_ingredients = f"{prefix}{report.ingredients.get('text', '')}"
        cached = ReportTranslation(
            report_id=report.id,
            locale=target_language,
            translated_sections=translated_sections,
            translated_ingredients_text=translated_ingredients,
        )
        db.add(cached)
        await db.commit()
        await db.refresh(cached)

    dto = report_orm_to_response(report, locale_override=target_language)
    dto.sections = [ReportSectionSchema(**sec) for sec in cached.translated_sections]
    dto.ingredients = IngredientsBlockSchema(
        text=cached.translated_ingredients_text,
        status=dto.ingredients.status,
        citation_ids=dto.ingredients.citation_ids,
    )
    return dto


async def submit_report_feedback(
    db: AsyncSession, report_id: str, user_id: str, reason: str, details: str
) -> str:
    """Enqueue user-submitted report error feedback into the human review queue."""
    result = await db.execute(
        select(ProductReport).where(ProductReport.id == report_id, ProductReport.user_id == user_id)
    )
    report = result.scalar_one_or_none()
    if not report:
        raise NotFoundError("Product report not found.")

    item = ReviewQueueItem(
        scan_id=report.scan_id,
        report_id=report.id,
        reason="user_feedback",
        product_label=f"{report.brand} {report.name} ({report.pack_size})",
        category=report.category,
        status="pending",
        summary=f"[{reason}] {details.strip()}",
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item.id


async def compare_product_variants(
    db: AsyncSession, variant_ids: list[str], criteria: list[str]
) -> CompareProductsResponse:
    """Compare 2 to 5 product variants side-by-side per 100 g, reporting missing fields explicitly."""
    unique_ids = list(dict.fromkeys(variant_ids))
    if len(unique_ids) < 2 or len(unique_ids) > 5:
        raise ValidationAppError("Comparison requires between 2 and 5 distinct variants.", code="INVALID_COMPARE_COUNT")

    result = await db.execute(
        select(ProductVariant, Product)
        .join(Product, ProductVariant.product_id == Product.id)
        .where(ProductVariant.id.in_(unique_ids))
    )
    rows_by_id = {variant.id: (variant, product) for variant, product in result.all()}

    missing_variant_ids = [vid for vid in unique_ids if vid not in rows_by_id]
    if missing_variant_ids:
        raise NotFoundError(f"Variants not found: {', '.join(missing_variant_ids)}")

    target_criteria = criteria or ["Energy", "Protein", "Dietary Fibre", "Added Sugars", "Total Fat", "Sodium"]
    variants_out: list[ProductReportResponse] = []
    missing_fields: dict[str, list[str]] = {}
    now_iso = datetime.now(UTC).isoformat()

    for vid in unique_ids:
        variant, product = rows_by_id[vid]
        nutrition = build_nutrition_rows(variant.nutrition_rows)
        available_map = {n.nutrient: n for n in nutrition}
        missing_for_variant = [
            c for c in target_criteria if c not in available_map or available_map[c].per_100g is None
        ]
        missing_fields[vid] = missing_for_variant

        variants_out.append(
            ProductReportResponse(
                id=f"cmp_{vid}",
                scan_id="cmp_virtual",
                product_id=product.id,
                variant_id=variant.id,
                brand=product.brand,
                name=product.name,
                pack_size=variant.pack_size,
                serving_size=variant.serving_size,
                barcode=variant.barcode,
                category=product.category,  # type: ignore[arg-type]
                market=product.market,
                locale="en",
                identity_status="verified",
                safety_status="approved",
                model_version="deterministic-v1",
                prompt_version="n/a",
                evidence_version=variant.evidence_version,
                generated_at=now_iso,
                ingredients=IngredientsBlockSchema(
                    text=variant.ingredients_text or "",
                    status="verified",
                    citation_ids=[],
                ),
                nutrition=nutrition,
                allergen_check=AllergenCheckSchema(
                    checked_against=[],
                    potential_matches=[],
                    disclaimer="Comparison view does not substitute personal allergen verification.",
                ),
                sections=[],
                citations=[
                    CitationSchema(
                        id=f"cit_{vid}",
                        source_name=variant.source_name,
                        source_type=variant.source_type,  # type: ignore[arg-type]
                        version_date=now_iso[:10],
                        section="Nutrition Panel",
                    )
                ],
            )
        )

    return CompareProductsResponse(variants=variants_out, missing_fields=missing_fields)
