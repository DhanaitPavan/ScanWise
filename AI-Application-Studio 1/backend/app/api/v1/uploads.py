from fastapi import APIRouter, Depends, Query, Request, Response, status

from app.core.exceptions import UnauthorizedError, ValidationAppError
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.scan import PresignUploadRequest, PresignUploadResponse
from app.services.storage_service import (
    generate_media_key,
    get_presigned_upload_url,
    save_local_media,
    verify_presigned_signature,
)

router = APIRouter(prefix="/uploads", tags=["Media Uploads"])


@router.post("/presign", response_model=PresignUploadResponse, summary="Generate presigned upload URL for label photo")
async def presign_upload(
    payload: PresignUploadRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
) -> PresignUploadResponse:
    media_key = generate_media_key(current_user.id, payload.filename)
    base_url = str(request.base_url).rstrip("/")
    upload_url = get_presigned_upload_url(media_key, base_url=base_url)
    return PresignUploadResponse(upload_url=upload_url, media_key=media_key)


@router.put(
    "/local/{media_key:path}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Local development upload receiver for HMAC-presigned PUT requests",
)
async def upload_local_media(
    media_key: str,
    request: Request,
    expires: int = Query(...),
    sig: str = Query(...),
) -> Response:
    if not verify_presigned_signature(media_key, expires, sig):
        raise UnauthorizedError("Invalid or expired presigned upload signature.")
    body = await request.body()
    if not body:
        raise ValidationAppError("Empty file upload.", code="EMPTY_UPLOAD")
    save_local_media(media_key, body)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
