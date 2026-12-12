import re

from app.schemas.report import AllergenCheckSchema, AllergenMatchSchema, NutritionRowSchema

ALLERGEN_DISCLAIMER = (
    "Allergen checks flag potential matches based on declared label text only and are never a guarantee of allergen absence."
)

ALLERGEN_SYNONYMS: dict[str, list[str]] = {
    "peanuts": ["peanut", "peanuts", "groundnut", "groundnuts", "arachis"],
    "milk": ["milk", "dairy", "whey", "casein", "lactose", "milk solids", "paneer", "butter", "ghee"],
    "soy": ["soy", "soya", "soybean", "soy lecithin", "e322"],
    "tree nuts": ["tree nuts", "almond", "cashew", "walnut", "hazelnut", "pistachio"],
    "gluten": ["wheat", "barley", "rye", "gluten", "maida", "atta"],
}


def run_allergen_check(
    ingredients_text: str,
    warnings_text: str,
    declared_allergens: list[str],
    avoid_list: list[str],
) -> AllergenCheckSchema:
    """Deterministically match declared allergens and avoid-list terms against label text."""
    checked_against = list(dict.fromkeys([*declared_allergens, *avoid_list]))
    searchable = f"{ingredients_text} {warnings_text}".lower()
    matches: list[AllergenMatchSchema] = []

    for term in checked_against:
        normalized = term.strip().lower()
        if not normalized:
            continue
        candidates = ALLERGEN_SYNONYMS.get(normalized, [normalized])
        matched_token: str | None = None
        for candidate in candidates:
            if re.search(rf"\b{re.escape(candidate)}\b", searchable):
                matched_token = candidate
                break
        if matched_token:
            is_precautionary = "may contain" in searchable or "facility" in searchable
            note = (
                "Precautionary advisory statement or ingredient mention detected on label."
                if is_precautionary
                else "Direct ingredient or label text match with your profile."
            )
            matches.append(
                AllergenMatchSchema(
                    allergen=term,
                    matched_term=matched_token,
                    note=note,
                )
            )

    return AllergenCheckSchema(
        checked_against=checked_against,
        potential_matches=matches,
        disclaimer=ALLERGEN_DISCLAIMER,
    )


def build_nutrition_rows(raw_rows: list[dict]) -> list[NutritionRowSchema]:
    """Normalize nutrition rows without ever estimating or fabricating missing values."""
    rows: list[NutritionRowSchema] = []
    for item in raw_rows:
        per_100g = item.get("per100g")
        per_serving = item.get("perServing")
        status = item.get("status")
        if per_100g is None and per_serving is None:
            status = "unknown"
        elif status not in ("verified", "partially_verified", "user_entered", "unknown"):
            status = "partially_verified"

        rows.append(
            NutritionRowSchema(
                nutrient=str(item.get("nutrient", "Unknown")),
                per_100g=float(per_100g) if per_100g is not None else None,
                per_serving=float(per_serving) if per_serving is not None else None,
                unit=str(item.get("unit", "g")),
                daily_value_pct=float(item["dailyValuePct"]) if item.get("dailyValuePct") is not None else None,
                status=status,
            )
        )
    return rows
