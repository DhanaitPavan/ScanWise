import re


def is_valid_gtin(value: str) -> bool:
    """Validate GTIN-8, GTIN-12, GTIN-13, or GTIN-14 check digit deterministically."""
    cleaned = value.strip()
    if not re.fullmatch(r"(\d{8}|\d{12}|\d{13}|\d{14})", cleaned):
        return False
    digits = [int(ch) for ch in cleaned]
    check_digit = digits.pop()
    weighted_sum = sum(d * (3 if idx % 2 == 0 else 1) for idx, d in enumerate(reversed(digits)))
    expected = (10 - (weighted_sum % 10)) % 10
    return check_digit == expected
