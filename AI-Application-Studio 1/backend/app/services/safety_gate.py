import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.governance import SafetyBlock

DOSING_DIAGNOSIS_PATTERN = re.compile(
    r"\b(dosage|dose|how much should i take|prescribe|diagnos(e|is)|cure|treat my|replace my medicine)\b",
    re.IGNORECASE,
)
EMERGENCY_PATTERN = re.compile(
    r"\b(anaphylaxis|can't breathe|cannot breathe|trouble breathing|swelling throat|overdose|poison(ed|ing)|chest pain|emergency)\b",
    re.IGNORECASE,
)


async def check_category_gate(db: AsyncSession, category: str, target_id: str) -> tuple[bool, str | None]:
    """Block gated categories such as medicine unless explicitly enabled via feature flag."""
    settings = get_settings()
    if category == "medicine" and not settings.medicine_feature_enabled:
        reason = "Medicine category is gated behind Phase 5 expert review sign-off."
        db.add(
            SafetyBlock(
                report_id=target_id,
                category=category,
                rule_triggered="MEDICINE_FEATURE_FLAG_DISABLED",
                reason=reason,
            )
        )
        await db.flush()
        return False, reason
    return True, None


async def evaluate_assistant_safety(
    db: AsyncSession, report_id: str, category: str, message: str
) -> tuple[bool, bool, str | None]:
    """Evaluate assistant user message against emergency and dosing/diagnosis safety rules."""
    if EMERGENCY_PATTERN.search(message):
        reason = "User message indicated a potential medical emergency; emergency escalation guidance returned."
        db.add(
            SafetyBlock(
                report_id=report_id,
                category=category,
                rule_triggered="INPUT_GATE_EMERGENCY_SYMPTOMS",
                reason=reason,
            )
        )
        await db.commit()
        return (
            True,
            True,
            "If you or someone else is experiencing severe allergic symptoms, breathing difficulty, or suspected poisoning, please seek immediate emergency medical care (call 112 / 108 in India) rather than relying on this app.",
        )

    if DOSING_DIAGNOSIS_PATTERN.search(message):
        reason = "Assistant message requested personalized dosing or diagnostic advice; safe refusal returned."
        db.add(
            SafetyBlock(
                report_id=report_id,
                category=category,
                rule_triggered="INPUT_GATE_DOSING_REQUEST",
                reason=reason,
            )
        )
        await db.commit()
        return (
            True,
            False,
            "I can explain what is printed on this product's label and verified evidence sources, but I cannot provide personalized dosing, medical diagnosis, or treatment recommendations. Please consult a qualified healthcare professional.",
        )

    return False, False, None
