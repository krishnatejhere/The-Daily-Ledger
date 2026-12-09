from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import admin, notes, sync, theme, todos
from app.supabase_client import supabase


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await supabase.close()


settings = get_settings()

app = FastAPI(
    title="TO-DO Backend API",
    version="1.0.0",
    description="FastAPI backend with Supabase JWKS auth, todos, notes, sync, theme saving, and admin user management.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(todos.router)
app.include_router(notes.router)
app.include_router(theme.router)
app.include_router(sync.router)
app.include_router(admin.router)


@app.get("/", tags=["health"])
async def root() -> dict[str, str]:
    return {
        "service": "The Daily Ledger API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
