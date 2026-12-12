from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.assistant import AssistantMessage, AssistantProposedAction
from app.models.report import ProductReport
from app.models.user import User
from app.schemas.assistant import (
    AssistantActionConfirmResponse,
    AssistantMessageResponse,
    ProposedActionSchema,
)
from app.services.safety_gate import evaluate_assistant_safety


async def handle_assistant_message(
    db: AsyncSession, *, user: User, report_id: str, message: str
) -> AssistantMessageResponse:
    """Answer report-scoped user questions with safety gates and two-phase write proposals."""
    res = await db.execute(
        select(ProductReport)
        .options(selectinload(ProductReport.citations))
        .where(ProductReport.id == report_id, ProductReport.user_id == user.id)
    )
    report = res.scalar_one_or_none()
    if not report:
        raise NotFoundError("Product report not found.")

    blocked, emergency, safety_reply = await evaluate_assistant_safety(
        db, report_id=report.id, category=report.category, message=message
    )
    if blocked and safety_reply:
        db.add(
            AssistantMessage(
                report_id=report.id,
                user_id=user.id,
                user_message=message,
                reply=safety_reply,
                blocked=True,
                emergency=emergency,
            )
        )
        await db.commit()
        return AssistantMessageResponse(reply=safety_reply, blocked=True, emergency=emergency)

    lower_msg = message.lower()
    proposed_action: ProposedActionSchema | None = None

    if "remind" in lower_msg or "expiry" in lower_msg:
        action = AssistantProposedAction(
            report_id=report.id,
            user_id=user.id,
            action_type="create_reminder_prompt",
            summary=f"Open expiry reminder confirmation for {report.brand} {report.name}",
            payload={"scan_id": report.scan_id, "remind_days_before": 7},
            status="pending",
        )
        db.add(action)
        await db.flush()
        proposed_action = ProposedActionSchema(id=action.id, summary=action.summary, type=action.action_type)
        reply = (
            f"To schedule an expiry reminder for {report.brand} {report.name}, please confirm the action below "
            "and verify the expiry date printed on your pack."
        )
    elif "allergen" in lower_msg or "peanut" in lower_msg or "milk" in lower_msg or "soy" in lower_msg:
        matches = report.allergen_check.get("potentialMatches", [])
        if matches:
            matched_desc = "; ".join(f"{m['allergen']} ({m['matchedTerm']})" for m in matches)
            reply = (
                f"Potential allergen matches on {report.brand} {report.name}: {matched_desc}. "
                f"{report.allergen_check.get('disclaimer', '')}"
            )
        else:
            reply = (
                f"No potential matches were found against your declared list ({', '.join(report.allergen_check.get('checkedAgainst', [])) or 'none'}). "
                f"{report.allergen_check.get('disclaimer', '')}"
            )
    else:
        nutrients_summary = ", ".join(
            f"{n['nutrient']}: {n['per100g']} {n['unit']}/100g"
            for n in report.nutrition[:4]
            if n.get("per100g") is not None
        )
        reply = (
            f"Based on verified report {report.id} ({report.brand} {report.name}, {report.pack_size}): "
            f"Ingredients: {report.ingredients.get('text', 'N/A')}. "
            f"Key nutrition: {nutrients_summary or 'See nutrition table'}. "
            f"Sources cited: {len(report.citations)}."
        )

    db.add(
        AssistantMessage(
            report_id=report.id,
            user_id=user.id,
            user_message=message,
            reply=reply,
            blocked=False,
            emergency=False,
        )
    )
    await db.commit()
    return AssistantMessageResponse(reply=reply, blocked=False, emergency=False, proposed_action=proposed_action)


async def confirm_assistant_action(
    db: AsyncSession, *, user_id: str, action_id: str
) -> AssistantActionConfirmResponse:
    """Confirm and mark a two-phase assistant action as executed."""
    res = await db.execute(
        select(AssistantProposedAction).where(
            AssistantProposedAction.id == action_id,
            AssistantProposedAction.user_id == user_id,
        )
    )
    action = res.scalar_one_or_none()
    if not action:
        raise NotFoundError("Proposed assistant action not found.")
    action.status = "confirmed"
    action.confirmed_at = datetime.now(UTC)
    await db.commit()
    return AssistantActionConfirmResponse(status="confirmed")
