"""FastAPI application entry point.

Backend and frontend are deployed separately. The backend exposes a REST API
under /api/v1 and configures CORS for the frontend origin.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import close_db, init_db
from app.utils.exceptions import AppException


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: initialize DB on startup, close on shutdown."""
    init_db()
    yield
    close_db()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="College Management System API — single system for Principal, "
    "Accounts, Management, Teachers, Students, Parents, and Staff.",
    openapi_url=f"{settings.api_v1_str}/openapi.json",
    docs_url=f"{settings.api_v1_str}/docs",
    redoc_url=f"{settings.api_v1_str}/redoc",
    lifespan=lifespan,
)

# --- CORS (frontend deployed separately) ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Exception handlers ---
@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": exc.detail, "success": False},
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(request: Request, exc: SQLAlchemyError):
    return JSONResponse(
        status_code=500,
        content={"error": "Database error", "success": False, "detail": str(exc)},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "success": False},
    )


# --- Mount API v1 routes ---
app.include_router(api_router, prefix=settings.api_v1_str)


# --- Health check ---
@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "service": settings.app_name, "version": settings.app_version}


@app.get(f"{settings.api_v1_str}/health", tags=["Health"])
async def health_api():
    return {"status": "ok", "service": settings.app_name, "version": settings.app_version}
