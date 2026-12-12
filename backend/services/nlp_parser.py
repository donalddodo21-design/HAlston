"""
nlp_parser.py — Pluggable intent extraction engine for Halston.

Architecture:
  raw text → NLP Parser (local | gemini | openai)
           → raw structured JSON
           → Pydantic validation + Normalization
           → Match Engine

Configured via NLP_PROVIDER in backend/.env:
  - "local"  (default) — Built-in zero-cost deterministic parser
  - "gemini" — Google Gemini free tier (OpenAI-compatible endpoint)
  - "openai" — OpenAI Structured Outputs (gpt-4o-mini / gpt-4o)

The parser's ONLY job is extracting intent. It never touches the database,
never invents prices, and never confirms availability.
"""
import json
from typing import Optional
from openai import OpenAI
from config import (
    NLP_PROVIDER,
    GEMINI_API_KEY,
    GEMINI_MODEL,
    GEMINI_BASE_URL,
    OPENAI_API_KEY,
    OPENAI_MODEL,
)
from services.local_parser import parse_locally

SYSTEM_PROMPT = """
You are an intent extraction engine for Halston, a curated short-stay booking
platform in Abuja, Nigeria.

Your ONLY job is to read a customer's natural language request and extract
their booking intent into a structured JSON object.

You do NOT recommend properties.
You do NOT confirm availability.
You do NOT invent information the customer has not provided.
You do NOT guess missing dates, budgets, or locations.

LOCATION RULES:
- If the customer names one location as their only choice -> put it in "preferred"
- If they name multiple locations ("Jahi or Jabi") -> first in "preferred", rest in "alternatives"
- If they say "around X" or "near X" -> put X in "preferred", set flexibility to "nearby_ok"
- If they say "anywhere" -> set flexibility to "anywhere", leave preferred empty
- If no location is mentioned -> leave all location fields empty

BEDROOM RULES:
- "2 bedroom" or "2-bedroom" -> bedrooms_requested=2, bedroom_constraint="exact"
- "at least 2 bedrooms" or "2 or more" -> bedrooms_requested=2, bedroom_constraint="minimum"
- "2 or 3 bedrooms" -> bedrooms_requested=2, bedroom_constraint="flexible"

DATE RULES:
- "this weekend" -> is_flexible=false, leave raw_input="this weekend"
- "next weekend" -> is_flexible=false, leave raw_input="next weekend"
- "Friday to Sunday" -> is_flexible=false, leave raw_input="Friday to Sunday"
- "next month" -> is_flexible=true, leave exact dates null
- If no dates are mentioned -> leave check_in and check_out null, is_flexible=false

BUDGET RULES:
- "150k" = 150000 NGN
- "200,000" = 200000 NGN
- "around 150k" or "under 150k" = 150000 NGN as max_amount
- If no budget is mentioned -> leave max_amount null

AMENITY RULES:
- "I really need parking" / "parking is a must" / "with parking" -> required_amenities: ["parking"]
- "preferably with pool" / "strong wifi" -> preferred_amenities
- "good power" / "reliable power" / "24/7 power" / "no NEPA issues" -> required_utilities: ["power"]
- "no [feature]" -> excluded_features: ["feature"]

AMBIGUITY RULES:
- If uncertain about a field -> leave it null or empty. Do not guess.
- If the message has no actionable criteria ("I need a place") -> set needs_clarification=true.
- Pidgin English ("Guy abeg I need 2bed in Jahi...") should be parsed the same as formal English.
"""

EXTRACTION_TOOL = {
    "type": "function",
    "function": {
        "name": "extract_booking_intent",
        "description": "Extract structured booking intent from a customer's natural language request.",
        "parameters": {
            "type": "object",
            "properties": {
                "location": {
                    "type": "object",
                    "properties": {
                        "required": {"type": "array", "items": {"type": "string"}},
                        "preferred": {"type": "array", "items": {"type": "string"}},
                        "alternatives": {"type": "array", "items": {"type": "string"}},
                        "flexibility": {"type": "string", "enum": ["exact", "nearby_ok", "anywhere"]},
                    },
                    "required": ["required", "preferred", "alternatives", "flexibility"],
                },
                "property_requirements": {
                    "type": "object",
                    "properties": {
                        "bedrooms_requested": {"type": ["integer", "null"]},
                        "bedroom_constraint": {"type": "string", "enum": ["exact", "minimum", "flexible"]},
                        "guests": {"type": ["integer", "null"]},
                        "property_type": {"type": ["string", "null"]},
                    },
                    "required": ["bedrooms_requested", "bedroom_constraint", "guests", "property_type"],
                },
                "dates": {
                    "type": "object",
                    "properties": {
                        "check_in": {"type": ["string", "null"]},
                        "check_out": {"type": ["string", "null"]},
                        "is_flexible": {"type": "boolean"},
                        "raw_input": {"type": "string"},
                    },
                    "required": ["check_in", "check_out", "is_flexible", "raw_input"],
                },
                "budget": {
                    "type": "object",
                    "properties": {
                        "max_amount": {"type": ["integer", "null"]},
                        "currency": {"type": "string"},
                        "period": {"type": "string", "enum": ["per_night", "total_stay"]},
                    },
                    "required": ["max_amount", "currency", "period"],
                },
                "features": {
                    "type": "object",
                    "properties": {
                        "required_amenities": {"type": "array", "items": {"type": "string"}},
                        "preferred_amenities": {"type": "array", "items": {"type": "string"}},
                        "required_utilities": {"type": "array", "items": {"type": "string"}},
                        "excluded_features": {"type": "array", "items": {"type": "string"}},
                        "experience_preferences": {"type": "array", "items": {"type": "string"}},
                    },
                    "required": [
                        "required_amenities",
                        "preferred_amenities",
                        "required_utilities",
                        "excluded_features",
                    ],
                },
                "special_requests": {"type": ["string", "null"]},
                "confidence_flags": {
                    "type": "object",
                    "properties": {
                        "needs_clarification": {"type": "boolean"},
                        "clarification_reason": {"type": ["string", "null"]},
                    },
                    "required": ["needs_clarification", "clarification_reason"],
                },
            },
            "required": [
                "location",
                "property_requirements",
                "dates",
                "budget",
                "features",
                "special_requests",
                "confidence_flags",
            ],
        },
    },
}


class ParsedIntent:
    """Raw output from the NLP parser before normalization."""
    def __init__(self, raw: dict, provider: str = "local"):
        self.raw = raw
        self.provider = provider

    @property
    def location(self) -> dict:
        return self.raw.get("location", {})

    @property
    def property_requirements(self) -> dict:
        return self.raw.get("property_requirements", {})

    @property
    def dates(self) -> dict:
        return self.raw.get("dates", {})

    @property
    def budget(self) -> dict:
        return self.raw.get("budget", {})

    @property
    def features(self) -> dict:
        return self.raw.get("features", {})

    @property
    def special_requests(self) -> Optional[str]:
        return self.raw.get("special_requests")

    @property
    def needs_clarification(self) -> bool:
        return self.raw.get("confidence_flags", {}).get("needs_clarification", False)

    @property
    def clarification_reason(self) -> Optional[str]:
        return self.raw.get("confidence_flags", {}).get("clarification_reason")


def _parse_with_llm(
    text: str,
    context: Optional[dict],
    api_key: str,
    model: str,
    provider_name: str,
    base_url: Optional[str] = None,
) -> ParsedIntent:
    if not api_key or api_key == "your-openai-api-key-here":
        raise ValueError(
            f"{provider_name.upper()}_API_KEY is not configured. "
            f"Set it in backend/.env or switch NLP_PROVIDER=local."
        )

    client_kwargs = {"api_key": api_key}
    if base_url:
        client_kwargs["base_url"] = base_url
    client = OpenAI(**client_kwargs)

    if context:
        user_message = (
            f"Previous partial request context:\n{json.dumps(context, indent=2)}\n\n"
            f"Customer's follow-up / clarification:\n{text}"
        )
    else:
        user_message = text

    try:
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_message},
            ],
            tools=[EXTRACTION_TOOL],
            tool_choice={"type": "function", "function": {"name": "extract_booking_intent"}},
            temperature=0,
            max_tokens=1000,
        )
    except Exception as e:
        raise RuntimeError(f"{provider_name} API call failed: {e}")

    message = response.choices[0].message
    tool_calls = getattr(message, "tool_calls", None)
    if not tool_calls:
        raise ValueError(f"{provider_name} model did not return a structured tool call.")

    raw_args = tool_calls[0].function.arguments
    try:
        raw_json = json.loads(raw_args)
    except json.JSONDecodeError as e:
        raise ValueError(f"{provider_name} model returned invalid JSON: {e}")

    return ParsedIntent(raw_json, provider=provider_name)


def parse_request(
    text: str,
    context: Optional[dict] = None,
    provider_override: Optional[str] = None,
) -> ParsedIntent:
    """
    Parse a natural language booking request using the configured NLP_PROVIDER.

    Supports:
      - "local"  (default): zero-cost deterministic parser
      - "gemini": Google Gemini API free tier drop-in
      - "openai": OpenAI API drop-in
    """
    provider = (provider_override or NLP_PROVIDER or "local").strip().lower()

    if provider == "local":
        raw = parse_locally(text, context=context)
        return ParsedIntent(raw, provider="local")

    if provider == "gemini":
        return _parse_with_llm(
            text=text,
            context=context,
            api_key=GEMINI_API_KEY,
            model=GEMINI_MODEL,
            provider_name="gemini",
            base_url=GEMINI_BASE_URL,
        )

    if provider == "openai":
        return _parse_with_llm(
            text=text,
            context=context,
            api_key=OPENAI_API_KEY,
            model=OPENAI_MODEL,
            provider_name="openai",
        )

    raise ValueError(f"Unsupported NLP_PROVIDER '{provider}'. Use 'local', 'gemini', or 'openai'.")
