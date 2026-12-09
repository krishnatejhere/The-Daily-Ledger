import asyncio
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError, PyJWKClient

from app.config import get_settings
from app.supabase_client import supabase

bearer_scheme = HTTPBearer(auto_error=True)

_jwks_client: PyJWKClient | None = None


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        settings = get_settings()
        _jwks_client = PyJWKClient(
            settings.SUPABASE_JWKS_URL,
            cache_keys=True,
            lifespan=3600,
        )
    return _jwks_client


@dataclass
class CurrentUser:
    id: UUID
    email: str
    role: str
    is_banned: bool
    profile: dict[str, Any]
    access_token: str


def _decode_supabase_jwt(token: str) -> dict[str, Any]:
    settings = get_settings()
    jwks_client = _get_jwks_client()
    signing_key = jwks_client.get_signing_key_from_jwt(token)
    expected_issuer = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1"
    return jwt.decode(
        token,
        signing_key.key,
        algorithms=["ES256", "RS256", "EdDSA"],
        audience="authenticated",
        issuer=expected_issuer,
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> CurrentUser:
    """Verify Supabase JWT via JWKS and load the user's profile row."""
    token = credentials.credentials
    try:
        payload = await asyncio.to_thread(_decode_supabase_jwt, token)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication error: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject claim",
        )

    rows = await supabase.rest(
        "GET",
        "profiles",
        access_token=token,
        params={"id": f"eq.{sub}", "select": "*"},
    )
    if not rows:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User profile not found",
        )

    profile = rows[0]
    if profile.get("is_banned"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is banned",
        )

    return CurrentUser(
        id=UUID(profile["id"]),
        email=profile.get("email") or payload.get("email", ""),
        role=profile.get("role", "user"),
        is_banned=bool(profile.get("is_banned", False)),
        profile=profile,
        access_token=token,
    )


async def require_admin(
    current_user: CurrentUser = Depends(get_current_user),
) -> CurrentUser:
    """Ensure the authenticated user has admin role."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return current_user
