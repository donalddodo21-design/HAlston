"""
reservations.py — Guest-first Reservation persistence & lookup.

  - POST /api/reservations                 (Re-verifies availability, calculates authoritative total,
                                            generates unique HAL-XXXXXX code, creates reservation +
                                            availability_block atomically, returns 409 on conflict)
  - GET  /api/reservations/{reference_code} (Guest booking lookup — no login required)
"""
import secrets
import string
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from database import get_db
from models import (
    Property,
    Reservation,
    AvailabilityBlock,
    ListingStatus,
    VerificationStatus,
    ReservationStatus,
    PaymentStatus,
    AvailabilityReason,
)
from schemas.api import ReservationRequest, ReservationResponse
from services.pricing import check_availability, calculate_stay_pricing, build_whatsapp_url

router = APIRouter()

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # Avoid ambiguous 0/O/1/I


def _generate_unique_ref(db: Session) -> str:
    for _ in range(10):
        suffix = "".join(secrets.choice(ALPHABET) for _ in range(6))
        code = f"HAL-{suffix}"
        if not db.query(Reservation).filter(Reservation.reference_code == code).first():
            return code
    raise RuntimeError("Could not generate unique reservation reference code.")


@router.post("/reservations", response_model=ReservationResponse, status_code=201)
def create_reservation(payload: ReservationRequest, db: Session = Depends(get_db)):
    prop = (
        db.query(Property)
        .filter(
            Property.id == payload.property_id,
            Property.verification_status == VerificationStatus.approved,
            Property.listing_status == ListingStatus.published,
        )
        .first()
    )
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found or not published.")

    guest_name = (payload.guest.name if payload.guest else payload.guest_name or "").strip()
    guest_phone = (payload.guest.phone if payload.guest else payload.guest_phone or "").strip()
    guest_email = (payload.guest.email if payload.guest else payload.guest_email)

    if not guest_name or not guest_phone:
        raise HTTPException(status_code=400, detail="Guest name and phone number are required.")

    try:
        ci = date.fromisoformat(payload.check_in)
        co = date.fromisoformat(payload.check_out)
    except ValueError:
        raise HTTPException(status_code=400, detail="check_in and check_out must be YYYY-MM-DD.")

    # Server-side re-check of availability & capacity (dates can go stale between Match and Reserve)
    is_avail, reason = check_availability(prop, ci, co, guest_count=payload.guest_count)
    if not is_avail:
        return JSONResponse(
            status_code=409,
            content={
                "error": "dates_unavailable",
                "message": reason or "These dates were just booked by another guest.",
            },
        )

    # Server-side authoritative pricing (never trusts client-calculated total)
    pricing = calculate_stay_pricing(prop, ci, co)
    ref_code = _generate_unique_ref(db)

    reservation = Reservation(
        reference_code=ref_code,
        property_id=prop.id,
        guest_name=guest_name,
        guest_phone=guest_phone,
        guest_email=guest_email,
        check_in=ci,
        check_out=co,
        guest_count=payload.guest_count,
        special_requests=payload.special_requests,
        nightly_rate_applied=pricing["nightly_price"],
        total_nights=pricing["total_nights"],
        cleaning_fee_applied=pricing["cleaning_fee"],
        total_amount=pricing["total_amount"],
        status=ReservationStatus.pending,
        payment_status=PaymentStatus.pending,
        originating_request_id=payload.request_id,
    )
    db.add(reservation)
    db.flush()

    # Atomically block those dates so nobody else can double-book
    block = AvailabilityBlock(
        property_id=prop.id,
        start_date=ci,
        end_date=co,
        reason=AvailabilityReason.reservation,
        reservation_id=reservation.id,
    )
    db.add(block)
    db.commit()
    db.refresh(reservation)

    wa_msg = (
        f"Hi Halston, I just reserved {prop.title} ({prop.district}) "
        f"from {payload.check_in} to {payload.check_out} for {payload.guest_count} guest(s). "
        f"Booking Reference: {ref_code}. Total: ₦{pricing['total_amount']:,}. "
        f"Please share payment & check-in details."
    )

    return ReservationResponse(
        reservation_id=reservation.id,
        reference_code=ref_code,
        status=reservation.status.value,
        property_id=prop.id,
        property_title=prop.title,
        district=prop.district,
        check_in=ci.isoformat(),
        check_out=co.isoformat(),
        guest_count=reservation.guest_count,
        guest_name=reservation.guest_name,
        guest_phone=reservation.guest_phone,
        nightly_rate_applied=int(reservation.nightly_rate_applied),
        cleaning_fee_applied=int(reservation.cleaning_fee_applied or 0),
        total_nights=reservation.total_nights,
        total_amount=int(reservation.total_amount),
        message="Reservation received — our concierge will confirm shortly via WhatsApp.",
        whatsapp_url=build_whatsapp_url(wa_msg),
    )


@router.get("/reservations/{reference_code}", response_model=ReservationResponse)
def lookup_reservation(reference_code: str, db: Session = Depends(get_db)):
    """Guest reservation lookup by HAL-XXXXXX reference code."""
    code = reference_code.strip().upper()
    res = db.query(Reservation).filter(Reservation.reference_code == code).first()
    if not res:
        raise HTTPException(status_code=404, detail="No reservation found with that reference code.")

    prop = db.query(Property).filter(Property.id == res.property_id).first()
    prop_title = prop.title if prop else "Halston Verified Residence"
    district = prop.district if prop else "Abuja"

    wa_msg = f"Hi Halston, I need assistance with my reservation {res.reference_code} ({prop_title})."

    return ReservationResponse(
        reservation_id=res.id,
        reference_code=res.reference_code,
        status=res.status.value,
        property_id=res.property_id,
        property_title=prop_title,
        district=district,
        check_in=res.check_in.isoformat(),
        check_out=res.check_out.isoformat(),
        guest_count=res.guest_count,
        guest_name=res.guest_name,
        guest_phone=res.guest_phone,
        nightly_rate_applied=int(res.nightly_rate_applied),
        cleaning_fee_applied=int(res.cleaning_fee_applied or 0),
        total_nights=res.total_nights,
        total_amount=int(res.total_amount),
        message=(
            "Reservation confirmed."
            if res.status == ReservationStatus.confirmed
            else "Pending payment verification — our concierge is ready to assist on WhatsApp."
        ),
        whatsapp_url=build_whatsapp_url(wa_msg),
    )
