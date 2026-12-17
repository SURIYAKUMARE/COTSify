from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, analyze, auth, catalog, chat, compare, projects, search, stores
from app.core.config import settings

app = FastAPI(
    title="COTsify API",
    description="Intelligent component sourcing assistant for technical projects",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS + [
        "https://cot-sify.vercel.app",
        "https://cotsify.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(analyze.router, prefix="/api/analyze", tags=["analyze"])
app.include_router(stores.router, prefix="/api/stores", tags=["stores"])
app.include_router(compare.router, prefix="/api/compare", tags=["compare"])
app.include_router(projects.router, prefix="/api/projects", tags=["projects"])
app.include_router(catalog.router, prefix="/api/catalog", tags=["catalog"])
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(search.router, prefix="/api/search", tags=["search"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])


@app.get("/")
async def root():
    return {"message": "COTsify API is running", "version": "2.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}
