"""
partners.py — POST /api/partners/submit

Allows property owners and managers to submit a residence to the Halston Network.
Strictly enforces Halston's verification workflow:
  - Partner starts as status='pending'
  - Property starts as verification_status='pending' AND listing_status='draft'
  - Never auto-published until Halston completes physical verification and separate admin approval.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import (
    Partner,
    Property,
    PartnerStatus,
    VerificationStatus,
    ListingStatus,
)
from schemas.api import PartnerSubmitRequest, PartnerSubmitResponse
from services.pricing import build_whatsapp_url

router = APIRouter()


@router.post("/partners/submit", response_model=PartnerSubmitResponse, status_code=201)
def submit_partner_property(payload: PartnerSubmitRequest, db: Session = Depends(get_db)):
    if not payload.owner_name.strip() or not payload.email.strip() or not payload.phone.strip():
        raise HTTPException(status_code=400, detail="Contact name, email, and phone number are required.")

    # Reuse existing partner by email or create a pending partner record
    partner = db.query(Partner).filter(Partner.email == payload.email.strip().lower()).first()
    if not partner:
        partner = Partner(
            company_name=payload.company_name.strip() if payload.company_name else None,
            primary_contact_name=payload.owner_name.strip(),
            email=payload.email.strip().lower(),
            phone_number=payload.phone.strip(),
            status=PartnerStatus.pending,
        )
        db.add(partner)
        db.flush()

    prop = Property(
        partner_id=partner.id,
        title=payload.property_title.strip(),
        description=payload.notes.strip() if payload.notes else "Submitted by property partner — awaiting Halston verification.",
        property_type=payload.property_type.strip().lower(),
        district=payload.district.strip(),
        address=payload.address.strip(),
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        max_guests=payload.max_guests,
        base_price_per_night=payload.nightly_price,
        has_247_power=payload.has_247_power,
        has_wifi=payload.has_wifi,
        has_pool=payload.has_pool,
        has_parking=payload.has_parking,
        has_water=payload.has_water,
        power_setup_details=payload.power_setup_details,
        verification_status=VerificationStatus.pending,
        listing_status=ListingStatus.draft,
    )
    db.add(prop)
    db.commit()
    db.refresh(prop)

    wa_msg = (
        f"Hi Halston Partner Team, I just submitted my property '{prop.title}' "
        f"({prop.bedrooms}BR in {prop.district}, ₦{int(prop.base_price_per_night):,}/night) "
        f"for verification. Contact: {partner.primary_contact_name}."
    )

    return PartnerSubmitResponse(
        partner_id=partner.id,
        property_id=prop.id,
        verification_status=prop.verification_status.value,
        listing_status=prop.listing_status.value,
        message="Thank you. Your residence has been logged for Halston's physical verification team. Only verified residences are published.",
        whatsapp_url=build_whatsapp_url(wa_msg),
    )
