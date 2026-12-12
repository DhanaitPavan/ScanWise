from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.catalog import EvidenceSource, IngestionRun
from app.models.governance import ReviewQueueItem, SafetyBlock
from app.schemas.admin import (
    AdminSourceSchema,
    AdminSourcesResponse,
    IngestionRunSchema,
    IngestionRunsResponse,
    ReviewQueueItemSchema,
    ReviewQueueResponse,
    SafetyBlockItemSchema,
    SafetyBlocksResponse,
)


async def list_sources(db: AsyncSession) -> AdminSourcesResponse:
    res = await db.execute(select(EvidenceSource).order_by(EvidenceSource.name))
    items = [
        AdminSourceSchema(
            id=s.id,
            name=s.name,
            adapter=s.adapter,
            schedule=s.schedule,
            last_run_at=s.last_run_at.isoformat() if s.last_run_at else "",
            last_status=s.last_status,  # type: ignore[arg-type]
            records_count=s.records_count,
        )
        for s in res.scalars().all()
    ]
    return AdminSourcesResponse(items=items)


async def trigger_ingestion(db: AsyncSession, source_id: str) -> str:
    res = await db.execute(select(EvidenceSource).where(EvidenceSource.id == source_id))
    source = res.scalar_one_or_none()
    if not source:
        raise NotFoundError("Evidence source not found.")

    now = datetime.now(UTC)
    run = IngestionRun(
        source_id=source.id,
        status="success",
        records_processed=source.records_count,
        started_at=now,
        finished_at=now,
    )
    source.last_run_at = now
    source.last_status = "success"
    db.add(run)
    await db.commit()
    await db.refresh(run)
    return run.id


async def list_ingestion_runs(db: AsyncSession) -> IngestionRunsResponse:
    res = await db.execute(
        select(IngestionRun, EvidenceSource)
        .join(EvidenceSource, IngestionRun.source_id == EvidenceSource.id)
        .order_by(IngestionRun.started_at.desc())
        .limit(50)
    )
    items = [
        IngestionRunSchema(
            id=run.id,
            source_id=run.source_id,
            source_name=src.name,
            status=run.status,  # type: ignore[arg-type]
            records_processed=run.records_processed,
            started_at=run.started_at.isoformat(),
            finished_at=run.finished_at.isoformat() if run.finished_at else None,
        )
        for run, src in res.all()
    ]
    return IngestionRunsResponse(items=items)


async def list_review_queue(db: AsyncSession) -> ReviewQueueResponse:
    res = await db.execute(select(ReviewQueueItem).order_by(ReviewQueueItem.created_at.desc()))
    items = [
        ReviewQueueItemSchema(
            id=item.id,
            reason=item.reason,  # type: ignore[arg-type]
            product_label=item.product_label,
            category=item.category,  # type: ignore[arg-type]
            created_at=item.created_at.isoformat(),
            status=item.status,  # type: ignore[arg-type]
            summary=item.summary,
        )
        for item in res.scalars().all()
    ]
    return ReviewQueueResponse(items=items)


async def resolve_review_item(
    db: AsyncSession, item_id: str, reviewer_id: str, resolution: str, note: str
) -> None:
    res = await db.execute(select(ReviewQueueItem).where(ReviewQueueItem.id == item_id))
    item = res.scalar_one_or_none()
    if not item:
        raise NotFoundError("Review queue item not found.")

    item.status = "resolved"
    item.resolved_by = reviewer_id
    item.resolution_note = f"[{resolution}] {note.strip()}".strip()
    item.resolved_at = datetime.now(UTC)
    await db.commit()


async def list_safety_blocks(db: AsyncSession) -> SafetyBlocksResponse:
    res = await db.execute(select(SafetyBlock).order_by(SafetyBlock.created_at.desc()).limit(100))
    items = [
        SafetyBlockItemSchema(
            id=block.id,
            report_id=block.report_id,
            category=block.category,  # type: ignore[arg-type]
            rule_triggered=block.rule_triggered,
            created_at=block.created_at.isoformat(),
            reason=block.reason,
        )
        for block in res.scalars().all()
    ]
    return SafetyBlocksResponse(items=items)
