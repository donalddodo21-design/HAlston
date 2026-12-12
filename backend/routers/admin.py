"""
admin.py — Internal Halston Admin & Agent Control Room API (/api/admin/*).

Covers all V1 Halston Team operations (halston_mvp_scope.md, halston_admin_verification.md,
halston_operational_workflow.md):
  - Overview KPIs & urgent queue
  - Reservations management (confirm/paid, complete, cancel + release availability blocks)
  - Customer Requests inbox (Match + Concierge, agent assignment, status lifecycle)
  - Properties & Verification Queue (audit trail logging + separate publish toggle;
    enforces "No verification -> no listing")
  - Availability Blocks management (add/remove maintenance & owner blackout blocks)
  - Agents roster & workload management
"""
import datetime
import secrets
from typing import List, Optional
from urllib.parse import quote
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from config import ADMIN_ACCESS_PIN
from database import get_db
from models import (
    Agent,
    AvailabilityBlock,
    AvailabilityReason,
    ListingStatus,
    Partner,
    PartnerStatus,
    PaymentStatus,
    Property,
    PropertyImage,
    PropertyVerification,
    Request,
    RequestMatch,
    RequestStatus,
    RequestType,
    Reservation,
    ReservationStatus,
    VerificationOutcome,
    VerificationStatus,
)

router = APIRouter()


def verify_admin(x_admin_key: Optional[str] = Header(default=None)):
    """Lightweight staff PIN gate so customer visitors cannot invoke internal mutations."""
    if not x_admin_key or x_admin_key.strip() != ADMIN_ACCESS_PIN:
        raise HTTPException(status_code=401, detail="Invalid or missing Halston staff access PIN.")
    return True


def _guest_wa_url(phone: str, message: str) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if digits.startswith("0") and len(digits) == 11:
        digits = "234" + digits[1:]
    return f"https://wa.me/{digits}?text={quote(message)}"


# ---------------------------------------------------------------------------
# Request / Mutation Payloads
# ---------------------------------------------------------------------------

class AdminLoginRequest(BaseModel):
    pin: str


class ReservationStatusUpdate(BaseModel):
    status: str  # pending | confirmed | completed | cancelled
    payment_status: Optional[str] = None  # pending | paid | failed | refunded


class RequestUpdatePayload(BaseModel):
    status: Optional[str] = None
    assigned_agent_id: Optional[str] = None


class PropertyVerifyPayload(BaseModel):
    agent_id: Optional[str] = None
    visit_date: str  # YYYY-MM-DD
    outcome: str  # approved | needs_revisit | rejected
    power_verified: bool = False
    wifi_speed_mbps: Optional[int] = None
    security_rating: Optional[int] = None
    general_notes: Optional[str] = None
    internal_flags: Optional[dict] = None
    publish_immediately: bool = False


class ListingStatusUpdate(BaseModel):
    listing_status: str  # draft | under_review | published | delisted


class AdminCreatePropertyPayload(BaseModel):
    title: str
    district: str
    address: str
    property_type: str = "apartment"
    bedrooms: int = 2
    bathrooms: float = 2.0
    max_guests: int = 4
    base_price_per_night: int
    weekend_price_per_night: Optional[int] = None
    min_stay_nights: int = 1
    has_247_power: bool = True
    has_wifi: bool = True
    has_parking: bool = True
    has_pool: bool = False
    has_water: bool = True
    power_setup_details: Optional[str] = None
    description: Optional[str] = None
    cover_image_url: Optional[str] = None
    partner_id: Optional[str] = None


class CreateAvailabilityBlockPayload(BaseModel):
    start_date: str  # YYYY-MM-DD
    end_date: str    # YYYY-MM-DD
    reason: str = "owner_blocked"  # owner_blocked | maintenance


class CreateAgentPayload(BaseModel):
    first_name: str
    last_name: str
    email: str
    role: str = "match_specialist"


# ---------------------------------------------------------------------------
# 1. Staff Auth Verification
# ---------------------------------------------------------------------------

@router.post("/admin/login")
def admin_login(body: AdminLoginRequest):
    if body.pin.strip() != ADMIN_ACCESS_PIN:
        raise HTTPException(status_code=401, detail="Incorrect staff PIN.")
    return {"authenticated": True, "role": "admin"}


# ---------------------------------------------------------------------------
# 2. Overview Dashboard KPIs
# ---------------------------------------------------------------------------

@router.get("/admin/overview", dependencies=[Depends(verify_admin)])
def get_admin_overview(db: Session = Depends(get_db)):
    today = datetime.date.today()

    all_props = db.query(Property).all()
    all_res = db.query(Reservation).all()
    all_reqs = db.query(Request).all()
    all_agents = db.query(Agent).filter(Agent.is_active == True).all()

    published_count = sum(
        1 for p in all_props
        if p.verification_status == VerificationStatus.approved and p.listing_status == ListingStatus.published
    )
    pending_verification = sum(
        1 for p in all_props
        if p.verification_status in (VerificationStatus.pending, VerificationStatus.action_required)
    )
    approved_unpublished = sum(
        1 for p in all_props
        if p.verification_status == VerificationStatus.approved and p.listing_status != ListingStatus.published
    )

    pending_bookings = [r for r in all_res if r.status == ReservationStatus.pending]
    confirmed_bookings = [r for r in all_res if r.status == ReservationStatus.confirmed]
    todays_checkins = sum(
        1 for r in all_res
        if r.status in (ReservationStatus.confirmed, ReservationStatus.pending) and r.check_in == today
    )
    todays_checkouts = sum(
        1 for r in all_res
        if r.status == ReservationStatus.confirmed and r.check_out == today
    )
    confirmed_revenue = int(
        sum(r.total_amount for r in all_res if r.status in (ReservationStatus.confirmed, ReservationStatus.completed))
    )
    pending_revenue = int(sum(r.total_amount for r in pending_bookings))

    open_requests = [
        req for req in all_reqs
        if req.status not in (RequestStatus.completed, RequestStatus.closed)
    ]
    unassigned_concierge = sum(
        1 for req in open_requests
        if req.type == RequestType.concierge and not req.assigned_agent_id
    )

    return {
        "kpis": {
            "active_properties": published_count,
            "total_properties": len(all_props),
            "pending_verification": pending_verification,
            "approved_unpublished": approved_unpublished,
            "total_reservations": len(all_res),
            "pending_reservations": len(pending_bookings),
            "confirmed_reservations": len(confirmed_bookings),
            "todays_checkins": todays_checkins,
            "todays_checkouts": todays_checkouts,
            "confirmed_revenue": confirmed_revenue,
            "pending_revenue": pending_revenue,
            "open_requests": len(open_requests),
            "unassigned_concierge": unassigned_concierge,
            "active_agents": len(all_agents),
        }
    }


# ---------------------------------------------------------------------------
# 3. Reservations Management
# ---------------------------------------------------------------------------

@router.get("/admin/reservations", dependencies=[Depends(verify_admin)])
def list_admin_reservations(
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(Reservation).order_by(Reservation.created_at.desc())
    if status and status != "all":
        try:
            q = q.filter(Reservation.status == ReservationStatus(status))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid reservation status filter.")

    rows = q.all()
    props_by_id = {p.id: p for p in db.query(Property).all()}

    items = []
    for r in rows:
        prop = props_by_id.get(r.property_id)
        prop_title = prop.title if prop else r.property_id
        district = prop.district if prop else "Abuja"
        wa_msg = (
            f"Hello {r.guest_name}, this is Halston Concierge regarding your booking "
            f"{r.reference_code} at {prop_title} ({r.check_in} to {r.check_out}, ₦{int(r.total_amount):,})."
        )
        items.append({
            "id": r.id,
            "reference_code": r.reference_code,
            "property_id": r.property_id,
            "property_title": prop_title,
            "district": district,
            "guest_name": r.guest_name,
            "guest_phone": r.guest_phone,
            "guest_email": r.guest_email,
            "check_in": r.check_in.isoformat(),
            "check_out": r.check_out.isoformat(),
            "guest_count": r.guest_count,
            "total_nights": r.total_nights,
            "nightly_rate_applied": int(r.nightly_rate_applied or 0),
            "total_amount": int(r.total_amount),
            "special_requests": r.special_requests,
            "status": r.status.value,
            "payment_status": r.payment_status.value,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "guest_whatsapp_url": _guest_wa_url(r.guest_phone, wa_msg),
        })

    return {"total": len(items), "reservations": items}


@router.patch("/admin/reservations/{reservation_id}/status", dependencies=[Depends(verify_admin)])
def update_reservation_status(
    reservation_id: str,
    body: ReservationStatusUpdate,
    db: Session = Depends(get_db),
):
    res = db.query(Reservation).filter(Reservation.id == reservation_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found.")

    try:
        new_status = ReservationStatus(body.status)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid status.")

    res.status = new_status

    if body.payment_status:
        try:
            res.payment_status = PaymentStatus(body.payment_status)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid payment_status.")
    elif new_status == ReservationStatus.confirmed:
        res.payment_status = PaymentStatus.paid

    # Operational integrity: cancelling releases the date block immediately!
    if new_status == ReservationStatus.cancelled:
        db.query(AvailabilityBlock).filter(
            AvailabilityBlock.reservation_id == res.id
        ).delete()
    elif new_status in (ReservationStatus.pending, ReservationStatus.confirmed):
        existing_block = db.query(AvailabilityBlock).filter(
            AvailabilityBlock.reservation_id == res.id
        ).first()
        if not existing_block:
            db.add(
                AvailabilityBlock(
                    property_id=res.property_id,
                    start_date=res.check_in,
                    end_date=res.check_out,
                    reason=AvailabilityReason.reservation,
                    reservation_id=res.id,
                )
            )

    db.commit()
    db.refresh(res)
    return {
        "id": res.id,
        "reference_code": res.reference_code,
        "status": res.status.value,
        "payment_status": res.payment_status.value,
    }


# ---------------------------------------------------------------------------
# 4. Customer Requests Inbox (Match + Concierge) & Agent Assignment
# ---------------------------------------------------------------------------

@router.get("/admin/requests", dependencies=[Depends(verify_admin)])
def list_admin_requests(
    req_type: Optional[str] = Query(None, alias="type"),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    q = db.query(Request).order_by(Request.created_at.desc())
    if req_type and req_type != "all":
        try:
            q = q.filter(Request.type == RequestType(req_type))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid request type.")
    if status and status != "all":
        try:
            q = q.filter(Request.status == RequestStatus(status))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid request status.")

    rows = q.all()
    agents_by_id = {a.id: f"{a.first_name} {a.last_name}" for a in db.query(Agent).all()}
    match_counts: dict[str, int] = {}
    for rm in db.query(RequestMatch).all():
        match_counts[rm.request_id] = match_counts.get(rm.request_id, 0) + 1

    items = []
    for req in rows:
        wa_url = None
        if req.guest_phone:
            wa_url = _guest_wa_url(
                req.guest_phone,
                f"Hello {req.guest_name or 'there'}, this is Halston Concierge following up on your stay request {req.reference_code or ''}.",
            )
        items.append({
            "id": req.id,
            "reference_code": req.reference_code or req.id[:8].upper(),
            "type": req.type.value,
            "channel": req.channel.value,
            "status": req.status.value,
            "guest_name": req.guest_name,
            "guest_phone": req.guest_phone,
            "guest_email": req.guest_email,
            "desired_district": req.desired_district,
            "check_in": req.check_in.isoformat() if req.check_in else None,
            "check_out": req.check_out.isoformat() if req.check_out else None,
            "guest_count": req.guest_count,
            "min_bedrooms": req.min_bedrooms,
            "max_budget_per_night": int(req.max_budget_per_night) if req.max_budget_per_night else None,
            "preferences": req.preferences or [],
            "raw_prompt": req.raw_prompt,
            "matched_count": match_counts.get(req.id, 0),
            "assigned_agent_id": req.assigned_agent_id,
            "assigned_agent_name": agents_by_id.get(req.assigned_agent_id) if req.assigned_agent_id else None,
            "created_at": req.created_at.isoformat() if req.created_at else None,
            "guest_whatsapp_url": wa_url,
        })

    return {"total": len(items), "requests": items}


@router.patch("/admin/requests/{request_id}", dependencies=[Depends(verify_admin)])
def update_admin_request(
    request_id: str,
    body: RequestUpdatePayload,
    db: Session = Depends(get_db),
):
    req = db.query(Request).filter(Request.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Customer request not found.")

    if body.assigned_agent_id is not None:
        if body.assigned_agent_id == "":
            req.assigned_agent_id = None
        else:
            agent = db.query(Agent).filter(Agent.id == body.assigned_agent_id).first()
            if not agent:
                raise HTTPException(status_code=404, detail="Agent not found.")
            req.assigned_agent_id = agent.id
            if req.status == RequestStatus.new:
                req.status = RequestStatus.assigned

    if body.status is not None:
        try:
            req.status = RequestStatus(body.status)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid request status.")

    db.commit()
    db.refresh(req)
    return {
        "id": req.id,
        "status": req.status.value,
        "assigned_agent_id": req.assigned_agent_id,
    }


# ---------------------------------------------------------------------------
# 5. Properties & Verification Queue (halston_admin_verification.md)
# ---------------------------------------------------------------------------

@router.get("/admin/properties", dependencies=[Depends(verify_admin)])
def list_admin_properties(
    filter_mode: str = Query("all", description="all | pending | approved_unpublished | published"),
    db: Session = Depends(get_db),
):
    props = db.query(Property).order_by(Property.created_at.desc()).all()
    partners_by_id = {pt.id: pt for pt in db.query(Partner).all()}
    agents_by_id = {a.id: f"{a.first_name} {a.last_name}" for a in db.query(Agent).all()}
    verifications_by_prop: dict[str, list[PropertyVerification]] = {}
    for v in db.query(PropertyVerification).order_by(PropertyVerification.visit_date.desc()).all():
        verifications_by_prop.setdefault(v.property_id, []).append(v)

    items = []
    for p in props:
        if filter_mode == "pending" and p.verification_status not in (
            VerificationStatus.pending,
            VerificationStatus.action_required,
        ):
            continue
        if filter_mode == "approved_unpublished" and not (
            p.verification_status == VerificationStatus.approved
            and p.listing_status != ListingStatus.published
        ):
            continue
        if filter_mode == "published" and not (
            p.verification_status == VerificationStatus.approved
            and p.listing_status == ListingStatus.published
        ):
            continue

        partner = partners_by_id.get(p.partner_id) if p.partner_id else None
        vers = verifications_by_prop.get(p.id, [])
        latest = vers[0] if vers else None
        cover_url = None
        if p.images:
            sorted_imgs = sorted(p.images, key=lambda i: (not i.is_cover, i.sort_order or 0))
            cover_url = sorted_imgs[0].url

        items.append({
            "id": p.id,
            "title": p.title,
            "district": p.district,
            "address": p.address,
            "property_type": p.property_type,
            "bedrooms": p.bedrooms,
            "bathrooms": float(p.bathrooms),
            "max_guests": p.max_guests,
            "base_price_per_night": int(p.base_price_per_night),
            "weekend_price_per_night": int(p.weekend_price_per_night) if p.weekend_price_per_night else None,
            "min_stay_nights": p.min_stay_nights or 1,
            "has_247_power": bool(p.has_247_power),
            "has_wifi": bool(p.has_wifi),
            "has_pool": bool(p.has_pool),
            "has_parking": bool(p.has_parking),
            "has_water": bool(p.has_water),
            "power_setup_details": p.power_setup_details,
            "description": p.description,
            "verification_status": p.verification_status.value,
            "listing_status": p.listing_status.value,
            "cover_image_url": cover_url,
            "images": [i.url for i in p.images],
            "partner": {
                "id": partner.id,
                "name": partner.primary_contact_name,
                "company": partner.company_name,
                "email": partner.email,
                "phone": partner.phone_number,
                "status": partner.status.value,
            } if partner else None,
            "verification_count": len(vers),
            "latest_verification": {
                "id": latest.id,
                "visit_date": latest.visit_date.isoformat(),
                "agent_id": latest.agent_id,
                "agent_name": agents_by_id.get(latest.agent_id) if latest.agent_id else "Halston Inspector",
                "outcome": latest.outcome.value,
                "power_verified": bool(latest.power_verified),
                "wifi_speed_mbps": latest.wifi_speed_mbps,
                "security_rating": latest.security_rating,
                "general_notes": latest.general_notes,
            } if latest else None,
            "blocked_count": len(p.availability),
        })

    return {"total": len(items), "properties": items}


@router.post("/admin/properties", dependencies=[Depends(verify_admin)], status_code=201)
def create_admin_property(body: AdminCreatePropertyPayload, db: Session = Depends(get_db)):
    prop = Property(
        partner_id=body.partner_id,
        title=body.title.strip(),
        district=body.district.strip(),
        address=body.address.strip(),
        property_type=body.property_type.strip().lower(),
        bedrooms=body.bedrooms,
        bathrooms=body.bathrooms,
        max_guests=body.max_guests,
        base_price_per_night=body.base_price_per_night,
        weekend_price_per_night=body.weekend_price_per_night or body.base_price_per_night,
        min_stay_nights=body.min_stay_nights,
        has_247_power=body.has_247_power,
        has_wifi=body.has_wifi,
        has_parking=body.has_parking,
        has_pool=body.has_pool,
        has_water=body.has_water,
        power_setup_details=body.power_setup_details or "Backup power pending verification",
        description=body.description or f"Curated {body.bedrooms}-bedroom residence in {body.district}, Abuja.",
        house_rules=["No smoking indoors", "No parties or events"],
        check_in_time=datetime.time(14, 0),
        check_out_time=datetime.time(12, 0),
        check_in_method="host_assisted",
        verification_status=VerificationStatus.pending,
        listing_status=ListingStatus.draft,
    )
    db.add(prop)
    db.flush()

    if body.cover_image_url and body.cover_image_url.strip():
        db.add(
            PropertyImage(
                property_id=prop.id,
                url=body.cover_image_url.strip(),
                is_cover=True,
                sort_order=1,
            )
        )

    db.commit()
    db.refresh(prop)
    return {
        "id": prop.id,
        "title": prop.title,
        "verification_status": prop.verification_status.value,
        "listing_status": prop.listing_status.value,
    }


@router.post("/admin/properties/{property_id}/verify", dependencies=[Depends(verify_admin)])
def verify_property_audit(
    property_id: str,
    body: PropertyVerifyPayload,
    db: Session = Depends(get_db),
):
    """
    Implements halston_admin_verification.md Section 4:
      1. INSERT into property_verifications audit trail
      2. Update properties.verification_status based on outcome
      3. Separately set listing_status='published' ONLY if outcome=='approved' and publish_immediately==True
    """
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")

    try:
        visit_dt = datetime.date.fromisoformat(body.visit_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="visit_date must be YYYY-MM-DD.")

    try:
        outcome = VerificationOutcome(body.outcome)
    except ValueError:
        raise HTTPException(status_code=400, detail="outcome must be approved, needs_revisit, or rejected.")

    audit = PropertyVerification(
        property_id=prop.id,
        agent_id=body.agent_id or None,
        visit_date=visit_dt,
        outcome=outcome,
        power_verified=body.power_verified,
        wifi_speed_mbps=body.wifi_speed_mbps,
        security_rating=body.security_rating,
        general_notes=body.general_notes,
        internal_flags=body.internal_flags or {},
    )
    db.add(audit)

    if outcome == VerificationOutcome.approved:
        prop.verification_status = VerificationStatus.approved
        # Also activate partner if still pending
        if prop.partner_id:
            partner = db.query(Partner).filter(Partner.id == prop.partner_id).first()
            if partner and partner.status == PartnerStatus.pending:
                partner.status = PartnerStatus.active
        if body.publish_immediately:
            prop.listing_status = ListingStatus.published
        elif prop.listing_status == ListingStatus.draft:
            prop.listing_status = ListingStatus.under_review
    elif outcome == VerificationOutcome.needs_revisit:
        prop.verification_status = VerificationStatus.action_required
        if prop.listing_status == ListingStatus.published:
            prop.listing_status = ListingStatus.under_review
    else:
        prop.verification_status = VerificationStatus.suspended
        prop.listing_status = ListingStatus.delisted

    db.commit()
    db.refresh(prop)
    return {
        "verification_id": audit.id,
        "property_id": prop.id,
        "verification_status": prop.verification_status.value,
        "listing_status": prop.listing_status.value,
    }


@router.patch("/admin/properties/{property_id}/listing-status", dependencies=[Depends(verify_admin)])
def update_listing_status(
    property_id: str,
    body: ListingStatusUpdate,
    db: Session = Depends(get_db),
):
    """Separate publish/unpublish control — strictly enforces No verification -> no listing."""
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")

    try:
        new_listing = ListingStatus(body.listing_status)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid listing_status.")

    if new_listing == ListingStatus.published and prop.verification_status != VerificationStatus.approved:
        raise HTTPException(
            status_code=400,
            detail="Cannot publish an unverified property. Complete and approve a verification audit first.",
        )

    prop.listing_status = new_listing
    db.commit()
    db.refresh(prop)
    return {
        "property_id": prop.id,
        "verification_status": prop.verification_status.value,
        "listing_status": prop.listing_status.value,
    }


# ---------------------------------------------------------------------------
# 6. Availability Blocks Management
# ---------------------------------------------------------------------------

@router.get("/admin/properties/{property_id}/availability", dependencies=[Depends(verify_admin)])
def list_property_blocks(property_id: str, db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")

    blocks = (
        db.query(AvailabilityBlock)
        .filter(AvailabilityBlock.property_id == property_id)
        .order_by(AvailabilityBlock.start_date.asc())
        .all()
    )

    res_by_id = {
        r.id: r.reference_code
        for r in db.query(Reservation).filter(Reservation.property_id == property_id).all()
    }

    return {
        "property_id": property_id,
        "property_title": prop.title,
        "blocks": [
            {
                "id": b.id,
                "start_date": b.start_date.isoformat(),
                "end_date": b.end_date.isoformat(),
                "reason": b.reason.value,
                "reservation_id": b.reservation_id,
                "reservation_ref": res_by_id.get(b.reservation_id) if b.reservation_id else None,
            }
            for b in blocks
        ],
    }


@router.post("/admin/properties/{property_id}/availability", dependencies=[Depends(verify_admin)], status_code=201)
def create_property_block(
    property_id: str,
    body: CreateAvailabilityBlockPayload,
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found.")

    try:
        start_dt = datetime.date.fromisoformat(body.start_date)
        end_dt = datetime.date.fromisoformat(body.end_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Dates must be YYYY-MM-DD.")

    if end_dt <= start_dt:
        raise HTTPException(status_code=400, detail="end_date must be after start_date.")

    try:
        reason = AvailabilityReason(body.reason)
    except ValueError:
        raise HTTPException(status_code=400, detail="reason must be owner_blocked or maintenance.")

    block = AvailabilityBlock(
        property_id=property_id,
        start_date=start_dt,
        end_date=end_dt,
        reason=reason,
    )
    db.add(block)
    db.commit()
    db.refresh(block)
    return {
        "id": block.id,
        "start_date": block.start_date.isoformat(),
        "end_date": block.end_date.isoformat(),
        "reason": block.reason.value,
    }


@router.delete("/admin/availability/{block_id}", dependencies=[Depends(verify_admin)])
def delete_availability_block(block_id: str, db: Session = Depends(get_db)):
    block = db.query(AvailabilityBlock).filter(AvailabilityBlock.id == block_id).first()
    if not block:
        raise HTTPException(status_code=404, detail="Availability block not found.")
    if block.reservation_id:
        raise HTTPException(
            status_code=400,
            detail="This block belongs to an active reservation. Cancel the reservation to release its dates.",
        )
    db.delete(block)
    db.commit()
    return {"deleted": True, "id": block_id}


# ---------------------------------------------------------------------------
# 7. Agents Roster & Workload
# ---------------------------------------------------------------------------

@router.get("/admin/agents", dependencies=[Depends(verify_admin)])
def list_agents(db: Session = Depends(get_db)):
    agents = db.query(Agent).order_by(Agent.created_at.asc()).all()
    open_reqs = (
        db.query(Request)
        .filter(Request.status.notin_([RequestStatus.completed, RequestStatus.closed]))
        .all()
    )
    workload: dict[str, int] = {}
    for req in open_reqs:
        if req.assigned_agent_id:
            workload[req.assigned_agent_id] = workload.get(req.assigned_agent_id, 0) + 1

    return {
        "agents": [
            {
                "id": a.id,
                "first_name": a.first_name,
                "last_name": a.last_name,
                "full_name": f"{a.first_name} {a.last_name}",
                "email": a.email,
                "role": a.role,
                "is_active": bool(a.is_active),
                "open_assigned_requests": workload.get(a.id, 0),
            }
            for a in agents
        ]
    }


@router.post("/admin/agents", dependencies=[Depends(verify_admin)], status_code=201)
def create_agent(body: CreateAgentPayload, db: Session = Depends(get_db)):
    existing = db.query(Agent).filter(Agent.email == body.email.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An agent with that email already exists.")

    agent = Agent(
        first_name=body.first_name.strip(),
        last_name=body.last_name.strip(),
        email=body.email.strip().lower(),
        role=body.role.strip() or "match_specialist",
        is_active=True,
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return {
        "id": agent.id,
        "full_name": f"{agent.first_name} {agent.last_name}",
        "email": agent.email,
        "role": agent.role,
    }
