from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.assistant import (
    AssistantActionConfirmResponse,
    AssistantMessageRequest,
    AssistantMessageResponse,
)
from app.services import assistant_service

router = APIRouter(prefix="/assistant", tags=["AI Assistant"])


@router.post("/messages", response_model=AssistantMessageResponse, summary="Ask a report-scoped follow-up question")
async def send_message(
    payload: AssistantMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AssistantMessageResponse:
    return await assistant_service.handle_assistant_message(
        db,
        user=current_user,
        report_id=payload.report_id,
        message=payload.message,
    )


@router.post(
    "/actions/{action_id}/confirm",
    response_model=AssistantActionConfirmResponse,
    summary="Confirm a two-phase proposed assistant action",
)
async def confirm_action(
    action_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AssistantActionConfirmResponse:
    return await assistant_service.confirm_assistant_action(db, user_id=current_user.id, action_id=action_id)
