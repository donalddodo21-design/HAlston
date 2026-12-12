import uuid
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Date, ForeignKey, Enum as SQLEnum, JSON, Text, Time, SmallInteger
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from database import Base

# Enums
class VerificationStatus(str, enum.Enum):
    pending = 'pending'
    action_required = 'action_required'
    approved = 'approved'
    suspended = 'suspended'

class VerificationOutcome(str, enum.Enum):
    approved = 'approved'
    rejected = 'rejected'
    needs_revisit = 'needs_revisit'

class ListingStatus(str, enum.Enum):
    draft = 'draft'
    under_review = 'under_review'
    published = 'published'
    delisted = 'delisted'

class PartnerStatus(str, enum.Enum):
    pending = 'pending'
    active = 'active'
    suspended = 'suspended'

class ReservationStatus(str, enum.Enum):
    pending = 'pending'
    confirmed = 'confirmed'
    cancelled = 'cancelled'
    completed = 'completed'

class PaymentStatus(str, enum.Enum):
    pending = 'pending'
    paid = 'paid'
    failed = 'failed'
    refunded = 'refunded'

class RequestStatus(str, enum.Enum):
    new = 'new'
    assigned = 'assigned'
    matched = 'matched'
    waiting_for_customer = 'waiting_for_customer'
    completed = 'completed'
    closed = 'closed'

class RequestType(str, enum.Enum):
    match = 'match'
    concierge = 'concierge'
    discover_inquiry = 'discover_inquiry'

class RequestChannel(str, enum.Enum):
    website = 'website'
    whatsapp = 'whatsapp'
    phone = 'phone'
    walk_in = 'walk_in'

class AvailabilityReason(str, enum.Enum):
    reservation = 'reservation'
    maintenance = 'maintenance'
    owner_blocked = 'owner_blocked'

class ConversationChannel(str, enum.Enum):
    website = 'website'
    whatsapp = 'whatsapp'
    email = 'email'
    phone = 'phone'

def generate_uuid():
    return str(uuid.uuid4())

class Customer(Base):
    __tablename__ = "customers"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    first_name = Column(String(100))
    last_name = Column(String(100))
    email = Column(String(255), unique=True)
    phone_number = Column(String(50), unique=True)
    whatsapp_id = Column(String(100), index=True)
    is_guest = Column(Boolean, default=True)
    preferences = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Partner(Base):
    __tablename__ = "partners"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    company_name = Column(String(255))
    primary_contact_name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    phone_number = Column(String(50), nullable=False)
    payout_details = Column(JSON)
    status = Column(SQLEnum(PartnerStatus), default=PartnerStatus.pending)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Agent(Base):
    __tablename__ = "agents"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    role = Column(String(50), default='match_specialist')
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Property(Base):
    __tablename__ = "properties"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    partner_id = Column(String(36), ForeignKey("partners.id"))
    
    title = Column(String(255), nullable=False)
    description = Column(Text)
    property_type = Column(String(50), nullable=False)
    
    district = Column(String(100), nullable=False)
    address = Column(Text, nullable=False)
    geo_lat = Column(Float)
    geo_lng = Column(Float)
    
    bedrooms = Column(Integer, nullable=False)
    bathrooms = Column(Float, nullable=False)
    max_guests = Column(Integer, nullable=False)
    
    base_price_per_night = Column(Float, nullable=False)
    cleaning_fee = Column(Float, default=0)
    weekend_price_per_night = Column(Float)
    long_stay_price_per_night = Column(Float)
    min_stay_nights = Column(SmallInteger, nullable=False, default=1)
    
    has_247_power = Column(Boolean, default=False)
    has_wifi = Column(Boolean, default=False)
    has_pool = Column(Boolean, default=False)
    has_parking = Column(Boolean, default=False)
    has_water = Column(Boolean, default=False)
    power_setup_details = Column(Text)
    other_amenities = Column(JSON, default=list)
    house_rules = Column(JSON, default=list)
    
    check_in_time = Column(Time)
    check_out_time = Column(Time)
    check_in_method = Column(String(100))
    
    verification_status = Column(SQLEnum(VerificationStatus), default=VerificationStatus.pending)
    listing_status = Column(SQLEnum(ListingStatus), default=ListingStatus.draft)
    
    avg_rating = Column(Float)
    review_count = Column(Integer, default=0)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    images = relationship("PropertyImage", back_populates="property")
    availability = relationship("AvailabilityBlock", back_populates="property")

class PropertyImage(Base):
    __tablename__ = "property_images"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False)
    url = Column(Text, nullable=False)
    is_cover = Column(Boolean, default=False)
    sort_order = Column(SmallInteger, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    property = relationship("Property", back_populates="images")

class PropertyVerification(Base):
    __tablename__ = "property_verifications"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False)
    agent_id = Column(String(36), ForeignKey("agents.id"))
    visit_date = Column(Date, nullable=False)
    outcome = Column(SQLEnum(VerificationOutcome), nullable=False)
    power_verified = Column(Boolean, default=False)
    wifi_speed_mbps = Column(Integer)
    security_rating = Column(Integer)
    general_notes = Column(Text)
    internal_flags = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class AvailabilityBlock(Base):
    __tablename__ = "availability_blocks"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    reason = Column(SQLEnum(AvailabilityReason), default=AvailabilityReason.owner_blocked)
    reservation_id = Column(String(36), ForeignKey("reservations.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    property = relationship("Property", back_populates="availability")

class Request(Base):
    __tablename__ = "requests"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    reference_code = Column(String(20), unique=True)
    customer_id = Column(String(36), ForeignKey("customers.id"))
    guest_name = Column(String(255))
    guest_phone = Column(String(50))
    guest_email = Column(String(255))
    type = Column(SQLEnum(RequestType), nullable=False, default=RequestType.match)
    channel = Column(SQLEnum(RequestChannel), nullable=False, default=RequestChannel.website)
    desired_district = Column(String(100))
    check_in = Column(Date)
    check_out = Column(Date)
    guest_count = Column(Integer)
    min_bedrooms = Column(Integer)
    max_budget_per_night = Column(Float)
    preferences = Column(JSON, default=list)
    parsed_payload = Column(JSON)
    raw_prompt = Column(Text)
    status = Column(SQLEnum(RequestStatus), default=RequestStatus.new)
    assigned_agent_id = Column(String(36), ForeignKey("agents.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class RequestMatch(Base):
    __tablename__ = "request_matches"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    request_id = Column(String(36), ForeignKey("requests.id"), nullable=False)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False)
    match_score = Column(Float, nullable=False)
    category = Column(String(50))
    amenities_matched = Column(JSON, default=list)
    amenities_missing = Column(JSON, default=list)
    match_reasons = Column(JSON, default=list)
    tradeoffs = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Reservation(Base):
    __tablename__ = "reservations"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    reference_code = Column(String(20), unique=True, nullable=False)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False)
    customer_id = Column(String(36), ForeignKey("customers.id"))
    guest_name = Column(String(255), nullable=False)
    guest_phone = Column(String(50), nullable=False)
    guest_email = Column(String(255))
    check_in = Column(Date, nullable=False)
    check_out = Column(Date, nullable=False)
    guest_count = Column(Integer, nullable=False)
    special_requests = Column(Text)
    nightly_rate_applied = Column(Float, nullable=False, default=0)
    total_nights = Column(Integer, nullable=False, default=1)
    cleaning_fee_applied = Column(Float, default=0)
    total_amount = Column(Float, nullable=False)
    status = Column(SQLEnum(ReservationStatus), default=ReservationStatus.pending)
    payment_status = Column(SQLEnum(PaymentStatus), default=PaymentStatus.pending)
    originating_request_id = Column(String(36), ForeignKey("requests.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Review(Base):
    __tablename__ = "reviews"
    id = Column(String(36), primary_key=True, default=generate_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False)
    customer_id = Column(String(36), ForeignKey("customers.id"), nullable=False)
    reservation_id = Column(String(36), ForeignKey("reservations.id"), unique=True, nullable=False)
    rating = Column(Integer, nullable=False)
    public_comment = Column(Text)
    private_feedback = Column(Text)
    is_published = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
