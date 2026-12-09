from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, get_current_user
from app.schemas import ProfileOut, ThemeConfig, ThemeUpdateRequest
from app.supabase_client import supabase

router = APIRouter(prefix="/api", tags=["theme"])


async def ensure_custom_themes_allowed(current_user: CurrentUser) -> None:
    if current_user.role == "admin":
        return
    flags = await supabase.rest(
        "GET",
        "feature_flags",
        access_token=current_user.access_token,
        params={"key": "eq.custom_themes", "select": "is_enabled"},
    )
    if flags and not flags[0].get("is_enabled", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Custom themes are currently disabled",
        )


async def save_user_theme(
    current_user: CurrentUser,
    payload: ThemeUpdateRequest,
    *,
    replace: bool = False,
) -> dict:
    await ensure_custom_themes_allowed(current_user)

    base = ThemeConfig().model_dump() if replace else dict(current_user.profile.get("theme_config") or {})
    updates = payload.model_dump(exclude_unset=True)
    merged = {**base, **{k: v for k, v in updates.items() if v is not None}}

    rows = await supabase.rest(
        "PATCH",
        "profiles",
        access_token=current_user.access_token,
        params={"id": f"eq.{current_user.id}"},
        json_body={"theme_config": merged},
        prefer="return=representation",
    )
    if not rows:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return rows[0]["theme_config"]


@router.get("/profile", response_model=ProfileOut)
async def get_profile(current_user: CurrentUser = Depends(get_current_user)) -> ProfileOut:
    return ProfileOut(**current_user.profile)


@router.get("/theme", response_model=ThemeConfig)
async def get_theme(current_user: CurrentUser = Depends(get_current_user)) -> ThemeConfig:
    config = current_user.profile.get("theme_config") or {}
    return ThemeConfig(**config)


@router.put("/theme", response_model=ThemeConfig)
async def put_theme(
    payload: ThemeUpdateRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> ThemeConfig:
    saved = await save_user_theme(current_user, payload, replace=True)
    return ThemeConfig(**saved)


@router.patch("/theme", response_model=ThemeConfig)
async def patch_theme(
    payload: ThemeUpdateRequest,
    current_user: CurrentUser = Depends(get_current_user),
) -> ThemeConfig:
    saved = await save_user_theme(current_user, payload, replace=False)
    return ThemeConfig(**saved)
