from pydantic import BaseModel, Field

from app.schemas.common import CamelModel


class NutrientSourcesRequest(BaseModel):
    nutrient: str = Field(..., min_length=1, max_length=80)
    dietary_filter: str | None = Field(default=None, max_length=60)


class NutrientSourceRowSchema(CamelModel):
    food_name: str = Field(alias="foodName")
    local_name: str | None = Field(default=None, alias="localName")
    amount_per_100g: float = Field(alias="amountPer100g")
    unit: str
    source: str
    caveat: str


class NutrientSourcesResponse(BaseModel):
    nutrient: str
    sources: list[NutrientSourceRowSchema]
