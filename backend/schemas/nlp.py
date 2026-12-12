from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date
from enum import Enum


class SourceEnum(str, Enum):
    website = "website"
    whatsapp = "whatsapp"


class BudgetPeriodEnum(str, Enum):
    per_night = "per_night"
    total_stay = "total_stay"


class LocationSchema(BaseModel):
    required: List[str] = []
    preferred: List[str] = []
    alternatives: List[str] = []
    flexibility: str = "exact"  # 'exact' | 'nearby_ok' | 'anywhere'


class BedroomConstraintEnum(str, Enum):
    exact = "exact"
    minimum = "minimum"
    flexible = "flexible"


class PropertyRequirementsSchema(BaseModel):
    bedrooms_requested: Optional[int] = None
    bedroom_constraint: BedroomConstraintEnum = BedroomConstraintEnum.exact
    guests: Optional[int] = None
    property_type: Optional[str] = None


class DatesSchema(BaseModel):
    check_in: Optional[date] = None
    check_out: Optional[date] = None
    is_flexible: bool = False
    raw_input: str = ""


class BudgetSchema(BaseModel):
    max_amount: Optional[int] = None
    min_amount: Optional[int] = None
    currency: str = "NGN"
    period: BudgetPeriodEnum = BudgetPeriodEnum.per_night


class FeaturesSchema(BaseModel):
    required_amenities: List[str] = []
    preferred_amenities: List[str] = []
    required_utilities: List[str] = []
    excluded_features: List[str] = []
    experience_preferences: List[str] = []


class ConfidenceFlagsSchema(BaseModel):
    needs_clarification: bool = False
    clarification_reason: Optional[str] = None


class NLPRequestSchema(BaseModel):
    request_id: str
    source: SourceEnum = SourceEnum.website
    location: LocationSchema = Field(default_factory=LocationSchema)
    property_requirements: PropertyRequirementsSchema = Field(default_factory=PropertyRequirementsSchema)
    dates: DatesSchema = Field(default_factory=DatesSchema)
    budget: BudgetSchema = Field(default_factory=BudgetSchema)
    features: FeaturesSchema = Field(default_factory=FeaturesSchema)
    special_requests: Optional[str] = None
    confidence_flags: ConfidenceFlagsSchema = Field(default_factory=ConfidenceFlagsSchema)
