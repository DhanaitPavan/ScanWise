from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.report import (
    ProductReportResponse,
    ReportFeedbackRequest,
    ReportFeedbackResponse,
    TranslateReportRequest,
)
from app.services import report_service

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/{report_id}", response_model=ProductReportResponse, summary="Get cited product report")
async def get_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProductReportResponse:
    return await report_service.get_report_for_user(db, report_id, current_user.id)


@router.post("/{report_id}/translate", response_model=ProductReportResponse, summary="Translate report to en, hi, or mr")
async def translate_report(
    report_id: str,
    payload: TranslateReportRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProductReportResponse:
    return await report_service.translate_report_for_user(db, report_id, current_user.id, payload.language)


@router.post("/{report_id}/feedback", response_model=ReportFeedbackResponse, summary="Submit report error feedback")
async def submit_feedback(
    report_id: str,
    payload: ReportFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReportFeedbackResponse:
    review_id = await report_service.submit_report_feedback(
        db, report_id, current_user.id, payload.reason, payload.details
    )
    return ReportFeedbackResponse(review_id=review_id)
