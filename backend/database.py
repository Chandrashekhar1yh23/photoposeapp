"""
database.py — SQLite setup via SQLAlchemy

WHY SQLite?
  - Zero config, file-based, no server needed
  - Perfect for single-user / local ML backends
  - SQLAlchemy makes it trivial to swap to PostgreSQL later
    by just changing the connection string

MIGRATION STRATEGY:
  We use SQLAlchemy's create_all() for auto-migration in dev.
  For production, switch to Alembic migrations (alembic upgrade head).

THREAD SAFETY:
  SQLite has write serialization. For concurrent writes, use
  check_same_thread=False + a Session-per-request pattern (done here).
"""
import os
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, Session
from models import Base

# ── Config ────────────────────────────────────────────────────────────────
DB_PATH   = os.getenv("DB_PATH", "./data/pose_guide.db")
DB_URL    = f"sqlite:///{DB_PATH}"

# ── Engine setup ──────────────────────────────────────────────────────────
# check_same_thread=False: required for SQLite with FastAPI
# (FastAPI runs requests in thread pool — multiple threads share engine)
engine = create_engine(
    DB_URL,
    connect_args={"check_same_thread": False},
    echo=False,   # Set True to log all SQL queries (useful for debugging)
)

# Enable WAL mode: allows concurrent reads while writing
@event.listens_for(engine, "connect")
def enable_wal(dbapi_connection, _):
    dbapi_connection.execute("PRAGMA journal_mode=WAL")
    dbapi_connection.execute("PRAGMA foreign_keys=ON")

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    """Create all tables + data directory. Called on startup."""
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    print(f"[DB] SQLite ready -> {Path(DB_PATH).resolve()}")


def get_db():
    """
    FastAPI dependency: yields a DB session per request, always closes it.

    Usage:
        @app.get("/endpoint")
        def handler(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
