"""Database setup with SQLAlchemy 2.0 (sync engine) and pg8000 driver.

pg8000 is a pure-Python PostgreSQL driver requiring no build tools or libpq,
making it deployable in environments without MSVC/Rust toolchains.
FastAPI sync route handlers run in a threadpool, so a sync Session is sound.
"""

from typing import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.models.base import Base  # single declarative base shared by all models

# Convert asyncpg URL to pg8000 sync URL for SQLAlchemy sync engine
database_url = settings.database_url.replace("postgresql+asyncpg", "postgresql+pg8000")

# Sync engine with connection pooling
engine = create_engine(
    database_url,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    pool_pre_ping=True,
    echo=settings.debug,
)

# Sync session factory
SessionLocal = sessionmaker(
    bind=engine,
    class_=Session,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session and ensure it is closed after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all tables defined on Base. In production, use Alembic migrations."""
    Base.metadata.create_all(bind=engine)


def close_db() -> None:
    """Dispose the engine connection pool."""
    engine.dispose()
