from pydantic import BaseModel
from typing import List, Optional


class PropertyMatch(BaseModel):
    property_id: str
    title: str
    district: str
    property_type: str
    bedrooms: int
    bathrooms: float
    max_guests: int
    category: str  # best_match | strong_match | budget_match | alternative
    nightly_price: int
    total_price: Optional[int] = None
    total_nights: Optional[int] = None
    amenities: List[str] = []
    amenities_matched: List[str] = []
    amenities_missing: List[str] = []
    has_water: bool
    has_reliable_power: bool
    power_setup_details: Optional[str] = None
    cover_image_url: str
    score: Optional[float] = None
    avg_rating: Optional[float] = None
    review_count: int = 0
    match_reasons: List[str] = []
    tradeoffs: List[str] = []


class MatchResponse(BaseModel):
    request_id: Optional[str] = None
    status: str  # matched | no_matches
    suggestion: Optional[str] = None
    suggestion_code: Optional[str] = None
    fallback_action: str = "offer_concierge"
    matches: List[PropertyMatch] = []
    relaxed_alternatives: List[PropertyMatch] = []
    whatsapp_url: Optional[str] = None


class PropertySummary(BaseModel):
    property_id: str
    title: str
    district: str
    display_address: str
    property_type: str
    bedrooms: int
    bathrooms: float
    max_guests: int
    nightly_price: int
    weekend_price: Optional[int] = None
    cleaning_fee: int = 0
    min_stay_nights: int = 1
    cover_image_url: str
    amenities: List[str] = []
    has_247_power: bool = False
    has_water: bool = False
    power_setup_details: Optional[str] = None
    avg_rating: Optional[float] = None
    review_count: int = 0
    verified: bool = True


class PropertyListResponse(BaseModel):
    total: int
    districts: List[str] = []
    properties: List[PropertySummary] = []


class PropertyImageOut(BaseModel):
    url: str
    is_cover: bool = False
    sort_order: int = 0


class LocationDetails(BaseModel):
    district: str
    city: str = "Abuja"
    state: str = "FCT"
    country: str = "Nigeria"
    display_address: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class UtilityDetails(BaseModel):
    has_247_power: bool
    has_reliable_power: bool
    setup_details: str
    has_water: bool


class PricingDetails(BaseModel):
    currency: str = "NGN"
    nightly_price: int
    weekend_price: Optional[int] = None
    long_stay_price: Optional[int] = None
    cleaning_fee: int = 0
    min_stay_nights: int = 1


class CheckInDetails(BaseModel):
    time: str = "14:00"
    method: str = "host_assisted"


class CheckOutDetails(BaseModel):
    time: str = "12:00"


class VerificationDetails(BaseModel):
    verified: bool = True
    verified_at: Optional[str] = None


class RatingDetails(BaseModel):
    avg_rating: Optional[float] = None
    review_count: int = 0


class MatchContext(BaseModel):
    category: str
    amenities_matched: List[str] = []
    amenities_missing: List[str] = []
    match_reasons: List[str] = []
    tradeoffs: List[str] = []


class PropertyDetailsResponse(BaseModel):
    property_id: str
    title: str
    property_type: str
    location: LocationDetails
    bedrooms: int
    bathrooms: float
    max_guests: int
    description: str
    pricing: PricingDetails
    images: List[PropertyImageOut]
    amenities: List[str]
    power: UtilityDetails
    water_available: bool
    house_rules: List[str]
    check_in: CheckInDetails
    check_out: CheckOutDetails
    verification: VerificationDetails
    rating: RatingDetails
    match_context: Optional[MatchContext] = None
    blocked_dates: List[dict] = []


class AvailabilityResponse(BaseModel):
    property_id: str
    check_in: str
    check_out: str
    available: bool
    reason: Optional[str] = None
    nightly_price: int
    cleaning_fee: int = 0
    total_nights: int
    total_amount: int
    min_stay_nights: int = 1
    max_guests: int = 4


class GuestInfo(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None


class ReservationRequest(BaseModel):
    request_id: Optional[str] = None
    property_id: str
    check_in: str
    check_out: str
    guest_count: int = 2
    guest: Optional[GuestInfo] = None
    # Backwards-compatible flat fields
    guest_name: Optional[str] = None
    guest_phone: Optional[str] = None
    guest_email: Optional[str] = None
    special_requests: Optional[str] = None


class ReservationResponse(BaseModel):
    reservation_id: str
    reference_code: str
    status: str
    property_id: str
    property_title: str
    district: str
    check_in: str
    check_out: str
    guest_count: int
    guest_name: str
    guest_phone: str
    nightly_rate_applied: int
    cleaning_fee_applied: int = 0
    total_nights: int
    total_amount: int
    message: str
    whatsapp_url: str


class ConciergeRequest(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    message: str
    desired_district: Optional[str] = None
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    guest_count: Optional[int] = None
    bedrooms: Optional[int] = None
    max_budget: Optional[int] = None
    originating_request_id: Optional[str] = None


class ConciergeResponse(BaseModel):
    request_id: str
    reference_code: str
    status: str
    message: str
    whatsapp_url: str


class PartnerSubmitRequest(BaseModel):
    owner_name: str
    company_name: Optional[str] = None
    email: str
    phone: str
    property_title: str
    district: str
    address: str
    property_type: str = "apartment"
    bedrooms: int
    bathrooms: float = 2.0
    max_guests: int = 4
    nightly_price: int
    has_247_power: bool = False
    has_wifi: bool = False
    has_pool: bool = False
    has_parking: bool = False
    has_water: bool = True
    power_setup_details: Optional[str] = None
    notes: Optional[str] = None


class PartnerSubmitResponse(BaseModel):
    partner_id: str
    property_id: str
    verification_status: str
    listing_status: str
    message: str
    whatsapp_url: str
