"""
parse.py — POST /api/parse

Channel-agnostic NLP pipeline endpoint (serves Website & WhatsApp):
  raw text
     ↓
  nlp_parser.parse_request()   (local | gemini | openai via NLP_PROVIDER)
     ↓
  normalizer.normalize()       (pure Python — dates, budgets, schema validation)
     ↓
  completeness.check()         (missing required fields detection)
     ↓
  MatchEngine.match_with_fallback() (unless parse_only=True for the 'Got It' step)

Never returns API keys or internal secrets.
"""
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session
from database import get_db
from services.nlp_parser import parse_request
from services.normalizer import normalize
from services.completeness import check_completeness
from services.match_engine import MatchEngine
from services.pricing import build_whatsapp_url
from routers.requests import persist_request_and_matches

router = APIRouter()


class ParseRequest(BaseModel):
    text: str
    source: str = "website"
    context: Optional[dict] = None  # Previously parsed fields for clarification loops
    parse_only: bool = False        # If True, returns parsed intent + completeness without running Match yet


class ParseResponse(BaseModel):
    status: str  # parsed | matched | no_matches | clarification_needed | parse_error
    provider: str = "local"
    request_id: Optional[str] = None
    parsed: Optional[dict] = None
    parsed_so_far: Optional[dict] = None
    matches: Optional[list] = None
    relaxed_alternatives: Optional[list] = None
    clarification_prompt: Optional[str] = None
    missing_fields: Optional[list] = None
    suggestion: Optional[str] = None
    suggestion_code: Optional[str] = None
    fallback_action: str = "offer_concierge"
    whatsapp_url: Optional[str] = None
    message: Optional[str] = None


def _serialize_parsed(normalized_request) -> dict:
    return {
        "location": {
            "required": normalized_request.location.required,
            "preferred": normalized_request.location.preferred,
            "alternatives": normalized_request.location.alternatives,
            "flexibility": normalized_request.location.flexibility,
        },
        "bedrooms": normalized_request.property_requirements.bedrooms_requested,
        "bedroom_constraint": normalized_request.property_requirements.bedroom_constraint.value,
        "guests": normalized_request.property_requirements.guests,
        "property_type": normalized_request.property_requirements.property_type,
        "check_in": normalized_request.dates.check_in.isoformat() if normalized_request.dates.check_in else None,
        "check_out": normalized_request.dates.check_out.isoformat() if normalized_request.dates.check_out else None,
        "dates_flexible": normalized_request.dates.is_flexible,
        "dates_raw": normalized_request.dates.raw_input,
        "budget_max": normalized_request.budget.max_amount,
        "budget_period": normalized_request.budget.period.value,
        "required_amenities": normalized_request.features.required_amenities,
        "preferred_amenities": normalized_request.features.preferred_amenities,
        "required_utilities": normalized_request.features.required_utilities,
        "excluded_features": normalized_request.features.excluded_features,
        "experience_preferences": normalized_request.features.experience_preferences,
        "special_requests": normalized_request.special_requests,
        "needs_clarification": normalized_request.confidence_flags.needs_clarification,
        "clarification_reason": normalized_request.confidence_flags.clarification_reason,
    }


@router.post("/parse", response_model=ParseResponse)
def parse_and_match(body: ParseRequest, db: Session = Depends(get_db)):
    try:
        parsed_intent = parse_request(body.text, context=body.context)
        normalized_request = normalize(parsed_intent, source=body.source)
    except (ValueError, RuntimeError) as e:
        return ParseResponse(status="parse_error", message=str(e))

    parsed_dict = _serialize_parsed(normalized_request)
    completeness = check_completeness(normalized_request)

    wa_fallback = build_whatsapp_url(f"Hi Halston, here is what I'm looking for: {body.text}")

    # If the user asked for parse_only (for the "Got It" confirmation step),
    # return parsed intent + missing fields immediately without skipping confirmation.
    if body.parse_only:
        if normalized_request.confidence_flags.needs_clarification:
            return ParseResponse(
                status="clarification_needed",
                provider=parsed_intent.provider,
                parsed=parsed_dict,
                parsed_so_far=parsed_dict,
                missing_fields=completeness.missing_fields,
                clarification_prompt=normalized_request.confidence_flags.clarification_reason or completeness.clarification_prompt,
                whatsapp_url=wa_fallback,
            )
        return ParseResponse(
            status="parsed",
            provider=parsed_intent.provider,
            parsed=parsed_dict,
            missing_fields=completeness.missing_fields,
            clarification_prompt=completeness.clarification_prompt,
            whatsapp_url=wa_fallback,
        )

    # Full parse + match path
    if normalized_request.confidence_flags.needs_clarification or not completeness.is_complete:
        return ParseResponse(
            status="clarification_needed",
            provider=parsed_intent.provider,
            parsed=parsed_dict,
            parsed_so_far=parsed_dict,
            missing_fields=completeness.missing_fields,
            clarification_prompt=normalized_request.confidence_flags.clarification_reason or completeness.clarification_prompt,
            whatsapp_url=wa_fallback,
        )

    result = MatchEngine.match_with_fallback(db, normalized_request)
    req_id, wa_url = persist_request_and_matches(db, normalized_request, result, raw_prompt=body.text)

    return ParseResponse(
        status=result.status,
        provider=parsed_intent.provider,
        request_id=req_id,
        parsed=parsed_dict,
        matches=[m.model_dump() for m in result.matches],
        relaxed_alternatives=[m.model_dump() for m in result.relaxed_alternatives],
        suggestion=result.suggestion,
        suggestion_code=result.suggestion_code,
        fallback_action=result.fallback_action,
        whatsapp_url=wa_url,
    )
