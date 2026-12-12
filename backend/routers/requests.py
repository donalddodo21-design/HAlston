"""
requests.py — POST /api/requests

Accepts a structured NLPRequestSchema (from the Match Wizard or after the user
confirms/edits chips on the 'Got It' screen), persists the request + match results
to SQLite for measurement and WhatsApp handoff, and returns ranked matches plus
controlled-relaxation alternatives when 0 exact matches exist.
"""
import secrets
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import Request, RequestMatch, RequestType, RequestChannel, RequestStatus
from schemas.nlp import NLPRequestSchema
from schemas.api import MatchResponse
from services.match_engine import MatchEngine
from services.pricing import build_whatsapp_url

router = APIRouter()

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _make_req_code() -> str:
    return "REQ-" + "".join(secrets.choice(ALPHABET) for _ in range(5))


def persist_request_and_matches(
    db: Session,
    req_schema: NLPRequestSchema,
    result,
    raw_prompt: str = "",
) -> tuple[str, str]:
    """Persist Request + RequestMatch rows and return (request_id, whatsapp_url)."""
    ref_code = _make_req_code()
    primary_district = (
        (req_schema.location.preferred or req_schema.location.required or [None])[0]
    )
    all_prefs = list(
        dict.fromkeys(
            req_schema.features.required_amenities
            + req_schema.features.preferred_amenities
            + req_schema.features.required_utilities
            + req_schema.features.experience_preferences
        )
    )

    channel = (
        RequestChannel.whatsapp
        if str(req_schema.source.value) == "whatsapp"
        else RequestChannel.website
    )

    db_req = Request(
        reference_code=ref_code,
        type=RequestType.match,
        channel=channel,
        desired_district=primary_district,
        check_in=req_schema.dates.check_in,
        check_out=req_schema.dates.check_out,
        guest_count=req_schema.property_requirements.guests,
        min_bedrooms=req_schema.property_requirements.bedrooms_requested,
        max_budget_per_night=req_schema.budget.max_amount,
        preferences=all_prefs,
        parsed_payload=req_schema.model_dump(mode="json"),
        raw_prompt=raw_prompt or req_schema.dates.raw_input or None,
        status=RequestStatus.matched if result.matches else RequestStatus.new,
    )
    db.add(db_req)
    db.flush()

    for m in (result.matches or result.relaxed_alternatives):
        db.add(
            RequestMatch(
                request_id=db_req.id,
                property_id=m.property_id,
                match_score=float(m.score or 0),
                category=m.category,
                amenities_matched=m.amenities_matched,
                amenities_missing=m.amenities_missing,
                match_reasons=m.match_reasons,
                tradeoffs=m.tradeoffs,
            )
        )

    db.commit()
    db.refresh(db_req)

    # Build context-preserving WhatsApp handoff message
    parts = [f"Hi Halston, I need help finding a stay [{ref_code}]."]
    if primary_district:
        parts.append(f"Area: {primary_district}")
    if req_schema.property_requirements.bedrooms_requested:
        parts.append(f"Bedrooms: {req_schema.property_requirements.bedrooms_requested}")
    if req_schema.property_requirements.guests:
        parts.append(f"Guests: {req_schema.property_requirements.guests}")
    if req_schema.dates.check_in and req_schema.dates.check_out:
        parts.append(f"Dates: {req_schema.dates.check_in} to {req_schema.dates.check_out}")
    if req_schema.budget.max_amount:
        parts.append(f"Max budget: ₦{req_schema.budget.max_amount:,}/night")
    if all_prefs:
        parts.append(f"Preferences: {', '.join(all_prefs)}")
    if req_schema.special_requests:
        parts.append(f"Notes: {req_schema.special_requests}")

    wa_url = build_whatsapp_url(" | ".join(parts))
    return db_req.id, wa_url


@router.post("/requests", response_model=MatchResponse, status_code=201)
def process_request(request: NLPRequestSchema, db: Session = Depends(get_db)):
    result = MatchEngine.match_with_fallback(db, request)
    req_id, wa_url = persist_request_and_matches(db, request, result)

    return MatchResponse(
        request_id=req_id,
        status=result.status,
        suggestion=result.suggestion,
        suggestion_code=result.suggestion_code,
        fallback_action=result.fallback_action,
        matches=result.matches,
        relaxed_alternatives=result.relaxed_alternatives,
        whatsapp_url=wa_url,
    )
