from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.common import CamelModel, ProductCategory


class AdminSourceSchema(CamelModel):
    id: str
    name: str
    adapter: str
    schedule: str
    last_run_at: str = Field(alias="lastRunAt")
    last_status: Literal["success", "failed", "running"] = Field(alias="lastStatus")
    records_count: int = Field(alias="recordsCount")


class AdminSourcesResponse(BaseModel):
    items: list[AdminSourceSchema]


class IngestionRunTriggerResponse(BaseModel):
    run_id: str


class IngestionRunSchema(CamelModel):
    id: str
    source_id: str = Field(alias="sourceId")
    source_name: str = Field(alias="sourceName")
    status: Literal["success", "failed", "running"]
    records_processed: int = Field(alias="recordsProcessed")
    started_at: str = Field(alias="startedAt")
    finished_at: str | None = Field(default=None, alias="finishedAt")


class IngestionRunsResponse(BaseModel):
    items: list[IngestionRunSchema]


class ReviewQueueItemSchema(CamelModel):
    id: str
    reason: Literal["low_confidence_match", "ocr_conflict", "safety_block", "user_feedback"]
    product_label: str = Field(alias="productLabel")
    category: ProductCategory
    created_at: str = Field(alias="createdAt")
    status: Literal["pending", "resolved"]
    summary: str


class ReviewQueueResponse(BaseModel):
    items: list[ReviewQueueItemSchema]


class ResolveReviewRequest(BaseModel):
    resolution: Literal["approve", "reject"]
    note: str = Field(default="", max_length=2000)


class SafetyBlockItemSchema(CamelModel):
    id: str
    report_id: str = Field(alias="reportId")
    category: ProductCategory
    rule_triggered: str = Field(alias="ruleTriggered")
    created_at: str = Field(alias="createdAt")
    reason: str


class SafetyBlocksResponse(BaseModel):
    items: list[SafetyBlockItemSchema]
