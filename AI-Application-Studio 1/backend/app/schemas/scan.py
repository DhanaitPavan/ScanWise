from pydantic import BaseModel, Field, model_validator

from app.schemas.common import CamelModel, ProductCategory, ScanState, VerificationStatus


class PresignUploadRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    content_type: str = Field(..., pattern=r"^image/(jpeg|png|webp)$")


class PresignUploadResponse(BaseModel):
    upload_url: str
    media_key: str


class CreateScanRequest(BaseModel):
    barcode: str | None = Field(default=None, max_length=32)
    media_keys: list[str] | None = Field(default=None, max_length=5)

    @model_validator(mode="after")
    def _validate_input(self) -> "CreateScanRequest":
        if not self.barcode and not self.media_keys:
            raise ValueError("Either barcode or media_keys must be provided.")
        return self


class CreateScanResponse(BaseModel):
    scan_id: str
    state: ScanState
    report_id: str | None = None


class QualityGateResultSchema(CamelModel):
    passed: bool
    blur_score: float = Field(alias="blurScore")
    glare_detected: bool = Field(alias="glareDetected")
    rotation_deg: float = Field(alias="rotationDeg")
    crop_issue: bool = Field(alias="cropIssue")
    guidance: str


class ExtractedFieldSchema(CamelModel):
    key: str
    label: str
    value: str
    confidence: float
    status: VerificationStatus
    user_corrected: bool | None = Field(default=None, alias="userCorrected")


class CandidateVariantSchema(CamelModel):
    variant_id: str = Field(alias="variantId")
    product_id: str = Field(alias="productId")
    brand: str
    name: str
    pack_size: str = Field(alias="packSize")
    barcode: str | None = None
    market: str
    confidence: float
    category: ProductCategory


class ScanDetailResponse(BaseModel):
    scan_id: str
    state: ScanState
    report_id: str | None = None
    extracted_fields: list[ExtractedFieldSchema] | None = None
    candidates: list[CandidateVariantSchema] | None = None
    quality_gate: QualityGateResultSchema | None = None
    detail: str | None = None


class ScanRecordResponse(CamelModel):
    id: str
    state: ScanState
    category: ProductCategory
    product_name: str = Field(alias="productName")
    brand: str
    barcode: str | None = None
    pack_size: str | None = Field(default=None, alias="packSize")
    confidence: float
    created_at: str = Field(alias="createdAt")
    report_id: str | None = Field(default=None, alias="reportId")
    notes: str | None = None
    expiry_date: str | None = Field(default=None, alias="expiryDate")
    allergen_potential_matches: list[str] = Field(alias="allergenPotentialMatches")


class ScanHistoryPageResponse(BaseModel):
    items: list[ScanRecordResponse]
    next_cursor: str | None = None


class PatchExtractionsRequest(BaseModel):
    fields: dict[str, str]


class PatchScanNotesRequest(BaseModel):
    notes: str = Field(..., max_length=1000)


class ConfirmScanRequest(BaseModel):
    variant_id: str | None = None
    manual_entry: dict[str, str] | None = None


class ConfirmScanResponse(BaseModel):
    scan_id: str
    report_id: str


class DashboardActivityPoint(BaseModel):
    day: str
    barcode: int
    photo: int


class DashboardResponse(BaseModel):
    total_scans: int
    verified_reports: int
    allergen_alert_count: int
    reminders_count: int
    activity: list[DashboardActivityPoint]
    recent_scans: list[ScanRecordResponse]
