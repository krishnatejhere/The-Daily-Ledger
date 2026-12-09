import asyncio
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth import CurrentUser, get_current_user, require_admin
from app.schemas import (
    AdminDailyActivity,
    AdminOverviewOut,
    AdminOverviewTotals,
    AdminUserStats,
    AdminUserUpdate,
    DeleteResponse,
    FeatureFlagOut,
    FeatureFlagUpdate,
    ProfileOut,
)
from app.supabase_client import supabase

router = APIRouter(prefix="/api", tags=["admin"])


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _update_user_profile(
    user_id: UUID,
    updates: dict,
    admin_user: CurrentUser,
) -> ProfileOut:
    if user_id == admin_user.id:
        if updates.get("is_banned") is True:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admins cannot ban themselves",
            )
        if updates.get("role") == "user":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admins cannot demote themselves",
            )

    rows = await supabase.rest(
        "PATCH",
        "profiles",
        access_token=admin_user.access_token,
        params={"id": f"eq.{user_id}"},
        json_body=updates,
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if "is_banned" in updates:
        ban_duration = "876000h" if updates["is_banned"] else "none"
        await supabase.auth_admin(
            "PUT",
            f"users/{user_id}",
            json_body={"ban_duration": ban_duration},
        )

    return ProfileOut(**rows[0])


@router.get("/feature-flags", response_model=list[FeatureFlagOut])
async def list_feature_flags(
    current_user: CurrentUser = Depends(get_current_user),
) -> list[FeatureFlagOut]:
    rows = await supabase.rest(
        "GET",
        "feature_flags",
        access_token=current_user.access_token,
        params={"select": "*", "order": "key.asc"},
    )
    return [FeatureFlagOut(**row) for row in rows]


@router.get("/admin/users", response_model=list[ProfileOut])
async def admin_list_users(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    admin_user: CurrentUser = Depends(require_admin),
) -> list[ProfileOut]:
    rows = await supabase.rest(
        "GET",
        "profiles",
        access_token=admin_user.access_token,
        params={
            "select": "*",
            "order": "created_at.desc",
            "limit": str(limit),
            "offset": str(offset),
        },
    )
    return [ProfileOut(**row) for row in rows]


@router.get("/admin/users/{user_id}", response_model=ProfileOut)
async def admin_get_user(
    user_id: UUID,
    admin_user: CurrentUser = Depends(require_admin),
) -> ProfileOut:
    rows = await supabase.rest(
        "GET",
        "profiles",
        access_token=admin_user.access_token,
        params={"id": f"eq.{user_id}", "select": "*"},
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return ProfileOut(**rows[0])


@router.patch("/admin/users/{user_id}", response_model=ProfileOut)
async def admin_update_user(
    user_id: UUID,
    payload: AdminUserUpdate,
    admin_user: CurrentUser = Depends(require_admin),
) -> ProfileOut:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update",
        )
    return await _update_user_profile(user_id, updates, admin_user)


@router.post("/admin/users/{user_id}/ban", response_model=ProfileOut)
async def admin_ban_user(
    user_id: UUID,
    admin_user: CurrentUser = Depends(require_admin),
) -> ProfileOut:
    return await _update_user_profile(user_id, {"is_banned": True}, admin_user)


@router.post("/admin/users/{user_id}/unban", response_model=ProfileOut)
async def admin_unban_user(
    user_id: UUID,
    admin_user: CurrentUser = Depends(require_admin),
) -> ProfileOut:
    return await _update_user_profile(user_id, {"is_banned": False}, admin_user)


@router.delete("/admin/users/{user_id}", response_model=DeleteResponse)
async def admin_delete_user(
    user_id: UUID,
    admin_user: CurrentUser = Depends(require_admin),
) -> DeleteResponse:
    if user_id == admin_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admins cannot delete themselves",
        )
    await supabase.auth_admin("DELETE", f"users/{user_id}")
    return DeleteResponse(deleted=True, id=user_id)


@router.get("/admin/feature-flags", response_model=list[FeatureFlagOut])
async def admin_list_feature_flags(
    admin_user: CurrentUser = Depends(require_admin),
) -> list[FeatureFlagOut]:
    rows = await supabase.rest(
        "GET",
        "feature_flags",
        access_token=admin_user.access_token,
        params={"select": "*", "order": "key.asc"},
    )
    return [FeatureFlagOut(**row) for row in rows]


@router.patch("/admin/feature-flags/{key}", response_model=FeatureFlagOut)
async def admin_update_feature_flag(
    key: str,
    payload: FeatureFlagUpdate,
    admin_user: CurrentUser = Depends(require_admin),
) -> FeatureFlagOut:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided to update",
        )
    updates["updated_at"] = _now_iso()

    rows = await supabase.rest(
        "PATCH",
        "feature_flags",
        access_token=admin_user.access_token,
        params={"key": f"eq.{key}"},
        json_body=updates,
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Feature flag not found")
    return FeatureFlagOut(**rows[0])
