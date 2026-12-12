import pytest
from httpx import AsyncClient


async def _auth_headers(client: AsyncClient, email: str = "rep@example.in") -> dict[str, str]:
    await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Report User",
            "email": email,
            "password": "strongpassword123",
            "locale": "en",
            "consent": True,
        },
    )
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "strongpassword123"},
    )
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


@pytest.mark.asyncio
async def test_report_translation_feedback_compare_nutrients_assistant_and_reminders(client: AsyncClient) -> None:
    headers = await _auth_headers(client)

    # Scan barcode for Rolled Oats (var_101)
    scan_resp = await client.post(
        "/api/v1/scans",
        headers={**headers, "Idempotency-Key": "rep-scan-1"},
        json={"barcode": "8906112660144"},
    )
    assert scan_resp.status_code == 201
    scan_id = scan_resp.json()["scan_id"]
    report_id = scan_resp.json()["report_id"]

    # Fetch report
    report = await client.get(f"/api/v1/reports/{report_id}", headers=headers)
    assert report.status_code == 200
    assert report.json()["brand"] == "True Elements"
    assert len(report.json()["citations"]) >= 2

    # Translate to Hindi
    translated = await client.post(
        f"/api/v1/reports/{report_id}/translate",
        headers=headers,
        json={"language": "hi"},
    )
    assert translated.status_code == 200
    assert translated.json()["locale"] == "hi"

    # Submit feedback
    fb = await client.post(
        f"/api/v1/reports/{report_id}/feedback",
        headers=headers,
        json={"reason": "incorrect_field", "details": "Sodium unit check needed"},
    )
    assert fb.status_code == 200
    assert fb.json()["review_id"].startswith("rev_")

    # Compare 2 variants (and validate 1-variant rejection)
    bad_cmp = await client.post(
        "/api/v1/products/compare",
        headers=headers,
        json={"variant_ids": ["var_101"], "criteria": ["Protein"]},
    )
    assert bad_cmp.status_code == 422

    cmp_resp = await client.post(
        "/api/v1/products/compare",
        headers=headers,
        json={"variant_ids": ["var_101", "var_103"], "criteria": ["Protein", "Trans Fat", "Dietary Fibre"]},
    )
    assert cmp_resp.status_code == 200
    assert "Trans Fat" in cmp_resp.json()["missing_fields"]["var_101"]
    assert "Dietary Fibre" in cmp_resp.json()["missing_fields"]["var_103"]

    # NatureFirst lookup
    nutrients = await client.get("/api/v1/nutrients")
    assert nutrients.status_code == 200
    assert "Iron" in nutrients.json()

    iron = await client.post("/api/v1/nutrients/sources", json={"nutrient": "Iron", "dietary_filter": "vegan"})
    assert iron.status_code == 200
    assert len(iron.json()["sources"]) >= 2

    # Assistant grounded Q&A, safety refusal, and two-phase action confirmation
    qa = await client.post(
        "/api/v1/assistant/messages",
        headers=headers,
        json={"report_id": report_id, "message": "What are the ingredients?"},
    )
    assert qa.status_code == 200
    assert qa.json()["blocked"] is False

    dosing = await client.post(
        "/api/v1/assistant/messages",
        headers=headers,
        json={"report_id": report_id, "message": "What dosage should I take to treat my deficiency?"},
    )
    assert dosing.status_code == 200
    assert dosing.json()["blocked"] is True

    proposal = await client.post(
        "/api/v1/assistant/messages",
        headers=headers,
        json={"report_id": report_id, "message": "Remind me before expiry"},
    )
    assert proposal.status_code == 200
    action_id = proposal.json()["proposed_action"]["id"]

    confirm_act = await client.post(f"/api/v1/assistant/actions/{action_id}/confirm", headers=headers)
    assert confirm_act.status_code == 200
    assert confirm_act.json()["status"] == "confirmed"

    # Reminders CRUD
    rem = await client.post(
        f"/api/v1/scans/{scan_id}/reminders",
        headers=headers,
        json={"expiry_date": "2027-04-15", "remind_days_before": 14},
    )
    assert rem.status_code == 201
    rem_id = rem.json()["id"]

    rem_list = await client.get("/api/v1/reminders", headers=headers)
    assert rem_list.status_code == 200
    assert len(rem_list.json()["items"]) == 1

    del_rem = await client.delete(f"/api/v1/reminders/{rem_id}", headers=headers)
    assert del_rem.status_code == 204
