import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_requires_dpdp_consent(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Aarav Sharma",
            "email": "aarav@example.in",
            "password": "strongpassword123",
            "locale": "en",
            "consent": False,
        },
    )
    assert resp.status_code == 422
    assert resp.json()["code"] == "CONSENT_REQUIRED"


@pytest.mark.asyncio
async def test_register_login_profile_preferences_consents_and_delete(client: AsyncClient) -> None:
    # Register
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Aarav Sharma",
            "email": "aarav@example.in",
            "password": "strongpassword123",
            "locale": "hi",
            "consent": True,
        },
    )
    assert reg.status_code == 201
    assert reg.json()["requiresConfirmation"] is False

    # Duplicate email conflict
    dup = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Aarav Duplicate",
            "email": "aarav@example.in",
            "password": "strongpassword123",
            "locale": "en",
            "consent": True,
        },
    )
    assert dup.status_code == 409

    # Wrong password
    bad_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "aarav@example.in", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "aarav@example.in", "password": "strongpassword123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    refresh = login.json()["refresh_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Get profile
    me = await client.get("/api/v1/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "aarav@example.in"
    assert me.json()["locale"] == "hi"
    assert me.json()["declaredAllergens"] == []

    # Update preferences
    pref = await client.patch(
        "/api/v1/users/me/preferences",
        headers=headers,
        json={
            "language": "mr",
            "declared_allergens": ["Peanuts", "Soy"],
            "avoid_list": ["Palm oil"],
        },
    )
    assert pref.status_code == 200
    assert pref.json()["locale"] == "mr"
    assert pref.json()["declaredAllergens"] == ["Peanuts", "Soy"]
    assert pref.json()["avoidList"] == ["Palm oil"]

    # Consents list & revoke
    consents = await client.get("/api/v1/users/me/consents", headers=headers)
    assert consents.status_code == 200
    assert len(consents.json()) == 1
    consent_id = consents.json()[0]["id"]
    revoked = await client.post(f"/api/v1/users/me/consents/{consent_id}/revoke", headers=headers)
    assert revoked.status_code == 200
    assert revoked.json()["revokedAt"] is not None

    # Refresh token
    refreshed = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert refreshed.status_code == 200
    new_headers = {"Authorization": f"Bearer {refreshed.json()['access_token']}"}

    # Delete account
    deleted = await client.delete("/api/v1/users/me", headers=new_headers)
    assert deleted.status_code == 204

    # Profile should now fail
    me_after = await client.get("/api/v1/users/me", headers=new_headers)
    assert me_after.status_code == 401
