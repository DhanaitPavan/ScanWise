from typing import Literal

from pydantic import BaseModel, ConfigDict

VerificationStatus = Literal["verified", "partially_verified", "user_entered", "unknown"]
ProductCategory = Literal["food", "supplement", "cosmetic", "household", "medicine"]
SupportedLocale = Literal["en", "hi", "mr"]
UserRole = Literal["user", "reviewer", "admin"]
ScanState = Literal[
    "created",
    "quality_check",
    "extracting",
    "resolving",
    "needs_confirmation",
    "analyzing",
    "complete",
    "retake_required",
    "failed",
    "blocked",
]


class CamelModel(BaseModel):
    """Base schema that serializes to camelCase aliases while accepting Python field names."""

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)
