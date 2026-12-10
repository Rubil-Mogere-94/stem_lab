"""Course material storage.

Supabase Storage is used when SUPABASE_URL and SUPABASE_SERVICE_KEY are set.
Supabase holds files only. Accounts and course data stay in the API database.
"""

import os
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))


class Storage:
    kind = "local"

    def save(self, filename: str, data: bytes, content_type: str) -> dict[str, str]: ...


def _safe_name(filename: str) -> str:
    return f"{uuid.uuid4().hex[:8]}-{Path(filename).name.replace(' ', '-')}"


class LocalStorage(Storage):
    kind = "local"

    def save(self, filename: str, data: bytes, content_type: str) -> dict[str, str]:
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        name = _safe_name(filename)
        (UPLOAD_DIR / name).write_bytes(data)
        return {"name": filename, "url": f"/materials/{name}"}


class SupabaseStorage(Storage):
    kind = "supabase"

    def __init__(self, url: str, key: str) -> None:
        from supabase import create_client

        self.client = create_client(url, key)
        self.bucket = os.getenv("SUPABASE_BUCKET", "course-materials")

    def save(self, filename: str, data: bytes, content_type: str) -> dict[str, str]:
        name = _safe_name(filename)
        bucket = self.client.storage.from_(self.bucket)
        bucket.upload(
            path=name,
            file=data,
            file_options={"content-type": content_type or "application/octet-stream", "upsert": "true"},
        )
        return {"name": filename, "url": bucket.get_public_url(name)}


def get_storage() -> Storage:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if url and key:
        return SupabaseStorage(url, key)
    return LocalStorage()
