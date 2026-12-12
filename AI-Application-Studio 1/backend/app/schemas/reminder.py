from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import CamelModel


class CreateReminderRequest(BaseModel):
    expiry_date: date
    remind_days_before: int = Field(default=7, ge=1, le=90)


class ExpiryReminderResponse(CamelModel):
    id: str
    scan_id: str = Field(alias="scanId")
    product_name: str = Field(alias="productName")
    brand: str
    expiry_date: str = Field(alias="expiryDate")
    remind_days_before: int = Field(alias="remindDaysBefore")
    status: Literal["scheduled", "sent", "cancelled"]


class ReminderListResponse(BaseModel):
    items: list[ExpiryReminderResponse]
