from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.catalog import Product, ProductVariant
from app.models.user import User
from app.schemas.product import CompareProductsRequest, CompareProductsResponse, VariantListResponse
from app.schemas.scan import CandidateVariantSchema
from app.services import report_service
from app.services.seed_service import ensure_reference_data

router = APIRouter(prefix="/products", tags=["Products & Comparison"])


@router.get("/variants", response_model=VariantListResponse, summary="Search product variants for comparison")
async def search_variants(
    q: str | None = Query(default=None, max_length=120),
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> VariantListResponse:
    await ensure_reference_data(db)
    stmt = select(ProductVariant, Product).join(Product, ProductVariant.product_id == Product.id)
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where((Product.name.ilike(term)) | (Product.brand.ilike(term)))
    res = await db.execute(stmt.limit(25))
    items = [
        CandidateVariantSchema(
            variant_id=variant.id,
            product_id=product.id,
            brand=product.brand,
            name=product.name,
            pack_size=variant.pack_size,
            barcode=variant.barcode,
            market=product.market,
            confidence=1.0,
            category=product.category,  # type: ignore[arg-type]
        )
        for variant, product in res.all()
    ]
    return VariantListResponse(items=items)


@router.post("/compare", response_model=CompareProductsResponse, summary="Compare 2 to 5 product variants per 100 g")
async def compare_products(
    payload: CompareProductsRequest,
    _current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CompareProductsResponse:
    await ensure_reference_data(db)
    return await report_service.compare_product_variants(db, payload.variant_ids, payload.criteria)
