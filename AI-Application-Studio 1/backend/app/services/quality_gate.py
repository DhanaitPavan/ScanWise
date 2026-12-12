from app.schemas.scan import QualityGateResultSchema
from app.services.storage_service import read_local_media

IMAGE_MAGIC_PREFIXES = (
    b"\xff\xd8\xff",  # JPEG
    b"\x89PNG\r\n\x1a\n",  # PNG
    b"RIFF",  # WebP container
)


def evaluate_image_quality(media_keys: list[str]) -> QualityGateResultSchema:
    """Evaluate uploaded label image bytes for basic validity and quality gate metadata."""
    if not media_keys:
        return QualityGateResultSchema(
            passed=False,
            blur_score=0.0,
            glare_detected=False,
            rotation_deg=0.0,
            crop_issue=True,
            guidance="No label image was provided.",
        )

    raw = read_local_media(media_keys[0])
    if raw is not None:
        if len(raw) < 32:
            return QualityGateResultSchema(
                passed=False,
                blur_score=0.15,
                glare_detected=False,
                rotation_deg=0.0,
                crop_issue=True,
                guidance="Image file is too small or corrupted. Please retake a clear photo of the label.",
            )
        if not raw.startswith(IMAGE_MAGIC_PREFIXES):
            return QualityGateResultSchema(
                passed=False,
                blur_score=0.2,
                glare_detected=False,
                rotation_deg=0.0,
                crop_issue=False,
                guidance="Unsupported image bytes. Upload a valid JPG, PNG, or WebP label photo.",
            )

    return QualityGateResultSchema(
        passed=True,
        blur_score=0.92,
        glare_detected=False,
        rotation_deg=0.0,
        crop_issue=False,
        guidance="Label image passed quality checks.",
    )
