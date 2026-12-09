import asyncio
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.auth import CurrentUser, get_current_user
from app.routers.theme import save_user_theme
from app.schemas import FeatureFlagOut, NoteOut, ProfileOut, SyncRequest, SyncResponse, TodoOut
from app.supabase_client import supabase

router = APIRouter(prefix="/api/sync", tags=["sync"])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _fetch_sync_snapshot(
    current_user: CurrentUser,
    since: Optional[datetime] = None,
) -> SyncResponse:
    todo_params: dict[str, str] = {
        "user_id": f"eq.{current_user.id}",
        "select": "*",
        "order": "updated_at.desc",
    }
    note_params: dict[str, str] = {
        "user_id": f"eq.{current_user.id}",
        "select": "*",
        "order": "updated_at.desc",
    }
    if since is not None:
        since_iso = since.isoformat()
        todo_params["updated_at"] = f"gte.{since_iso}"
        note_params["updated_at"] = f"gte.{since_iso}"

    profile_task = supabase.rest(
        "GET",
        "profiles",
        access_token=current_user.access_token,
        params={"id": f"eq.{current_user.id}", "select": "*"},
    )
    todos_task = supabase.rest(
        "GET",
        "todos",
        access_token=current_user.access_token,
        params=todo_params,
    )
    notes_task = supabase.rest(
        "GET",
        "notes",
        access_token=current_user.access_token,
        params=note_params,
    )
    flags_task = supabase.rest(
        "GET",
        "feature_flags",
        access_token=current_user.access_token,
        params={"select": "*", "order": "key.asc"},
    )

    profile_rows, todo_rows, note_rows, flag_rows = await asyncio.gather(
        profile_task,
        todos_task,
        notes_task,
        flags_task,
    )

    profile = profile_rows[0] if profile_rows else current_user.profile
    return SyncResponse(
        synced_at=datetime.now(timezone.utc),
        profile=ProfileOut(**profile),
        todos=[TodoOut(**row) for row in todo_rows],
        notes=[NoteOut(**row) for row in note_rows],
        feature_flags=[FeatureFlagOut(**row) for row in flag_rows],
    )


@router.get("", response_model=SyncResponse)
async def pull_sync(
    since: Optional[datetime] = Query(default=None),
    current_user: CurrentUser = Depends(get_current_user),
) -> SyncResponse:
    """Fetch user profile, todos, notes, and feature flags (optionally updated since timestamp)."""
    return await _fetch_sync_snapshot(current_user, since=since)


@router.post("", response_model=SyncResponse)
async def push_and_pull_sync(
    payload: SyncRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> SyncResponse:
    """Apply batch todo/note/theme changes for the current user and return latest snapshot."""
    uid = str(current_user.id)
    now = _now_iso()

    if payload.delete_todo_ids:
        ids = ",".join(str(item_id) for item_id in payload.delete_todo_ids)
        await supabase.rest(
            "DELETE",
            "todos",
            access_token=current_user.access_token,
            params={"id": f"in.({ids})", "user_id": f"eq.{uid}"},
        )

    if payload.delete_note_ids:
        ids = ",".join(str(item_id) for item_id in payload.delete_note_ids)
        await supabase.rest(
            "DELETE",
            "notes",
            access_token=current_user.access_token,
            params={"id": f"in.({ids})", "user_id": f"eq.{uid}"},
        )

    for todo in payload.upsert_todos:
        body = todo.model_dump(exclude_none=True, mode="json")
        body["user_id"] = uid
        body["updated_at"] = now
        if todo.id is not None:
            await supabase.rest(
                "POST",
                "todos",
                access_token=current_user.access_token,
                json_body=body,
                prefer="resolution=merge-duplicates,return=minimal",
            )
        else:
            await supabase.rest(
                "POST",
                "todos",
                access_token=current_user.access_token,
                json_body=body,
                prefer="return=minimal",
            )

    for note in payload.upsert_notes:
        body = note.model_dump(exclude_none=True, mode="json")
        body["user_id"] = uid
        body["updated_at"] = now
        if note.id is not None:
            await supabase.rest(
                "POST",
                "notes",
                access_token=current_user.access_token,
                json_body=body,
                prefer="resolution=merge-duplicates,return=minimal",
            )
        else:
            await supabase.rest(
                "POST",
                "notes",
                access_token=current_user.access_token,
                json_body=body,
                prefer="return=minimal",
            )

    if payload.theme_config is not None:
        await save_user_theme(current_user, payload.theme_config, replace=False)

    return await _fetch_sync_snapshot(current_user, since=payload.since)
