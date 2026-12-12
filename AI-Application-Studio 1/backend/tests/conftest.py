import os
import secrets
from collections.abc import AsyncGenerator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

# Configure isolated test environment before importing app/settings.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_scanwise.db"
os.environ["JWT_SECRET_KEY"] = secrets.token_hex(32)
os.environ["CORS_ORIGINS"] = "http://localhost:8080,http://localhost:3000,http://localhost:5173"

from app.core.config import get_settings
from app.core.database import get_engine, get_session_factory, reset_engine
from app.main import create_app
from app.models import Base


@pytest.fixture(scope="session", autouse=True)
def _clean_test_settings():
    get_settings.cache_clear()
    reset_engine()
    yield
    reset_engine()
    if os.path.exists("test_scanwise.db"):
        try:
            os.remove("test_scanwise.db")
        except OSError:
            pass


@pytest.fixture(autouse=True)
async def _setup_db() -> AsyncGenerator[None, None]:
    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    factory = get_session_factory()
    async with factory() as session:
        yield session


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
