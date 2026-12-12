import pytest
from httpx import AsyncClient


async def _register_and_login(client: AsyncClient, email: str) -> dict[str, str]:
    await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Test User",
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
async def test_barcode_scan_idempotency_and_ownership(client: AsyncClient) -> None:
    headers_a = await _register_and_login(client, "usera@example.in")
    headers_b = await _register_and_login(client, "userb@example.in")

    # Invalid GTIN rejected
    bad_gtin = await client.post(
        "/api/v1/scans",
        headers={**headers_a, "Idempotency-Key": "idem-bad"},
        json={"barcode": "8906112660149"},
    )
    assert bad_gtin.status_code == 422
    assert bad_gtin.json()["code"] == "INVALID_GTIN"

    # Valid known barcode resolves directly to complete + report_id
    created = await client.post(
        "/api/v1/scans",
        headers={**headers_a, "Idempotency-Key": "idem-1"},
        json={"barcode": "8906112660144"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["state"] == "complete"
    assert body["report_id"] is not None

    # Idempotent replay returns identical scan_id & report_id
    replayed = await client.post(
        "/api/v1/scans",
        headers={**headers_a, "Idempotency-Key": "idem-1"},
        json={"barcode": "8906112660144"},
    )
    assert replayed.status_code == 201
    assert replayed.json() == body

    # Cross-user access denied (404)
    other = await client.get(f"/api/v1/scans/{body['scan_id']}", headers=headers_b)
    assert other.status_code == 404

    # History, notes, dashboard, and delete
    notes = await client.patch(
        f"/api/v1/scans/{body['scan_id']}",
        headers=headers_a,
        json={"notes": "Breakfast oats"},
    )
    assert notes.status_code == 200
    assert notes.json()["notes"] == "Breakfast oats"

    history = await client.get("/api/v1/users/me/history", headers=headers_a)
    assert history.status_code == 200
    assert len(history.json()["items"]) == 1

    dashboard = await client.get("/api/v1/users/me/dashboard", headers=headers_a)
    assert dashboard.status_code == 200
    assert dashboard.json()["total_scans"] == 1
    assert dashboard.json()["verified_reports"] == 1

    deleted = await client.delete(f"/api/v1/scans/{body['scan_id']}", headers=headers_a)
    assert deleted.status_code == 204


@pytest.mark.asyncio
async def test_photo_upload_extraction_patch_and_confirm_flow(client: AsyncClient) -> None:
    headers = await _register_and_login(client, "photo@example.in")

    presign = await client.post(
        "/api/v1/uploads/presign",
        headers=headers,
        json={"filename": "label.jpg", "content_type": "image/jpeg"},
    )
    assert presign.status_code == 200
    media_key = presign.json()["media_key"]
    upload_url = presign.json()["upload_url"]
    upload_path = upload_url.replace("http://testserver", "")

    # Upload minimal valid JPEG header bytes WITHOUT Authorization header (like real S3 presigned PUT)
    jpeg_bytes = b"\xff\xd8\xff\xe0" + b"0" * 64
    bad_put = await client.put(upload_path.split("?")[0] + "?expires=1&sig=bad", content=jpeg_bytes)
    assert bad_put.status_code == 401

    put_resp = await client.put(upload_path, content=jpeg_bytes)
    assert put_resp.status_code == 204

    scan = await client.post(
        "/api/v1/scans",
        headers={**headers, "Idempotency-Key": "photo-1"},
        json={"media_keys": [media_key]},
    )
    assert scan.status_code == 201
    scan_id = scan.json()["scan_id"]
    assert scan.json()["state"] == "needs_confirmation"

    detail = await client.get(f"/api/v1/scans/{scan_id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["quality_gate"]["passed"] is True
    assert len(detail.json()["extracted_fields"]) >= 3
    assert len(detail.json()["candidates"]) >= 1

    patched = await client.patch(
        f"/api/v1/scans/{scan_id}/extractions",
        headers=headers,
        json={"fields": {"brand": "True Elements", "expiry": "2027-04-15"}},
    )
    assert patched.status_code == 200

    confirmed = await client.post(
        f"/api/v1/scans/{scan_id}/confirm",
        headers=headers,
        json={"variant_id": "var_101"},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["report_id"].startswith("rpt_")
