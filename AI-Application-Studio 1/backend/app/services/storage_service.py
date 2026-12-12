import hashlib
import hmac
import re
import time
from pathlib import Path
from urllib.parse import urlencode
from uuid import uuid4

from app.core.config import get_settings

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]")
PRESIGN_TTL_SECONDS = 300


def sanitize_filename(filename: str) -> str:
    base = Path(filename).name or "upload.jpg"
    return SAFE_FILENAME_RE.sub("_", base)[:100]


def generate_media_key(user_id: str, filename: str) -> str:
    safe_name = sanitize_filename(filename)
    return f"uploads/{user_id}/{uuid4().hex[:16]}_{safe_name}"


def _sign_media_key(media_key: str, expires: int) -> str:
    settings = get_settings()
    msg = f"{media_key}:{expires}".encode()
    return hmac.new(settings.jwt_secret_key.encode(), msg, hashlib.sha256).hexdigest()


def verify_presigned_signature(media_key: str, expires: int, signature: str) -> bool:
    """Verify HMAC-SHA256 signature and expiry for local presigned PUT uploads."""
    if expires < int(time.time()):
        return False
    expected = _sign_media_key(media_key, expires)
    return hmac.compare_digest(signature, expected)


def get_presigned_upload_url(media_key: str, base_url: str = "") -> str:
    """Return S3-compatible presigned URL if configured, otherwise HMAC-signed local upload URL."""
    settings = get_settings()
    if settings.storage_endpoint_url:
        endpoint = settings.storage_endpoint_url.rstrip("/")
        return f"{endpoint}/{settings.storage_bucket}/{media_key}"
    expires = int(time.time()) + PRESIGN_TTL_SECONDS
    sig = _sign_media_key(media_key, expires)
    query = urlencode({"expires": expires, "sig": sig})
    prefix = base_url.rstrip("/")
    return f"{prefix}{settings.api_v1_prefix}/uploads/local/{media_key}?{query}"


def _resolve_local_path(media_key: str) -> Path:
    settings = get_settings()
    root = Path(settings.local_media_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    target = (root / media_key).resolve()
    if not str(target).startswith(str(root)):
        raise ValueError("Invalid media_key path traversal attempt.")
    return target


def save_local_media(media_key: str, data: bytes) -> Path:
    path = _resolve_local_path(media_key)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def read_local_media(media_key: str) -> bytes | None:
    path = _resolve_local_path(media_key)
    if path.exists() and path.is_file():
        return path.read_bytes()
    return None


def delete_local_media(media_keys: list[str]) -> None:
    for key in media_keys:
        try:
            path = _resolve_local_path(key)
            if path.exists():
                path.unlink()
        except OSError:
            pass
