from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import CurrentUser, get_current_user
from app.schemas import DeleteResponse, NoteCreate, NoteOut, NoteUpdate
from app.supabase_client import supabase

router = APIRouter(prefix="/api/notes", tags=["notes"])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("", response_model=list[NoteOut])
async def list_notes(
    is_pinned: Optional[bool] = Query(default=None),
    is_archived: Optional[bool] = Query(default=None),
    tag: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: CurrentUser = Depends(get_current_user),
) -> list[NoteOut]:
    params: dict[str, str] = {
        "user_id": f"eq.{current_user.id}",
        "select": "*",
        "order": "is_pinned.desc,updated_at.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if is_pinned is not None:
        params["is_pinned"] = f"eq.{str(is_pinned).lower()}"
    if is_archived is not None:
        params["is_archived"] = f"eq.{str(is_archived).lower()}"
    if tag is not None:
        params["tags"] = f"cs.{{{tag}}}"

    rows = await supabase.rest(
        "GET",
        "notes",
        access_token=current_user.access_token,
        params=params,
    )
    return [NoteOut(**row) for row in rows]


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
async def create_note(
    payload: NoteCreate,
    current_user: CurrentUser = Depends(get_current_user),
) -> NoteOut:
    body = payload.model_dump(mode="json")
    body["user_id"] = str(current_user.id)

    rows = await supabase.rest(
        "POST",
        "notes",
        access_token=current_user.access_token,
        json_body=body,
        prefer="return=representation",
    )
    return NoteOut(**rows[0])


@router.get("/{note_id}", response_model=NoteOut)
async def get_note(
    note_id: UUID,
    current_user: CurrentUser = Depends(get_current_user),
) -> NoteOut:
    rows = await supabase.rest(
        "GET",
        "notes",
        access_token=current_user.access_token,
        params={"id": f"eq.{note_id}", "user_id": f"eq.{current_user.id}", "select": "*"},
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return NoteOut(**rows[0])


async def _update_note(note_id: UUID, payload: NoteUpdate, current_user: CurrentUser) -> NoteOut:
    updates = payload.model_dump(exclude_unset=True, mode="json")
    updates["updated_at"] = _now_iso()

    rows = await supabase.rest(
        "PATCH",
        "notes",
        access_token=current_user.access_token,
        params={"id": f"eq.{note_id}", "user_id": f"eq.{current_user.id}"},
        json_body=updates,
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return NoteOut(**rows[0])


@router.patch("/{note_id}", response_model=NoteOut)
async def patch_note(
    note_id: UUID,
    payload: NoteUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> NoteOut:
    return await _update_note(note_id, payload, current_user)


@router.put("/{note_id}", response_model=NoteOut)
async def put_note(
    note_id: UUID,
    payload: NoteUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> NoteOut:
    return await _update_note(note_id, payload, current_user)


@router.delete("/{note_id}", response_model=DeleteResponse)
async def delete_note(
    note_id: UUID,
    current_user: CurrentUser = Depends(get_current_user),
) -> DeleteResponse:
    rows = await supabase.rest(
        "DELETE",
        "notes",
        access_token=current_user.access_token,
        params={"id": f"eq.{note_id}", "user_id": f"eq.{current_user.id}"},
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found")
    return DeleteResponse(deleted=True, id=note_id)
