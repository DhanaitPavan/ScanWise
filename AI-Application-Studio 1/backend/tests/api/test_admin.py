import pytest
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


async def _register_login_with_role(
    client: AsyncClient, db_session: AsyncSession, email: str, role: str
) -> dict[str, str]:
    await client.post(
        "/api/v1/auth/register",
        json={
            "name": f"{role.title()} User",
            "email": email,
            "password": "strongpassword123",
            "locale": "en",
            "consent": True,
        },
    )
    if role != "user":
        await db_session.execute(update(User).where(User.email == email).values(role=role))
        await db_session.commit()

    login = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "strongpassword123"},
    )
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


@pytest.mark.asyncio
async def test_admin_rbac_sources_ingestion_review_queue_and_safety_blocks(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    user_headers = await _register_login_with_role(client, db_session, "plain@example.in", "user")
    reviewer_headers = await _register_login_with_role(client, db_session, "rev@example.in", "reviewer")
    admin_headers = await _register_login_with_role(client, db_session, "admin@example.in", "admin")

    # Standard user forbidden from admin endpoints
    forbidden = await client.get("/api/v1/admin/sources", headers=user_headers)
    assert forbidden.status_code == 403

    # Reviewer can inspect sources, review queue, and safety blocks, but cannot trigger ingestion
    sources = await client.get("/api/v1/admin/sources", headers=reviewer_headers)
    assert sources.status_code == 200
    src_id = sources.json()["items"][0]["id"]

    rev_ingest = await client.post(f"/api/v1/admin/sources/{src_id}/ingest", headers=reviewer_headers)
    assert rev_ingest.status_code == 403

    # Admin triggers ingestion & checks runs
    ingest = await client.post(f"/api/v1/admin/sources/{src_id}/ingest", headers=admin_headers)
    assert ingest.status_code == 200
    assert ingest.json()["run_id"].startswith("run_")

    runs = await client.get("/api/v1/admin/ingestion-runs", headers=admin_headers)
    assert runs.status_code == 200
    assert len(runs.json()["items"]) == 1

    # Reviewer resolves a pending queue item
    queue = await client.get("/api/v1/admin/review-queue", headers=reviewer_headers)
    assert queue.status_code == 200
    item_id = queue.json()["items"][0]["id"]

    resolved = await client.post(
        f"/api/v1/admin/review-queue/{item_id}/resolve",
        headers=reviewer_headers,
        json={"resolution": "approve", "note": "Verified against pack label"},
    )
    assert resolved.status_code == 204

    blocks = await client.get("/api/v1/admin/safety-blocks", headers=reviewer_headers)
    assert blocks.status_code == 200
    assert len(blocks.json()["items"]) >= 1
