from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from app.main import app


def _make_es256_keypair_and_token(
    sub: str,
    email: str = "user@example.com",
    expired: bool = False,
):
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()
    now = datetime.now(timezone.utc)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(hours=1)
    payload = {
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "iss": "https://sxqbchczzxndttntnpdi.supabase.co/auth/v1",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, private_key, algorithm="ES256", headers={"kid": "test-kid"})
    return public_key, token


def test_health_no_auth():
    with TestClient(app) as client:
        resp = client.get("/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}


def test_missing_or_invalid_jwt_rejected():
    with TestClient(app) as client:
        assert client.get("/api/todos").status_code == 401
        assert client.get("/api/todos", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_expired_jwt_rejected():
    uid = str(uuid4())
    public_key, token = _make_es256_keypair_and_token(uid, expired=True)
    mock_jwks = MagicMock()
    mock_jwks.get_signing_key_from_jwt.return_value = MagicMock(key=public_key)

    with patch("app.auth._get_jwks_client", return_value=mock_jwks):
        with TestClient(app) as client:
            resp = client.get("/api/todos", headers={"Authorization": f"Bearer {token}"})
            assert resp.status_code == 401


def test_banned_user_rejected():
    uid = str(uuid4())
    public_key, token = _make_es256_keypair_and_token(uid)
    mock_jwks = MagicMock()
    mock_jwks.get_signing_key_from_jwt.return_value = MagicMock(key=public_key)

    banned_profile = {
        "id": uid,
        "email": "user@example.com",
        "role": "user",
        "is_banned": True,
        "theme_config": {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    with (
        patch("app.auth._get_jwks_client", return_value=mock_jwks),
        patch("app.auth.supabase.rest", new=AsyncMock(return_value=[banned_profile])),
    ):
        with TestClient(app) as client:
            resp = client.get("/api/todos", headers={"Authorization": f"Bearer {token}"})
            assert resp.status_code == 403
            assert "banned" in resp.json()["detail"].lower()


def test_todos_notes_theme_sync_and_admin():
    uid = str(uuid4())
    other_uid = str(uuid4())
    todo_id = str(uuid4())
    note_id = str(uuid4())
    now = datetime.now(timezone.utc).isoformat()

    user_public_key, user_token = _make_es256_keypair_and_token(uid, "user@example.com")
    admin_public_key, admin_token = _make_es256_keypair_and_token(other_uid, "admin@example.com")

    user_profile = {
        "id": uid,
        "email": "user@example.com",
        "role": "user",
        "is_banned": False,
        "theme_config": {
            "mode": "dark",
            "fontFamily": "Space Grotesk",
            "accentColor": "#10b981",
            "bgColor": "#09090b",
            "surfaceColor": "#18181b",
            "radius": "0.5rem",
        },
        "created_at": now,
    }
    admin_profile = {**user_profile, "id": other_uid, "email": "admin@example.com", "role": "admin"}

    sample_todo = {
        "id": todo_id,
        "user_id": uid,
        "title": "Ship FastAPI backend",
        "notes": "Test CRUD",
        "is_completed": False,
        "priority": "high",
        "due_date": None,
        "created_at": now,
        "updated_at": now,
    }
    sample_note = {
        "id": note_id,
        "user_id": uid,
        "title": "Architecture",
        "content": "Uses Supabase JWKS",
        "tags": ["backend"],
        "is_pinned": True,
        "is_archived": False,
        "created_at": now,
        "updated_at": now,
    }
    sample_flag = {
        "key": "custom_themes",
        "description": "Allow users to customize fonts and colors",
        "is_enabled": True,
        "updated_at": now,
    }

    async def fake_rest(method, path, **kwargs):
        access_token = kwargs.get("access_token")
        params = kwargs.get("params") or {}
        if path == "profiles" and method == "GET":
            if "id" not in params:
                return [admin_profile, user_profile]
            return [admin_profile] if access_token == admin_token else [user_profile]
        if path == "profiles" and method == "PATCH":
            body = kwargs.get("json_body") or {}
            if "theme_config" in body:
                return [{**user_profile, "theme_config": body["theme_config"]}]
            return [{**user_profile, **body}]
        if path == "todos":
            if method == "DELETE":
                return [sample_todo]
            return [sample_todo]
        if path == "notes":
            if method == "DELETE":
                return [sample_note]
            return [sample_note]
        if path == "feature_flags":
            if method == "PATCH":
                body = kwargs.get("json_body") or {}
                return [{**sample_flag, **body}]
            return [sample_flag]
        return []

    def fake_signing_key(token):
        return MagicMock(key=admin_public_key if token == admin_token else user_public_key)

    mock_jwks = MagicMock()
    mock_jwks.get_signing_key_from_jwt.side_effect = fake_signing_key

    with (
        patch("app.auth._get_jwks_client", return_value=mock_jwks),
        patch("app.supabase_client.supabase.rest", side_effect=fake_rest),
        patch("app.supabase_client.supabase.auth_admin", new=AsyncMock(return_value={})),
    ):
        with TestClient(app) as client:
            u_headers = {"Authorization": f"Bearer {user_token}"}
            a_headers = {"Authorization": f"Bearer {admin_token}"}

            # Todos CRUD
            assert client.get("/api/todos", headers=u_headers).status_code == 200
            assert client.post("/api/todos", headers=u_headers, json={"title": "Ship FastAPI backend", "priority": "high"}).status_code == 201
            assert client.patch(f"/api/todos/{todo_id}", headers=u_headers, json={"is_completed": True}).status_code == 200
            assert client.delete(f"/api/todos/{todo_id}", headers=u_headers).json()["deleted"] is True

            # Notes CRUD
            assert client.get("/api/notes", headers=u_headers).status_code == 200
            assert client.post("/api/notes", headers=u_headers, json={"title": "Architecture", "content": "Uses Supabase JWKS", "tags": ["backend"]}).status_code == 201
            assert client.patch(f"/api/notes/{note_id}", headers=u_headers, json={"is_pinned": False}).status_code == 200
            assert client.delete(f"/api/notes/{note_id}", headers=u_headers).json()["deleted"] is True

            # Theme saving
            theme_resp = client.patch("/api/theme", headers=u_headers, json={"accentColor": "#3b82f6"})
            assert theme_resp.status_code == 200
            assert theme_resp.json()["accentColor"] == "#3b82f6"

            # Sync GET & POST
            sync_get = client.get("/api/sync", headers=u_headers)
            assert sync_get.status_code == 200
            assert len(sync_get.json()["todos"]) == 1
            assert len(sync_get.json()["notes"]) == 1

            sync_post = client.post("/api/sync", headers=u_headers, json={"upsert_todos": [{"title": "Synced todo"}]})
            assert sync_post.status_code == 200

            # Non-admin blocked from admin endpoints
            assert client.get("/api/admin/users", headers=u_headers).status_code == 403

            # Admin user management & feature flags
            assert len(client.get("/api/admin/users", headers=a_headers).json()) == 2
            ban_resp = client.post(f"/api/admin/users/{uid}/ban", headers=a_headers)
            assert ban_resp.status_code == 200
            assert ban_resp.json()["is_banned"] is True

            flag_resp = client.patch("/api/admin/feature-flags/custom_themes", headers=a_headers, json={"is_enabled": False})
            assert flag_resp.status_code == 200
            assert flag_resp.json()["is_enabled"] is False
