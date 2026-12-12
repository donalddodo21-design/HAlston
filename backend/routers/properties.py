"""
properties.py — Public customer-facing Property endpoints:
  - GET /api/properties                       (Halston Discover with filters & sorting)
  - GET /api/properties/{property_id}         (Property Details per contract)
  - GET /api/properties/{property_id}/availability (Authoritative availability & pricing)

Security & Publishing Rule:
  ONLY properties with verification_status='approved' AND listing_status='published'
  are ever returned. Partner contacts, payout details, and internal verification notes
  are never exposed.
"""
from datetime import date
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from models import (
    Property,
    PropertyVerification,
    RequestMatch,
    ListingStatus,
    VerificationStatus,
    VerificationOutcome,
)
from schemas.api import (
    PropertyListResponse,
    PropertySummary,
    PropertyDetailsResponse,
    PropertyImageOut,
    LocationDetails,
    UtilityDetails,
    PricingDetails,
    CheckInDetails,
    CheckOutDetails,
    VerificationDetails,
    RatingDetails,
    MatchContext,
    AvailabilityResponse,
)
from services.pricing import (
    check_availability,
    calculate_stay_pricing,
    extract_property_amenities,
)

router = APIRouter()

PLACEHOLDER_IMAGE = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&auto=format&fit=crop"


def _sorted_images(prop: Property) -> list[PropertyImageOut]:
    if not prop.images:
        return [PropertyImageOut(url=PLACEHOLDER_IMAGE, is_cover=True, sort_order=1)]
    imgs = sorted(prop.images, key=lambda i: (not i.is_cover, i.sort_order or 0))
    return [
        PropertyImageOut(url=i.url, is_cover=bool(i.is_cover), sort_order=i.sort_order or idx + 1)
        for idx, i in enumerate(imgs)
    ]


@router.get("/properties", response_model=PropertyListResponse)
def list_properties(
    district: Optional[str] = Query(None),
    bedrooms: Optional[int] = Query(None),
    guests: Optional[int] = Query(None),
    max_price: Optional[int] = Query(None),
    amenities: Optional[str] = Query(None, description="Comma-separated amenity tags"),
    q: Optional[str] = Query(None, description="Optional keyword search"),
    sort: str = Query("recommended", description="recommended | price_asc | price_desc | rating"),
    db: Session = Depends(get_db),
):
    """Halston Discover — browse verified, published stays with clean filtering."""
    all_published = (
        db.query(Property)
        .filter(
            Property.verification_status == VerificationStatus.approved,
            Property.listing_status == ListingStatus.published,
        )
        .all()
    )

    available_districts = sorted({p.district for p in all_published})
    requested_amenities = [
        a.strip().lower() for a in (amenities or "").split(",") if a.strip()
    ]
    keyword = (q or "").strip().lower()

    filtered: list[Property] = []
    for p in all_published:
        if district and district.strip().lower() != "all":
            if p.district.strip().lower() != district.strip().lower():
                continue
        if bedrooms is not None:
            if bedrooms >= 4:
                if p.bedrooms < 4:
                    continue
            elif p.bedrooms != bedrooms:
                continue
        if guests is not None and p.max_guests < guests:
            continue
        if max_price is not None and p.base_price_per_night > max_price:
            continue

        prop_amenities = extract_property_amenities(p)
        if requested_amenities:
            if not all(am in prop_amenities for am in requested_amenities):
                continue

        if keyword:
            haystack = f"{p.title} {p.district} {p.description or ''} {p.property_type}".lower()
            if keyword not in haystack:
                continue

        filtered.append(p)

    # Sorting
    if sort == "price_asc":
        filtered.sort(key=lambda p: p.base_price_per_night)
    elif sort == "price_desc":
        filtered.sort(key=lambda p: p.base_price_per_night, reverse=True)
    elif sort == "rating":
        filtered.sort(key=lambda p: ((p.avg_rating or 0), p.review_count or 0), reverse=True)
    else:
        # Recommended: 24/7 power + rating + review count
        filtered.sort(
            key=lambda p: (bool(p.has_247_power), p.avg_rating or 4.5, p.review_count or 0),
            reverse=True,
        )

    summaries = []
    for p in filtered:
        imgs = _sorted_images(p)
        summaries.append(
            PropertySummary(
                property_id=p.id,
                title=p.title,
                district=p.district,
                display_address=f"{p.district}, Abuja",
                property_type=p.property_type,
                bedrooms=p.bedrooms,
                bathrooms=float(p.bathrooms),
                max_guests=p.max_guests,
                nightly_price=int(p.base_price_per_night),
                weekend_price=int(p.weekend_price_per_night) if p.weekend_price_per_night else None,
                cleaning_fee=int(p.cleaning_fee or 0),
                min_stay_nights=p.min_stay_nights or 1,
                cover_image_url=imgs[0].url,
                amenities=extract_property_amenities(p),
                has_247_power=bool(p.has_247_power),
                has_water=bool(p.has_water),
                power_setup_details=p.power_setup_details,
                avg_rating=p.avg_rating,
                review_count=p.review_count or 0,
                verified=True,
            )
        )

    return PropertyListResponse(
        total=len(summaries),
        districts=available_districts,
        properties=summaries,
    )


@router.get("/properties/{property_id}", response_model=PropertyDetailsResponse)
def get_property(
    property_id: str,
    match_request_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Return full customer-facing Property Details for a verified, published stay."""
    prop = (
        db.query(Property)
        .filter(
            Property.id == property_id,
            Property.verification_status == VerificationStatus.approved,
            Property.listing_status == ListingStatus.published,
        )
        .first()
    )

    if not prop:
        raise HTTPException(status_code=404, detail="Property not found or not published")

    # Latest approved site visit date (never exposes internal notes/flags)
    latest_ver = (
        db.query(PropertyVerification)
        .filter(
            PropertyVerification.property_id == prop.id,
            PropertyVerification.outcome == VerificationOutcome.approved,
        )
        .order_by(PropertyVerification.visit_date.desc())
        .first()
    )

    # Optional Match Context if opened from a Match result
    match_ctx: Optional[MatchContext] = None
    if match_request_id:
        rm = (
            db.query(RequestMatch)
            .filter(
                RequestMatch.request_id == match_request_id,
                RequestMatch.property_id == prop.id,
            )
            .first()
        )
        if rm:
            match_ctx = MatchContext(
                category=rm.category or "strong_match",
                amenities_matched=rm.amenities_matched or [],
                amenities_missing=rm.amenities_missing or [],
                match_reasons=rm.match_reasons or [],
                tradeoffs=rm.tradeoffs or [],
            )

    check_in_str = prop.check_in_time.strftime("%H:%M") if prop.check_in_time else "14:00"
    check_out_str = prop.check_out_time.strftime("%H:%M") if prop.check_out_time else "12:00"

    blocked_dates = [
        {"start_date": b.start_date.isoformat(), "end_date": b.end_date.isoformat()}
        for b in prop.availability
    ]

    return PropertyDetailsResponse(
        property_id=prop.id,
        title=prop.title,
        property_type=prop.property_type,
        location=LocationDetails(
            district=prop.district,
            city="Abuja",
            state="FCT",
            country="Nigeria",
            display_address=f"{prop.district}, Abuja",
            latitude=prop.geo_lat,
            longitude=prop.geo_lng,
        ),
        bedrooms=prop.bedrooms,
        bathrooms=float(prop.bathrooms),
        max_guests=prop.max_guests,
        description=prop.description or "A refined, Halston-verified residence in Abuja.",
        pricing=PricingDetails(
            currency="NGN",
            nightly_price=int(prop.base_price_per_night),
            weekend_price=int(prop.weekend_price_per_night) if prop.weekend_price_per_night else None,
            long_stay_price=int(prop.long_stay_price_per_night) if prop.long_stay_price_per_night else None,
            cleaning_fee=int(prop.cleaning_fee or 0),
            min_stay_nights=prop.min_stay_nights or 1,
        ),
        images=_sorted_images(prop),
        amenities=extract_property_amenities(prop),
        power=UtilityDetails(
            has_247_power=bool(prop.has_247_power),
            has_reliable_power=bool(prop.has_247_power),
            setup_details=prop.power_setup_details or "Backup power verified on site",
            has_water=bool(prop.has_water),
        ),
        water_available=bool(prop.has_water),
        house_rules=prop.house_rules if isinstance(prop.house_rules, list) and prop.house_rules else [
            "No smoking indoors",
            "No parties or events",
        ],
        check_in=CheckInDetails(time=check_in_str, method=prop.check_in_method or "host_assisted"),
        check_out=CheckOutDetails(time=check_out_str),
        verification=VerificationDetails(
            verified=True,
            verified_at=latest_ver.visit_date.isoformat() if latest_ver else None,
        ),
        rating=RatingDetails(
            avg_rating=prop.avg_rating,
            review_count=prop.review_count or 0,
        ),
        match_context=match_ctx,
        blocked_dates=blocked_dates,
    )


@router.get("/properties/{property_id}/availability", response_model=AvailabilityResponse)
def check_property_availability(
    property_id: str,
    check_in: str = Query(..., description="YYYY-MM-DD"),
    check_out: str = Query(..., description="YYYY-MM-DD"),
    guests: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Authoritative date-specific availability & pricing check.
    Uses the exact same pricing and overlap helpers as MatchEngine and POST /api/reservations.
    """
    prop = (
        db.query(Property)
        .filter(
            Property.id == property_id,
            Property.verification_status == VerificationStatus.approved,
            Property.listing_status == ListingStatus.published,
        )
        .first()
    )
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found or not published")

    try:
        ci = date.fromisoformat(check_in)
        co = date.fromisoformat(check_out)
    except ValueError:
        raise HTTPException(status_code=400, detail="Dates must be in YYYY-MM-DD format.")

    is_avail, reason = check_availability(prop, ci, co, guest_count=guests)
    pricing = calculate_stay_pricing(prop, ci, co)

    return AvailabilityResponse(
        property_id=prop.id,
        check_in=check_in,
        check_out=check_out,
        available=is_avail,
        reason=reason,
        nightly_price=pricing["nightly_price"],
        cleaning_fee=pricing["cleaning_fee"],
        total_nights=pricing["total_nights"],
        total_amount=pricing["total_amount"],
        min_stay_nights=prop.min_stay_nights or 1,
        max_guests=prop.max_guests,
    )
