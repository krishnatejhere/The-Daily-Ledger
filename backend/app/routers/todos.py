from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import CurrentUser, get_current_user
from app.schemas import DeleteResponse, Priority, TodoCreate, TodoOut, TodoUpdate
from app.supabase_client import supabase

router = APIRouter(prefix="/api/todos", tags=["todos"])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("", response_model=list[TodoOut])
async def list_todos(
    is_completed: Optional[bool] = Query(default=None),
    priority: Optional[Priority] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: CurrentUser = Depends(get_current_user),
) -> list[TodoOut]:
    params: dict[str, str] = {
        "user_id": f"eq.{current_user.id}",
        "select": "*",
        "order": "created_at.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if is_completed is not None:
        params["is_completed"] = f"eq.{str(is_completed).lower()}"
    if priority is not None:
        params["priority"] = f"eq.{priority}"

    rows = await supabase.rest(
        "GET",
        "todos",
        access_token=current_user.access_token,
        params=params,
    )
    return [TodoOut(**row) for row in rows]


@router.post("", response_model=TodoOut, status_code=status.HTTP_201_CREATED)
async def create_todo(
    payload: TodoCreate,
    current_user: CurrentUser = Depends(get_current_user),
) -> TodoOut:
    body = payload.model_dump(mode="json")
    body["user_id"] = str(current_user.id)

    rows = await supabase.rest(
        "POST",
        "todos",
        access_token=current_user.access_token,
        json_body=body,
        prefer="return=representation",
    )
    return TodoOut(**rows[0])


@router.get("/{todo_id}", response_model=TodoOut)
async def get_todo(
    todo_id: UUID,
    current_user: CurrentUser = Depends(get_current_user),
) -> TodoOut:
    rows = await supabase.rest(
        "GET",
        "todos",
        access_token=current_user.access_token,
        params={"id": f"eq.{todo_id}", "user_id": f"eq.{current_user.id}", "select": "*"},
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")
    return TodoOut(**rows[0])


async def _update_todo(todo_id: UUID, payload: TodoUpdate, current_user: CurrentUser) -> TodoOut:
    updates = payload.model_dump(exclude_unset=True, mode="json")
    updates["updated_at"] = _now_iso()

    rows = await supabase.rest(
        "PATCH",
        "todos",
        access_token=current_user.access_token,
        params={"id": f"eq.{todo_id}", "user_id": f"eq.{current_user.id}"},
        json_body=updates,
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")
    return TodoOut(**rows[0])


@router.patch("/{todo_id}", response_model=TodoOut)
async def patch_todo(
    todo_id: UUID,
    payload: TodoUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> TodoOut:
    return await _update_todo(todo_id, payload, current_user)


@router.put("/{todo_id}", response_model=TodoOut)
async def put_todo(
    todo_id: UUID,
    payload: TodoUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> TodoOut:
    return await _update_todo(todo_id, payload, current_user)


@router.delete("/{todo_id}", response_model=DeleteResponse)
async def delete_todo(
    todo_id: UUID,
    current_user: CurrentUser = Depends(get_current_user),
) -> DeleteResponse:
    rows = await supabase.rest(
        "DELETE",
        "todos",
        access_token=current_user.access_token,
        params={"id": f"eq.{todo_id}", "user_id": f"eq.{current_user.id}"},
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")
    return DeleteResponse(deleted=True, id=todo_id)
