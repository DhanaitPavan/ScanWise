from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.catalog import EvidenceSource, Product, ProductVariant, WholeFoodNutrient
from app.models.governance import ReviewQueueItem, SafetyBlock


async def ensure_reference_data(db: AsyncSession) -> None:
    """Idempotently seed baseline evidence sources, sample catalog, and IFCT/USDA nutrients if empty."""
    existing_sources = await db.execute(select(EvidenceSource.id).limit(1))
    if existing_sources.scalar_one_or_none() is None:
        now = datetime.now(UTC)
        db.add_all(
            [
                EvidenceSource(
                    id="src_openfoodfacts",
                    name="OpenFoodFacts India",
                    adapter="openfoodfacts",
                    schedule="Daily 02:00 IST",
                    last_run_at=now,
                    last_status="success",
                    records_count=48210,
                ),
                EvidenceSource(
                    id="src_ifct",
                    name="ICMR-NIN IFCT 2017",
                    adapter="ifct",
                    schedule="Monthly",
                    last_run_at=now,
                    last_status="success",
                    records_count=528,
                ),
                EvidenceSource(
                    id="src_fssai",
                    name="FSSAI Labelling Standards",
                    adapter="fssai_pages",
                    schedule="Weekly",
                    last_run_at=now,
                    last_status="success",
                    records_count=114,
                ),
                EvidenceSource(
                    id="src_usda",
                    name="USDA FoodData Central",
                    adapter="usda",
                    schedule="Monthly",
                    last_run_at=now,
                    last_status="success",
                    records_count=12400,
                ),
            ]
        )

    existing_products = await db.execute(select(Product.id).limit(1))
    if existing_products.scalar_one_or_none() is None:
        p1 = Product(id="prd_oats_01", brand="True Elements", name="Rolled Oats — High Fibre", category="food", market="IN")
        p2 = Product(id="prd_pb_01", brand="Pintola", name="Crunchy Peanut Butter Unsweetened", category="food", market="IN")
        p3 = Product(id="prd_choc_01", brand="Amul", name="Dark Chocolate 70% Cocoa", category="food", market="IN")
        db.add_all([p1, p2, p3])
        await db.flush()

        db.add_all(
            [
                ProductVariant(
                    id="var_101",
                    product_id=p1.id,
                    pack_size="1 kg",
                    serving_size="40 g",
                    barcode="8906112660144",
                    ingredients_text="100% Wholegrain Rolled Oats. Processed in a facility that also handles tree nuts and soy.",
                    nutrition_rows=[
                        {"nutrient": "Energy", "per100g": 389, "perServing": 155.6, "unit": "kcal", "dailyValuePct": 8, "status": "verified"},
                        {"nutrient": "Protein", "per100g": 13.5, "perServing": 5.4, "unit": "g", "dailyValuePct": 11, "status": "verified"},
                        {"nutrient": "Carbohydrates", "per100g": 66.3, "perServing": 26.5, "unit": "g", "dailyValuePct": 10, "status": "verified"},
                        {"nutrient": "Dietary Fibre", "per100g": 10.6, "perServing": 4.2, "unit": "g", "dailyValuePct": 15, "status": "verified"},
                        {"nutrient": "Added Sugars", "per100g": 0, "perServing": 0, "unit": "g", "dailyValuePct": 0, "status": "verified"},
                        {"nutrient": "Total Fat", "per100g": 6.9, "perServing": 2.8, "unit": "g", "dailyValuePct": 4, "status": "verified"},
                        {"nutrient": "Sodium", "per100g": 6, "perServing": 2.4, "unit": "mg", "dailyValuePct": 0, "status": "partially_verified"},
                        {"nutrient": "Trans Fat", "per100g": None, "perServing": None, "unit": "g", "dailyValuePct": None, "status": "unknown"},
                    ],
                    source_name="OpenFoodFacts India — GTIN 8906112660144",
                    source_type="openfoodfacts",
                    evidence_version="ev-2026-12-01",
                ),
                ProductVariant(
                    id="var_102",
                    product_id=p2.id,
                    pack_size="510 g",
                    serving_size="32 g",
                    barcode="8906097590218",
                    ingredients_text="100% Roasted Peanuts.",
                    nutrition_rows=[
                        {"nutrient": "Energy", "per100g": 625, "perServing": 200, "unit": "kcal", "dailyValuePct": 10, "status": "verified"},
                        {"nutrient": "Protein", "per100g": 30, "perServing": 9.6, "unit": "g", "dailyValuePct": 19, "status": "verified"},
                        {"nutrient": "Carbohydrates", "per100g": 19, "perServing": 6.1, "unit": "g", "dailyValuePct": 2, "status": "verified"},
                        {"nutrient": "Dietary Fibre", "per100g": 9, "perServing": 2.9, "unit": "g", "dailyValuePct": 10, "status": "verified"},
                        {"nutrient": "Added Sugars", "per100g": 0, "perServing": 0, "unit": "g", "dailyValuePct": 0, "status": "verified"},
                        {"nutrient": "Total Fat", "per100g": 49, "perServing": 15.7, "unit": "g", "dailyValuePct": 24, "status": "verified"},
                        {"nutrient": "Sodium", "per100g": 18, "perServing": 5.8, "unit": "mg", "dailyValuePct": 0, "status": "verified"},
                    ],
                    source_name="OpenFoodFacts India — GTIN 8906097590218",
                    source_type="openfoodfacts",
                    evidence_version="ev-2026-12-01",
                ),
                ProductVariant(
                    id="var_103",
                    product_id=p3.id,
                    pack_size="150 g",
                    serving_size="25 g",
                    barcode="8901262150118",
                    ingredients_text="Cocoa Solids (70%), Sugar, Cocoa Butter, Permitted Emulsifiers (E322 Soy Lecithin, E476). May contain traces of milk solids and nuts.",
                    nutrition_rows=[
                        {"nutrient": "Energy", "per100g": 562, "perServing": 140.5, "unit": "kcal", "dailyValuePct": 7, "status": "verified"},
                        {"nutrient": "Protein", "per100g": 8.5, "perServing": 2.1, "unit": "g", "dailyValuePct": 4, "status": "verified"},
                        {"nutrient": "Carbohydrates", "per100g": 43, "perServing": 10.8, "unit": "g", "dailyValuePct": 4, "status": "verified"},
                        {"nutrient": "Dietary Fibre", "per100g": None, "perServing": None, "unit": "g", "dailyValuePct": None, "status": "unknown"},
                        {"nutrient": "Added Sugars", "per100g": 28, "perServing": 7, "unit": "g", "dailyValuePct": 14, "status": "partially_verified"},
                        {"nutrient": "Total Fat", "per100g": 39.5, "perServing": 9.9, "unit": "g", "dailyValuePct": 15, "status": "verified"},
                        {"nutrient": "Sodium", "per100g": 24, "perServing": 6, "unit": "mg", "dailyValuePct": 0, "status": "verified"},
                    ],
                    source_name="OpenFoodFacts India — GTIN 8901262150118",
                    source_type="openfoodfacts",
                    evidence_version="ev-2026-12-01",
                ),
            ]
        )

    existing_nutrients = await db.execute(select(WholeFoodNutrient.id).limit(1))
    if existing_nutrients.scalar_one_or_none() is None:
        db.add_all(
            [
                WholeFoodNutrient(
                    nutrient="Iron",
                    food_name="Amaranth leaves (Chaulai)",
                    local_name="चौलाई / माठ",
                    amount_per_100g=11.4,
                    unit="mg",
                    source="ICMR-NIN IFCT 2017",
                    dietary_tags=["vegan", "vegetarian", "gluten-free"],
                    caveat="Non-heme iron; pair with vitamin C (amla, lemon) to improve absorption.",
                ),
                WholeFoodNutrient(
                    nutrient="Iron",
                    food_name="Garden cress seeds (Halim)",
                    local_name="हलीम",
                    amount_per_100g=17.2,
                    unit="mg",
                    source="ICMR-NIN IFCT 2017",
                    dietary_tags=["vegan", "vegetarian", "gluten-free"],
                    caveat="Typically consumed in small 5-10 g portions; soak before use.",
                ),
                WholeFoodNutrient(
                    nutrient="Protein",
                    food_name="Moong dal (green gram, split)",
                    local_name="मूंग दाल",
                    amount_per_100g=23.9,
                    unit="g",
                    source="ICMR-NIN IFCT 2017",
                    dietary_tags=["vegan", "vegetarian", "gluten-free"],
                    caveat="Dry weight value; cooked dal absorbs ~2.5x water.",
                ),
                WholeFoodNutrient(
                    nutrient="Calcium",
                    food_name="Finger millet (Ragi)",
                    local_name="रागी / नाचणी",
                    amount_per_100g=364.0,
                    unit="mg",
                    source="ICMR-NIN IFCT 2017",
                    dietary_tags=["vegan", "vegetarian", "gluten-free"],
                    caveat="Highest calcium among common Indian cereals.",
                ),
                WholeFoodNutrient(
                    nutrient="Dietary Fibre",
                    food_name="Wholegrain rolled oats",
                    local_name="ओट्स",
                    amount_per_100g=10.6,
                    unit="g",
                    source="USDA FoodData Central",
                    dietary_tags=["vegan", "vegetarian"],
                    caveat="Rich in soluble beta-glucan fibre; hydrate well.",
                ),
            ]
        )

    existing_reviews = await db.execute(select(ReviewQueueItem.id).limit(1))
    if existing_reviews.scalar_one_or_none() is None:
        db.add(
            ReviewQueueItem(
                reason="low_confidence_match",
                product_label="Carbamide Forte Vitamin D3 2000 IU",
                category="supplement",
                status="pending",
                summary="Pack count OCR read '120' vs catalogue '60' (confidence 0.74).",
            )
        )

    existing_blocks = await db.execute(select(SafetyBlock.id).limit(1))
    if existing_blocks.scalar_one_or_none() is None:
        db.add(
            SafetyBlock(
                report_id="rpt_blocked_seed",
                category="medicine",
                rule_triggered="MEDICINE_FEATURE_FLAG_DISABLED",
                reason="Medicine category is gated behind Phase 5 expert review sign-off.",
            )
        )

    await db.commit()
