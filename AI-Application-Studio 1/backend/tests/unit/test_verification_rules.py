from app.services.gtin import is_valid_gtin
from app.services.verification_engine import build_nutrition_rows, run_allergen_check


def test_gtin_check_digit_validation() -> None:
    assert is_valid_gtin("4006381333931") is True
    assert is_valid_gtin("8906112660144") is True
    assert is_valid_gtin("4006381333932") is False
    assert is_valid_gtin("123456789") is False


def test_allergen_check_flags_precautionary_statements_with_disclaimer() -> None:
    result = run_allergen_check(
        ingredients_text="100% Wholegrain Rolled Oats. Processed in a facility that also handles tree nuts and soy.",
        warnings_text="",
        declared_allergens=["Peanuts", "Soy"],
        avoid_list=["Palm oil"],
    )
    assert [m.allergen for m in result.potential_matches] == ["Soy"]
    assert "never a guarantee" in result.disclaimer.lower()


def test_nutrition_normalization_preserves_unknowns() -> None:
    rows = build_nutrition_rows(
        [
            {"nutrient": "Protein", "per100g": 13.5, "perServing": 5.4, "unit": "g", "status": "verified"},
            {"nutrient": "Trans Fat", "per100g": None, "perServing": None, "unit": "g", "status": "verified"},
        ]
    )
    assert rows[0].status == "verified"
    assert rows[1].per_100g is None
    assert rows[1].status == "unknown"
