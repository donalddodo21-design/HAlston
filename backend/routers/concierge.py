"""
concierge.py — POST /api/concierge

Captures human-assisted Concierge requests (special needs, wedding blocks,
accessibility, executive stays, or escalations from Zero Matches) into the
unified `requests` table and generates a context-preserving WhatsApp handoff link.
"""
import secrets
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Request, RequestType, RequestChannel, RequestStatus
from schemas.api import ConciergeRequest, ConciergeResponse
from services.pricing import build_whatsapp_url

router = APIRouter()

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _make_concierge_ref(db: Session) -> str:
    for _ in range(10):
        code = "CON-" + "".join(secrets.choice(ALPHABET) for _ in range(5))
        if not db.query(Request).filter(Request.reference_code == code).first():
            return code
    return "CON-" + "".join(secrets.choice(ALPHABET) for _ in range(6))


@router.post("/concierge", response_model=ConciergeResponse, status_code=201)
def submit_concierge_request(payload: ConciergeRequest, db: Session = Depends(get_db)):
    if not payload.name.strip() or not payload.phone.strip() or not payload.message.strip():
        raise HTTPException(status_code=400, detail="Name, phone number, and request details are required.")

    ci = None
    co = None
    if payload.check_in:
        try:
            ci = date.fromisoformat(payload.check_in)
        except ValueError:
            pass
    if payload.check_out:
        try:
            co = date.fromisoformat(payload.check_out)
        except ValueError:
            pass

    ref_code = _make_concierge_ref(db)
    db_req = Request(
        reference_code=ref_code,
        guest_name=payload.name.strip(),
        guest_phone=payload.phone.strip(),
        guest_email=payload.email.strip() if payload.email else None,
        type=RequestType.concierge,
        channel=RequestChannel.website,
        desired_district=payload.desired_district,
        check_in=ci,
        check_out=co,
        guest_count=payload.guest_count,
        min_bedrooms=payload.bedrooms,
        max_budget_per_night=payload.max_budget,
        raw_prompt=payload.message.strip(),
        parsed_payload=payload.model_dump(mode="json"),
        status=RequestStatus.new,
    )
    db.add(db_req)
    db.commit()
    db.refresh(db_req)

    wa_parts = [f"Hi Halston Concierge, I just submitted request [{ref_code}].", f"Name: {payload.name.strip()}"]
    if payload.desired_district:
        wa_parts.append(f"Area: {payload.desired_district}")
    if payload.check_in and payload.check_out:
        wa_parts.append(f"Dates: {payload.check_in} to {payload.check_out}")
    if payload.guest_count:
        wa_parts.append(f"Guests: {payload.guest_count}")
    if payload.max_budget:
        wa_parts.append(f"Budget: ₦{payload.max_budget:,}/night")
    wa_parts.append(f"Request: {payload.message.strip()}")

    return ConciergeResponse(
        request_id=db_req.id,
        reference_code=ref_code,
        status="received",
        message="We've received your request. A Halston specialist is reviewing it and will get back to you shortly with curated options.",
        whatsapp_url=build_whatsapp_url(" | ".join(wa_parts)),
    )
