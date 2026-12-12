"""
config.py — Central configuration loaded from environment variables.

Supports pluggable NLP providers via NLP_PROVIDER:
  - "local"  (default) — Zero-cost built-in deterministic parser
  - "gemini" — Google Gemini API (free tier via OpenAI-compatible endpoint)
  - "openai" — OpenAI API (e.g. gpt-4o-mini / gpt-4o)

API keys are read exclusively from the server environment (.env file)
and are never returned to the frontend or logged.
"""
import os
import warnings
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

NLP_PROVIDER: str = os.getenv("NLP_PROVIDER", "local").strip().lower()

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
GEMINI_BASE_URL: str = "https://generativelanguage.googleapis.com/v1beta/openai/"

OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()

HALSTON_WHATSAPP_NUMBER: str = os.getenv("HALSTON_WHATSAPP_NUMBER", "2349133908617").strip()
ADMIN_ACCESS_PIN: str = os.getenv("ADMIN_ACCESS_PIN", "HALSTON-ADMIN").strip()

if NLP_PROVIDER == "openai" and (not OPENAI_API_KEY or OPENAI_API_KEY == "your-openai-api-key-here"):
    warnings.warn(
        "NLP_PROVIDER=openai but OPENAI_API_KEY is not configured. Falling back or failing on parse.",
        RuntimeWarning,
    )
elif NLP_PROVIDER == "gemini" and not GEMINI_API_KEY:
    warnings.warn(
        "NLP_PROVIDER=gemini but GEMINI_API_KEY is not configured. Falling back or failing on parse.",
        RuntimeWarning,
    )
