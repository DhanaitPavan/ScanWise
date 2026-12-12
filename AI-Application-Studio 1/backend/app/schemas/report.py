from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import CamelModel, ProductCategory, SupportedLocale, VerificationStatus


class CitationSchema(CamelModel):
    id: str
    source_name: str = Field(alias="sourceName")
    source_type: Literal["official_label", "fssai", "ifct", "usda", "openfoodfacts", "dailymed"] = Field(
        alias="sourceType"
    )
    version_date: str = Field(alias="versionDate")
    section: str
    url: str | None = None


class NutritionRowSchema(CamelModel):
    nutrient: str
    per_100g: float | None = Field(alias="per100g")
    per_serving: float | None = Field(alias="perServing")
    unit: str
    daily_value_pct: float | None = Field(default=None, alias="dailyValuePct")
    status: VerificationStatus


class ReportSectionSchema(CamelModel):
    id: str
    title: str
    summary: str
    status: VerificationStatus
    citation_ids: list[str] = Field(alias="citationIds")


class IngredientsBlockSchema(CamelModel):
    text: str
    status: VerificationStatus
    citation_ids: list[str] = Field(alias="citationIds")


class AllergenMatchSchema(CamelModel):
    allergen: str
    matched_term: str = Field(alias="matchedTerm")
    note: str


class AllergenCheckSchema(CamelModel):
    checked_against: list[str] = Field(alias="checkedAgainst")
    potential_matches: list[AllergenMatchSchema] = Field(alias="potentialMatches")
    disclaimer: str


class ProductReportResponse(CamelModel):
    id: str
    scan_id: str = Field(alias="scanId")
    product_id: str = Field(alias="productId")
    variant_id: str = Field(alias="variantId")
    brand: str
    name: str
    pack_size: str = Field(alias="packSize")
    serving_size: str = Field(alias="servingSize")
    barcode: str | None = None
    category: ProductCategory
    market: str
    locale: SupportedLocale
    identity_status: VerificationStatus = Field(alias="identityStatus")
    safety_status: Literal["approved", "qualified", "blocked"] = Field(alias="safetyStatus")
    model_version: str = Field(alias="modelVersion")
    prompt_version: str = Field(alias="promptVersion")
    evidence_version: str = Field(alias="evidenceVersion")
    generated_at: str = Field(alias="generatedAt")
    ingredients: IngredientsBlockSchema
    nutrition: list[NutritionRowSchema]
    allergen_check: AllergenCheckSchema = Field(alias="allergenCheck")
    sections: list[ReportSectionSchema]
    citations: list[CitationSchema]


class TranslateReportRequest(BaseModel):
    language: SupportedLocale


class ReportFeedbackRequest(BaseModel):
    reason: str = Field(..., min_length=1, max_length=80)
    details: str = Field(..., min_length=1, max_length=2000)


class ReportFeedbackResponse(BaseModel):
    review_id: str
