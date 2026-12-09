from datetime import datetime
from typing import Any, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Theme & Profile Schemas
# ---------------------------------------------------------------------------

class ThemeConfig(BaseModel):
    model_config = ConfigDict(extra="allow")

    mode: str = "dark"
    fontFamily: str = "Space Grotesk"
    accentColor: str = "#10b981"
    bgColor: str = "#09090b"
    surfaceColor: str = "#18181b"
    radius: str = "0.5rem"


class ThemeUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="allow")

    mode: Optional[str] = None
    fontFamily: Optional[str] = None
    accentColor: Optional[str] = None
    bgColor: Optional[str] = None
    surfaceColor: Optional[str] = None
    radius: Optional[str] = None


class ProfileOut(BaseModel):
    id: UUID
    email: str
    role: Literal["user", "admin"] = "user"
    is_banned: bool = False
    theme_config: dict[str, Any] = Field(default_factory=lambda: ThemeConfig().model_dump())
    created_at: datetime


# ---------------------------------------------------------------------------
# Todo Schemas
# ---------------------------------------------------------------------------

Priority = Literal["low", "medium", "high"]


class TodoCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    notes: Optional[str] = None
    is_completed: bool = False
    priority: Priority = "medium"
    due_date: Optional[datetime] = None


class TodoUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=500)
    notes: Optional[str] = None
    is_completed: Optional[bool] = None
    priority: Optional[Priority] = None
    due_date: Optional[datetime] = None


class TodoOut(BaseModel):
    id: UUID
    user_id: UUID
    title: str
    notes: Optional[str] = None
    is_completed: bool
    priority: Priority
    due_date: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Note Schemas
# ---------------------------------------------------------------------------

class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    content: str = ""
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = False
    is_archived: bool = False


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=500)
    content: Optional[str] = None
    tags: Optional[list[str]] = None
    is_pinned: Optional[bool] = None
    is_archived: Optional[bool] = None


class NoteOut(BaseModel):
    id: UUID
    user_id: UUID
    title: str
    content: str
    tags: list[str]
    is_pinned: bool
    is_archived: bool
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Feature Flag Schemas
# ---------------------------------------------------------------------------

class FeatureFlagOut(BaseModel):
    key: str
    description: Optional[str] = None
    is_enabled: bool
    updated_at: datetime


class FeatureFlagUpdate(BaseModel):
    is_enabled: Optional[bool] = None
    description: Optional[str] = None


# ---------------------------------------------------------------------------
# Sync Schemas
# ---------------------------------------------------------------------------

class SyncTodoUpsert(BaseModel):
    id: Optional[UUID] = None
    title: str = Field(..., min_length=1, max_length=500)
    notes: Optional[str] = None
    is_completed: bool = False
    priority: Priority = "medium"
    due_date: Optional[datetime] = None


class SyncNoteUpsert(BaseModel):
    id: Optional[UUID] = None
    title: str = Field(..., min_length=1, max_length=500)
    content: str = ""
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = False
    is_archived: bool = False


class SyncRequest(BaseModel):
    since: Optional[datetime] = None
    upsert_todos: list[SyncTodoUpsert] = Field(default_factory=list)
    delete_todo_ids: list[UUID] = Field(default_factory=list)
    upsert_notes: list[SyncNoteUpsert] = Field(default_factory=list)
    delete_note_ids: list[UUID] = Field(default_factory=list)
    theme_config: Optional[ThemeUpdateRequest] = None


class SyncResponse(BaseModel):
    synced_at: datetime
    profile: ProfileOut
    todos: list[TodoOut]
    notes: list[NoteOut]
    feature_flags: list[FeatureFlagOut]


# ---------------------------------------------------------------------------
# Admin Schemas
# ---------------------------------------------------------------------------

class AdminUserUpdate(BaseModel):
    role: Optional[Literal["user", "admin"]] = None
    is_banned: Optional[bool] = None


class AdminUserStats(BaseModel):
    id: UUID
    email: str
    role: Literal["user", "admin"] = "user"
    is_banned: bool = False
    created_at: datetime
    total_todos: int = 0
    completed_todos: int = 0
    pending_todos: int = 0
    completion_rate: float = 0.0
    total_notes: int = 0


class AdminDailyActivity(BaseModel):
    date: str
    label: str
    created_count: int = 0
    completed_count: int = 0


class AdminOverviewTotals(BaseModel):
    total_users: int = 0
    active_users: int = 0
    banned_users: int = 0
    admin_users: int = 0
    total_todos: int = 0
    completed_todos: int = 0
    pending_todos: int = 0
    completion_rate: float = 0.0
    total_notes: int = 0


class AdminOverviewOut(BaseModel):
    generated_at: datetime
    totals: AdminOverviewTotals
    daily_activity: list[AdminDailyActivity]
    users: list[AdminUserStats]


class DeleteResponse(BaseModel):
    deleted: bool = True
    id: UUID
