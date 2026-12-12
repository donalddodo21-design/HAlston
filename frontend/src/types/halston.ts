export type AppView =
  | 'home'
  | 'parsed'
  | 'match_wizard'
  | 'matches'
  | 'discover'
  | 'details'
  | 'concierge'
  | 'partners'
  | 'admin'
  | 'not_found';

export type MatchCategory = 'best_match' | 'strong_match' | 'budget_match' | 'alternative';

export interface ParsedLocation {
  required: string[];
  preferred: string[];
  alternatives: string[];
  flexibility: 'exact' | 'nearby_ok' | 'anywhere';
}

export interface ParsedIntentData {
  location: ParsedLocation;
  bedrooms: number | null;
  bedroom_constraint: 'exact' | 'minimum' | 'flexible';
  guests: number | null;
  property_type: string | null;
  check_in: string | null;
  check_out: string | null;
  dates_flexible: boolean;
  dates_raw: string;
  budget_max: number | null;
  budget_period: 'per_night' | 'total_stay';
  required_amenities: string[];
  preferred_amenities: string[];
  required_utilities: string[];
  excluded_features: string[];
  experience_preferences: string[];
  special_requests: string | null;
  needs_clarification: boolean;
  clarification_reason: string | null;
}

export interface ParseApiResponse {
  status: 'parsed' | 'matched' | 'no_matches' | 'clarification_needed' | 'parse_error';
  provider: string;
  request_id?: string | null;
  parsed?: ParsedIntentData | null;
  parsed_so_far?: ParsedIntentData | null;
  matches?: PropertyMatch[] | null;
  relaxed_alternatives?: PropertyMatch[] | null;
  clarification_prompt?: string | null;
  missing_fields?: string[] | null;
  suggestion?: string | null;
  suggestion_code?: string | null;
  fallback_action?: string;
  whatsapp_url?: string | null;
  message?: string | null;
}

export interface PropertyMatch {
  property_id: string;
  title: string;
  district: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  category: MatchCategory;
  nightly_price: number;
  total_price?: number | null;
  total_nights?: number | null;
  amenities: string[];
  amenities_matched: string[];
  amenities_missing: string[];
  has_water: boolean;
  has_reliable_power: boolean;
  power_setup_details?: string | null;
  cover_image_url: string;
  score?: number | null; // Internal only — NEVER render to customer!
  avg_rating: number | null;
  review_count: number;
  match_reasons: string[];
  tradeoffs: string[];
}

export interface MatchResponse {
  request_id?: string | null;
  status: 'matched' | 'no_matches';
  suggestion?: string | null;
  suggestion_code?: string | null;
  fallback_action?: string;
  matches: PropertyMatch[];
  relaxed_alternatives: PropertyMatch[];
  whatsapp_url?: string | null;
}

export interface PropertySummary {
  property_id: string;
  title: string;
  district: string;
  display_address: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  nightly_price: number;
  weekend_price?: number | null;
  cleaning_fee: number;
  min_stay_nights: number;
  cover_image_url: string;
  amenities: string[];
  has_247_power: boolean;
  has_water: boolean;
  power_setup_details?: string | null;
  avg_rating: number | null;
  review_count: number;
  verified: boolean;
}

export interface PropertyListResponse {
  total: number;
  districts: string[];
  properties: PropertySummary[];
}

export interface PropertyDetailsData {
  property_id: string;
  title: string;
  property_type: string;
  location: {
    district: string;
    city: string;
    state: string;
    country: string;
    display_address: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  description: string;
  pricing: {
    currency: string;
    nightly_price: number;
    weekend_price?: number | null;
    long_stay_price?: number | null;
    cleaning_fee: number;
    min_stay_nights: number;
  };
  images: { url: string; is_cover: boolean; sort_order: number }[];
  amenities: string[];
  power: {
    has_247_power: boolean;
    has_reliable_power: boolean;
    setup_details: string;
    has_water: boolean;
  };
  water_available: boolean;
  house_rules: string[];
  check_in: { time: string; method: string };
  check_out: { time: string };
  verification: { verified: boolean; verified_at?: string | null };
  rating: { avg_rating: number | null; review_count: number };
  match_context?: {
    category: MatchCategory;
    amenities_matched: string[];
    amenities_missing: string[];
    match_reasons: string[];
    tradeoffs: string[];
  } | null;
  blocked_dates: { start_date: string; end_date: string }[];
}

export interface AvailabilityData {
  property_id: string;
  check_in: string;
  check_out: string;
  available: boolean;
  reason?: string | null;
  nightly_price: number;
  cleaning_fee: number;
  total_nights: number;
  total_amount: number;
  min_stay_nights: number;
  max_guests: number;
}

export interface ReservationData {
  reservation_id: string;
  reference_code: string;
  status: string;
  property_id: string;
  property_title: string;
  district: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  guest_name: string;
  guest_phone: string;
  nightly_rate_applied: number;
  cleaning_fee_applied: number;
  total_nights: number;
  total_amount: number;
  message: string;
  whatsapp_url: string;
}

export interface GuestProfile {
  name: string;
  phone: string;
  email: string;
}

export interface ConciergePrefill {
  desired_district?: string;
  check_in?: string;
  check_out?: string;
  guest_count?: number;
  bedrooms?: number;
  max_budget?: number;
  message?: string;
  originating_request_id?: string;
}
