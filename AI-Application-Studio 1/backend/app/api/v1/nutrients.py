from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.nutrient import NutrientSourcesRequest, NutrientSourcesResponse
from app.services import nutrient_service
from app.services.seed_service import ensure_reference_data

router = APIRouter(prefix="/nutrients", tags=["NatureFirst"])


@router.get("", response_model=list[str], summary="List available NatureFirst nutrients")
async def list_nutrients(db: AsyncSession = Depends(get_db)) -> list[str]:
    await ensure_reference_data(db)
    return await nutrient_service.list_supported_nutrients(db)


@router.post("/sources", response_model=NutrientSourcesResponse, summary="Query whole-food sources for a nutrient")
async def get_nutrient_sources(
    payload: NutrientSourcesRequest,
    db: AsyncSession = Depends(get_db),
) -> NutrientSourcesResponse:
    await ensure_reference_data(db)
    return await nutrient_service.query_nutrient_sources(db, payload.nutrient, payload.dietary_filter)
