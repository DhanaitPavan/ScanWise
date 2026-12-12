import asyncio
import sys

from app.core.database import get_engine, get_session_factory
from app.services.seed_service import ensure_reference_data


async def main() -> None:
    factory = get_session_factory()
    async with factory() as session:
        await ensure_reference_data(session)
    await get_engine().dispose()
    print("Reference catalog, evidence sources, and NatureFirst nutrients seeded.")

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

if __name__ == "__main__":
    asyncio.run(main())
