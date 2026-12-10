"""Accounts, passwords and signed access tokens."""

import hashlib
import hmac
import os
import secrets
import time
from typing import Any

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .db import Repo, get_repo

ITERATIONS = 210_000
SECRET = os.getenv("AUTH_SECRET", "").strip() or secrets.token_hex(32)
SECRET_FROM_ENV = bool(os.getenv("AUTH_SECRET", "").strip())
TOKEN_TTL_SECONDS = int(os.getenv("TOKEN_TTL_SECONDS", str(60 * 60 * 24 * 7)))
INVITE_CODE = os.getenv("INSTRUCTOR_INVITE_CODE", "").strip()

bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt, digest = stored.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt), int(iterations)
        )
        return hmac.compare_digest(candidate.hex(), digest)
    except (ValueError, TypeError):
        return False


def create_token(user: dict[str, Any]) -> str:
    now = int(time.time())
    payload = {"sub": user["id"], "role": user["role"], "iat": now, "exp": now + TOKEN_TTL_SECONDS}
    return jwt.encode(payload, SECRET, algorithm="HS256")


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict[str, Any]:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Log in first.")
    try:
        payload = jwt.decode(credentials.credentials, SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Your session expired. Log in again.") from None
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="This session is not valid. Log in again.") from None

    user = get_repo().get_user(str(payload.get("sub", "")))
    if not user:
        raise HTTPException(status_code=401, detail="This account no longer exists.")
    return user


def instructor_only(user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    if user.get("role") != "instructor":
        raise HTTPException(status_code=403, detail="Approved instructors only.")
    return user


def invite_code_matches(code: str) -> bool:
    if not INVITE_CODE:
        return False
    return hmac.compare_digest(code.strip(), INVITE_CODE)


def bootstrap_instructor(repo: Repo) -> None:
    """Create the first instructor account from env, when it does not exist."""
    email = os.getenv("INSTRUCTOR_EMAIL", "").strip().lower()
    password = os.getenv("INSTRUCTOR_PASSWORD", "")
    if not email or len(password) < 8:
        return
    if repo.email_exists(email):
        return
    name = os.getenv("INSTRUCTOR_NAME", "JOI Instructor").strip() or "JOI Instructor"
    repo.create_user(name, email, hash_password(password), "instructor")
