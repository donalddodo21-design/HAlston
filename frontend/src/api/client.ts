import type {
  AvailabilityData,
  MatchResponse,
  ParseApiResponse,
  ParsedIntentData,
  PropertyDetailsData,
  PropertyListResponse,
  ReservationData,
} from '../types/halston';

export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000/api';
export const HALSTON_WHATSAPP_NUMBER = '2349133908617';
export const HALSTON_PHONE_DISPLAY = '+234 913 390 8617';

export const ABUJA_DISTRICTS = [
  'Jahi',
  'Jabi',
  'Wuse 2',
  'Maitama',
  'Garki',
  'Asokoro',
  'Guzape',
  'Gwarinpa',
  'Mabushi',
];

export const formatNaira = (amount: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);

const AMENITY_LABEL_MAP: Record<string, string> = {
  reliable_power: '24/7 Backup Power',
  '247_power': '24/7 Backup Power',
  power: '24/7 Backup Power',
  wifi: 'High-Speed Wi-Fi',
  parking: 'Private Parking',
  pool: 'Swimming Pool',
  water: 'Reliable Water',
  workspace: 'Dedicated Workspace',
  security: '24/7 Estate Security',
  smart_tv: 'Smart TV',
  kitchen: 'Full Kitchen',
  gym: 'Fitness Gym',
  ac: 'Air Conditioning',
  host_assisted: 'Host-Assisted Check-in',
  self_check_in: 'Self Check-in (Smart Lock)',
};

export const formatAmenity = (tag: string): string => {
  const key = tag.toLowerCase().trim();
  if (AMENITY_LABEL_MAP[key]) return AMENITY_LABEL_MAP[key];
  return tag
    .split('_')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
};

export const formatShortDate = (iso: string): string => {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const getDefaultWeekendDates = (): { check_in: string; check_out: string } => {
  const today = new Date();
  const day = today.getDay(); // 0=Sun ... 5=Fri
  let daysUntilFri = (5 - day + 7) % 7;
  if (daysUntilFri === 0) daysUntilFri = 7;
  const fri = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysUntilFri);
  const sun = new Date(fri.getFullYear(), fri.getMonth(), fri.getDate() + 2);
  const fmt = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };
  return { check_in: fmt(fri), check_out: fmt(sun) };
};

export const buildWhatsAppUrl = (message: string): string =>
  `https://wa.me/${HALSTON_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

export async function parsePrompt(
  text: string,
  options?: { context?: ParsedIntentData | null; parseOnly?: boolean }
): Promise<ParseApiResponse> {
  const res = await fetch(`${API_BASE}/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      source: 'website',
      context: options?.context ?? null,
      parse_only: options?.parseOnly ?? true,
    }),
  });
  if (!res.ok) throw new Error('Could not reach Halston parser service.');
  return res.json();
}

export async function submitStructuredMatch(parsed: ParsedIntentData): Promise<MatchResponse> {
  const payload = {
    request_id: `req_${Date.now()}`,
    source: 'website',
    location: parsed.location,
    property_requirements: {
      bedrooms_requested: parsed.bedrooms,
      bedroom_constraint: parsed.bedroom_constraint || 'exact',
      guests: parsed.guests,
      property_type: parsed.property_type,
    },
    dates: {
      check_in: parsed.check_in,
      check_out: parsed.check_out,
      is_flexible: parsed.dates_flexible,
      raw_input: parsed.dates_raw || '',
    },
    budget: {
      max_amount: parsed.budget_max,
      currency: 'NGN',
      period: parsed.budget_period || 'per_night',
    },
    features: {
      required_amenities: parsed.required_amenities,
      preferred_amenities: parsed.preferred_amenities,
      required_utilities: parsed.required_utilities,
      excluded_features: parsed.excluded_features,
      experience_preferences: parsed.experience_preferences,
    },
    special_requests: parsed.special_requests,
    confidence_flags: {
      needs_clarification: false,
      clarification_reason: null,
    },
  };

  const res = await fetch(`${API_BASE}/requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Match engine request failed.');
  return res.json();
}

export async function fetchProperties(params?: {
  district?: string;
  bedrooms?: number | null;
  guests?: number | null;
  max_price?: number | null;
  amenities?: string[];
  q?: string;
  sort?: string;
}): Promise<PropertyListResponse> {
  const qs = new URLSearchParams();
  if (params?.district && params.district !== 'All') qs.set('district', params.district);
  if (params?.bedrooms) qs.set('bedrooms', String(params.bedrooms));
  if (params?.guests) qs.set('guests', String(params.guests));
  if (params?.max_price) qs.set('max_price', String(params.max_price));
  if (params?.amenities && params.amenities.length > 0) qs.set('amenities', params.amenities.join(','));
  if (params?.q) qs.set('q', params.q);
  if (params?.sort) qs.set('sort', params.sort);

  const url = `${API_BASE}/properties${qs.toString() ? `?${qs.toString()}` : ''}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load verified residences.');
  return res.json();
}

export async function fetchPropertyDetails(
  propertyId: string,
  matchRequestId?: string | null
): Promise<PropertyDetailsData> {
  const qs = matchRequestId ? `?match_request_id=${encodeURIComponent(matchRequestId)}` : '';
  const res = await fetch(`${API_BASE}/properties/${encodeURIComponent(propertyId)}${qs}`);
  if (!res.ok) throw new Error('Property not found or unavailable.');
  return res.json();
}

export async function checkAvailability(
  propertyId: string,
  checkIn: string,
  checkOut: string,
  guests: number
): Promise<AvailabilityData> {
  const qs = new URLSearchParams({
    check_in: checkIn,
    check_out: checkOut,
    guests: String(guests),
  });
  const res = await fetch(`${API_BASE}/properties/${encodeURIComponent(propertyId)}/availability?${qs}`);
  if (!res.ok) throw new Error('Could not check availability.');
  return res.json();
}

export async function createReservation(payload: {
  request_id?: string | null;
  property_id: string;
  check_in: string;
  check_out: string;
  guest_count: number;
  guest: { name: string; phone: string; email?: string | null };
  special_requests?: string | null;
}): Promise<{ ok: true; data: ReservationData } | { ok: false; conflict: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (res.status === 409) {
    return {
      ok: false,
      conflict: true,
      message: json.message || 'These dates were just booked by another guest.',
    };
  }
  if (!res.ok) {
    return {
      ok: false,
      conflict: false,
      message: json.detail || 'Could not complete reservation.',
    };
  }
  return { ok: true, data: json };
}

export async function lookupReservation(referenceCode: string): Promise<ReservationData> {
  const res = await fetch(`${API_BASE}/reservations/${encodeURIComponent(referenceCode.trim())}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'No reservation found with that reference code.');
  }
  return res.json();
}

export async function submitConcierge(payload: {
  name: string;
  phone: string;
  email?: string;
  message: string;
  desired_district?: string;
  check_in?: string;
  check_out?: string;
  guest_count?: number;
  bedrooms?: number;
  max_budget?: number;
  originating_request_id?: string;
}): Promise<{ request_id: string; reference_code: string; status: string; message: string; whatsapp_url: string }> {
  const res = await fetch(`${API_BASE}/concierge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not submit concierge request.');
  }
  return res.json();
}

export async function submitPartnerProperty(payload: {
  owner_name: string;
  company_name?: string;
  email: string;
  phone: string;
  property_title: string;
  district: string;
  address: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  nightly_price: number;
  has_247_power: boolean;
  has_wifi: boolean;
  has_pool: boolean;
  has_parking: boolean;
  has_water: boolean;
  power_setup_details?: string;
  notes?: string;
}): Promise<{
  partner_id: string;
  property_id: string;
  verification_status: string;
  listing_status: string;
  message: string;
  whatsapp_url: string;
}> {
  const res = await fetch(`${API_BASE}/partners/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not submit residence.');
  }
  return res.json();
}
