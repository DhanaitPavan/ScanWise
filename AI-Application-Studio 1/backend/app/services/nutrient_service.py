from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.catalog import WholeFoodNutrient
from app.schemas.nutrient import NutrientSourceRowSchema, NutrientSourcesResponse


async def list_supported_nutrients(db: AsyncSession) -> list[str]:
    """Return distinct nutrient names available in NatureFirst composition tables."""
    res = await db.execute(select(WholeFoodNutrient.nutrient).distinct().order_by(WholeFoodNutrient.nutrient))
    return [row[0] for row in res.all()]


async def query_nutrient_sources(
    db: AsyncSession, nutrient: str, dietary_filter: str | None = None
) -> NutrientSourcesResponse:
    """Look up whole-food sources for a nutrient ordered by amount per 100 g."""
    res = await db.execute(
        select(WholeFoodNutrient)
        .where(WholeFoodNutrient.nutrient.ilike(nutrient.strip()))
        .order_by(WholeFoodNutrient.amount_per_100g.desc())
    )
    rows = list(res.scalars().all())
    if dietary_filter:
        flt = dietary_filter.strip().lower()
        rows = [r for r in rows if any(tag.lower() == flt for tag in (r.dietary_tags or []))]

    return NutrientSourcesResponse(
        nutrient=nutrient.strip(),
        sources=[
            NutrientSourceRowSchema(
                food_name=r.food_name,
                local_name=r.local_name,
                amount_per_100g=r.amount_per_100g,
                unit=r.unit,
                source=r.source,
                caveat=r.caveat,
            )
            for r in rows
        ],
    )
