"""
pricing.py — Single source of truth for availability checks, stay pricing,
property amenity tags, and WhatsApp handoff URLs.

Shared by:
  - MatchEngine (hard availability filter + real stay pricing)
  - GET /api/properties/{property_id}/availability
  - POST /api/reservations (re-verifies availability & total server-side)
  - POST /api/concierge & POST /api/partners/submit
"""
from datetime import date, timedelta
from typing import Optional
from urllib.parse import quote
from config import HALSTON_WHATSAPP_NUMBER
from models import Property


# Abuja district adjacency map for controlled relaxation and nearby scoring
ABUJA_ADJACENCY: dict[str, list[str]] = {
    "jahi": ["jabi", "maitama", "mabushi", "gwarinpa", "kado", "katampe"],
    "jabi": ["jahi", "utako", "mabushi", "kado", "life camp"],
    "wuse 2": ["maitama", "wuse", "garki", "central area", "utako"],
    "wuse": ["wuse 2", "utako", "garki", "central area", "mabushi"],
    "maitama": ["wuse 2", "jahi", "katampe", "asokoro", "central area"],
    "asokoro": ["guzape", "maitama", "central area", "garki"],
    "guzape": ["asokoro", "garki", "apo"],
    "garki": ["central area", "wuse 2", "wuse", "asokoro", "guzape", "apo"],
    "central area": ["wuse 2", "garki", "maitama", "asokoro"],
    "gwarinpa": ["jahi", "kado", "life camp", "katampe"],
    "mabushi": ["jahi", "jabi", "wuse", "utako"],
    "utako": ["jabi", "wuse", "wuse 2", "mabushi"],
    "katampe": ["maitama", "jahi", "gwarinpa"],
    "life camp": ["jabi", "gwarinpa", "kado"],
    "kado": ["jahi", "jabi", "gwarinpa", "life camp"],
}


def get_nearby_districts(district: str) -> list[str]:
    return ABUJA_ADJACENCY.get((district or "").strip().lower(), [])


def extract_property_amenities(prop: Property) -> list[str]:
    """Return consistent lowercase snake_case amenity tags for a property."""
    tags: list[str] = []
    if prop.has_247_power:
        tags.append("reliable_power")
    if prop.has_wifi:
        tags.append("wifi")
    if prop.has_parking:
        tags.append("parking")
    if prop.has_pool:
        tags.append("pool")
    if prop.has_water:
        tags.append("water")

    if isinstance(prop.other_amenities, list):
        for item in prop.other_amenities:
            norm = str(item).strip().lower().replace(" ", "_")
            if norm and norm not in tags:
                tags.append(norm)
    return tags


def check_availability(
    prop: Property,
    check_in: date,
    check_out: date,
    guest_count: Optional[int] = None,
) -> tuple[bool, Optional[str]]:
    """
    Authoritative availability check using half-open intervals [start, end)
    so back-to-back checkout/checkin on the same day is allowed.
    """
    if check_out <= check_in:
        return False, "Check-out date must be after check-in date."

    nights = (check_out - check_in).days
    min_stay = prop.min_stay_nights or 1
    if nights < min_stay:
        return False, f"This stay requires a minimum of {min_stay} night{'s' if min_stay > 1 else ''}."

    if guest_count is not None and guest_count > prop.max_guests:
        return False, f"This property accommodates up to {prop.max_guests} guests."

    for block in prop.availability:
        if block.start_date < check_out and block.end_date > check_in:
            return False, "Selected dates are already booked or blocked."

    return True, None


def calculate_stay_pricing(
    prop: Property,
    check_in: Optional[date] = None,
    check_out: Optional[date] = None,
) -> dict:
    """
    Authoritative stay pricing calculation applying weekend and long-stay tiers.
    """
    base = int(prop.base_price_per_night)
    weekend = int(prop.weekend_price_per_night) if prop.weekend_price_per_night else base
    long_stay = int(prop.long_stay_price_per_night) if prop.long_stay_price_per_night else None
    cleaning = int(prop.cleaning_fee or 0)

    if not check_in or not check_out or check_out <= check_in:
        return {
            "nightly_price": base,
            "cleaning_fee": cleaning,
            "total_nights": 1,
            "subtotal": base,
            "total_amount": base + cleaning,
        }

    total_nights = (check_out - check_in).days

    if total_nights >= 7 and long_stay is not None:
        subtotal = long_stay * total_nights
    else:
        subtotal = 0
        for i in range(total_nights):
            day = check_in + timedelta(days=i)
            # Friday (4) and Saturday (5) nights use weekend pricing
            if day.weekday() in (4, 5):
                subtotal += weekend
            else:
                subtotal += base

    effective_nightly = int(round(subtotal / total_nights))
    return {
        "nightly_price": effective_nightly,
        "cleaning_fee": cleaning,
        "total_nights": total_nights,
        "subtotal": subtotal,
        "total_amount": subtotal + cleaning,
    }


def build_whatsapp_url(message: str) -> str:
    """Build a Halston WhatsApp click-to-chat URL with pre-filled context."""
    number = "".join(ch for ch in HALSTON_WHATSAPP_NUMBER if ch.isdigit())
    return f"https://wa.me/{number}?text={quote(message)}"
