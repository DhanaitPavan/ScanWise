from pydantic import BaseModel, Field

from app.schemas.report import ProductReportResponse
from app.schemas.scan import CandidateVariantSchema


class CompareProductsRequest(BaseModel):
    variant_ids: list[str] = Field(..., min_length=2, max_length=5)
    criteria: list[str] = Field(default_factory=list)


class CompareProductsResponse(BaseModel):
    variants: list[ProductReportResponse]
    missing_fields: dict[str, list[str]]


class VariantListResponse(BaseModel):
    items: list[CandidateVariantSchema]
