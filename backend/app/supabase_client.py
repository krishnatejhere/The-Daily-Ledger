from typing import Any, Optional
import httpx
from fastapi import HTTPException

from app.config import get_settings


class SupabaseClient:
    """Thin async wrapper around Supabase PostgREST and Auth Admin REST APIs."""

    def __init__(self) -> None:
        self._client: Optional[httpx.AsyncClient] = None

    def get_http(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=15.0)
        return self._client

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
            self._client = None

    def _user_headers(self, access_token: str, prefer: Optional[str] = None) -> dict[str, str]:
        settings = get_settings()
        headers = {
            "apikey": settings.SUPABASE_PUBLISHABLE_KEY,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    def _service_headers(self, prefer: Optional[str] = None) -> dict[str, str]:
        settings = get_settings()
        headers = {
            "apikey": settings.SUPABASE_SECRET_KEY,
            "Authorization": f"Bearer {settings.SUPABASE_SECRET_KEY}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    @staticmethod
    def _raise_for_response(resp: httpx.Response) -> Any:
        if resp.is_success:
            if resp.status_code == 204 or not resp.content:
                return None
            return resp.json()

        detail: Any
        try:
            detail = resp.json()
        except ValueError:
            detail = resp.text or resp.reason_phrase

        message = detail.get("message") if isinstance(detail, dict) else str(detail)
        raise HTTPException(status_code=resp.status_code, detail=message or detail)

    async def rest(
        self,
        method: str,
        path: str,
        *,
        access_token: Optional[str] = None,
        use_service_role: bool = False,
        params: Optional[dict[str, Any]] = None,
        json_body: Optional[Any] = None,
        prefer: Optional[str] = None,
    ) -> Any:
        settings = get_settings()
        url = f"{settings.SUPABASE_URL.rstrip('/')}/rest/v1/{path.lstrip('/')}"
        if use_service_role or access_token is None:
            headers = self._service_headers(prefer=prefer)
        else:
            headers = self._user_headers(access_token, prefer=prefer)

        resp = await self.get_http().request(
            method=method,
            url=url,
            headers=headers,
            params=params,
            json=json_body,
        )
        return self._raise_for_response(resp)

    async def auth_admin(
        self,
        method: str,
        path: str,
        *,
        params: Optional[dict[str, Any]] = None,
        json_body: Optional[Any] = None,
    ) -> Any:
        settings = get_settings()
        url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/{path.lstrip('/')}"
        resp = await self.get_http().request(
            method=method,
            url=url,
            headers=self._service_headers(),
            params=params,
            json=json_body,
        )
        return self._raise_for_response(resp)


supabase = SupabaseClient()
