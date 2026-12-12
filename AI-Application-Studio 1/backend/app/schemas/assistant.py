from pydantic import BaseModel, Field


class AssistantMessageRequest(BaseModel):
    report_id: str = Field(..., min_length=1)
    message: str = Field(..., min_length=1, max_length=2000)


class ProposedActionSchema(BaseModel):
    id: str
    summary: str
    type: str


class AssistantMessageResponse(BaseModel):
    reply: str
    blocked: bool | None = None
    emergency: bool | None = None
    proposed_action: ProposedActionSchema | None = None


class AssistantActionConfirmResponse(BaseModel):
    status: str
