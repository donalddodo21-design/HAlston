import os
import tempfile
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base


def _resolve_database_url() -> str:
    # 1. Explicit cloud database (e.g. free Neon or Supabase Postgres via DATABASE_URL)
    env_url = os.getenv("DATABASE_URL", "").strip()
    if env_url:
        if env_url.startswith("postgres://"):
            env_url = env_url.replace("postgres://", "postgresql://", 1)
        return env_url

    # 2. Vercel serverless filesystem is read-only except /tmp
    if os.getenv("VERCEL"):
        tmp_db = os.path.join(tempfile.gettempdir(), "halston.db")
        return f"sqlite:///{tmp_db}"

    # 3. Default local SQLite database
    return "sqlite:///./halston.db"


SQLALCHEMY_DATABASE_URL = _resolve_database_url()

_engine_kwargs = {}
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    _engine_kwargs["connect_args"] = {"check_same_thread": False}

engine = create_engine(SQLALCHEMY_DATABASE_URL, **_engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
