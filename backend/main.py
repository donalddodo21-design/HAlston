import os
import sys

# Ensure sibling modules (routers, services, schemas, models) resolve cleanly on serverless hosts
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from database import engine, Base, SessionLocal
from config import NLP_PROVIDER
from models import Property
from seed import seed_db
from routers import requests, properties, reservations, parse, concierge, partners, admin


def _ensure_initialized() -> None:
    """Create tables and auto-seed Abuja inventory once on a fresh database."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Property).count() == 0:
            seed_db(reset=False)
    except IntegrityError:
        db.rollback()
    finally:
        db.close()


_ensure_initialized()

app = FastAPI(title="Halston API", version="1.0.0")

# Configure CORS for local development + deployed Vercel / custom origins
_extra_origins = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "").split(",")
    if o.strip()
]
_allowed_origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    *_extra_origins,
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all V1 routers
app.include_router(parse.router, prefix="/api", tags=["NLP Parser"])
app.include_router(requests.router, prefix="/api", tags=["Match Engine"])
app.include_router(properties.router, prefix="/api", tags=["Properties & Discover"])
app.include_router(reservations.router, prefix="/api", tags=["Reservations"])
app.include_router(concierge.router, prefix="/api", tags=["Concierge"])
app.include_router(partners.router, prefix="/api", tags=["Property Partners"])
app.include_router(admin.router, prefix="/api", tags=["Admin & Agent Control Room"])


@app.get("/")
def root():
    return {"service": "Halston API", "status": "healthy", "docs": "/docs"}


@app.get("/health")
def health_check():
    return {"status": "healthy", "nlp_provider": NLP_PROVIDER}
