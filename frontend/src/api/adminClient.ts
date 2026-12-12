import { API_BASE } from './client';

export interface AdminOverviewKPIs {
  active_properties: number;
  total_properties: number;
  pending_verification: number;
  approved_unpublished: number;
  total_reservations: number;
  pending_reservations: number;
  confirmed_reservations: number;
  todays_checkins: number;
  todays_checkouts: number;
  confirmed_revenue: number;
  pending_revenue: number;
  open_requests: number;
  unassigned_concierge: number;
  active_agents: number;
}

export interface AdminReservation {
  id: string;
  reference_code: string;
  property_id: string;
  property_title: string;
  district: string;
  guest_name: string;
  guest_phone: string;
  guest_email: string | null;
  check_in: string;
  check_out: string;
  guest_count: number;
  total_nights: number;
  nightly_rate_applied: number;
  total_amount: number;
  special_requests: string | null;
  status: string;
  payment_status: string;
  created_at: string | null;
  guest_whatsapp_url: string;
}

export interface AdminRequestItem {
  id: string;
  reference_code: string;
  type: string;
  channel: string;
  status: string;
  guest_name: string | null;
  guest_phone: string | null;
  guest_email: string | null;
  desired_district: string | null;
  check_in: string | null;
  check_out: string | null;
  guest_count: number | null;
  min_bedrooms: number | null;
  max_budget_per_night: number | null;
  preferences: string[];
  raw_prompt: string | null;
  matched_count: number;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  created_at: string | null;
  guest_whatsapp_url: string | null;
}

export interface AdminPropertyItem {
  id: string;
  title: string;
  district: string;
  address: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  base_price_per_night: number;
  weekend_price_per_night: number | null;
  min_stay_nights: number;
  has_247_power: boolean;
  has_wifi: boolean;
  has_pool: boolean;
  has_parking: boolean;
  has_water: boolean;
  power_setup_details: string | null;
  description: string | null;
  verification_status: string;
  listing_status: string;
  cover_image_url: string | null;
  images: string[];
  partner: {
    id: string;
    name: string;
    company: string | null;
    email: string;
    phone: string;
    status: string;
  } | null;
  verification_count: number;
  latest_verification: {
    id: string;
    visit_date: string;
    agent_id: string | null;
    agent_name: string;
    outcome: string;
    power_verified: boolean;
    wifi_speed_mbps: number | null;
    security_rating: number | null;
    general_notes: string | null;
  } | null;
  blocked_count: number;
}

export interface AdminAgentItem {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  open_assigned_requests: number;
}

export interface AdminAvailabilityBlock {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  reservation_id: string | null;
  reservation_ref: string | null;
}

const headers = (pin: string) => ({
  'Content-Type': 'application/json',
  'X-Admin-Key': pin,
});

export async function adminLogin(pin: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  return res.ok;
}

export async function fetchAdminOverview(pin: string): Promise<AdminOverviewKPIs> {
  const res = await fetch(`${API_BASE}/admin/overview`, { headers: headers(pin) });
  if (!res.ok) throw new Error('Failed to load overview.');
  const json = await res.json();
  return json.kpis;
}

export async function fetchAdminReservations(
  pin: string,
  status = 'all'
): Promise<AdminReservation[]> {
  const res = await fetch(`${API_BASE}/admin/reservations?status=${encodeURIComponent(status)}`, {
    headers: headers(pin),
  });
  if (!res.ok) throw new Error('Failed to load reservations.');
  const json = await res.json();
  return json.reservations;
}

export async function updateAdminReservationStatus(
  pin: string,
  reservationId: string,
  status: string,
  paymentStatus?: string
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/reservations/${reservationId}/status`, {
    method: 'PATCH',
    headers: headers(pin),
    body: JSON.stringify({ status, payment_status: paymentStatus }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not update reservation.');
  }
}

export async function fetchAdminRequests(
  pin: string,
  type = 'all',
  status = 'all'
): Promise<AdminRequestItem[]> {
  const res = await fetch(
    `${API_BASE}/admin/requests?type=${encodeURIComponent(type)}&status=${encodeURIComponent(status)}`,
    { headers: headers(pin) }
  );
  if (!res.ok) throw new Error('Failed to load requests.');
  const json = await res.json();
  return json.requests;
}

export async function updateAdminRequest(
  pin: string,
  requestId: string,
  payload: { status?: string; assigned_agent_id?: string }
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/requests/${requestId}`, {
    method: 'PATCH',
    headers: headers(pin),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not update request.');
  }
}

export async function fetchAdminProperties(
  pin: string,
  filterMode = 'all'
): Promise<AdminPropertyItem[]> {
  const res = await fetch(
    `${API_BASE}/admin/properties?filter_mode=${encodeURIComponent(filterMode)}`,
    { headers: headers(pin) }
  );
  if (!res.ok) throw new Error('Failed to load properties.');
  const json = await res.json();
  return json.properties;
}

export async function createAdminProperty(
  pin: string,
  payload: {
    title: string;
    district: string;
    address: string;
    property_type: string;
    bedrooms: number;
    bathrooms: number;
    max_guests: number;
    base_price_per_night: number;
    has_247_power: boolean;
    has_wifi: boolean;
    has_parking: boolean;
    has_pool: boolean;
    has_water: boolean;
    power_setup_details?: string;
    description?: string;
    cover_image_url?: string;
  }
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/properties`, {
    method: 'POST',
    headers: headers(pin),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not create property.');
  }
}

export async function verifyAdminProperty(
  pin: string,
  propertyId: string,
  payload: {
    agent_id?: string;
    visit_date: string;
    outcome: 'approved' | 'needs_revisit' | 'rejected';
    power_verified: boolean;
    wifi_speed_mbps?: number | null;
    security_rating?: number | null;
    general_notes?: string;
    publish_immediately: boolean;
  }
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/properties/${propertyId}/verify`, {
    method: 'POST',
    headers: headers(pin),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not save verification audit.');
  }
}

export async function updateAdminListingStatus(
  pin: string,
  propertyId: string,
  listingStatus: string
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/properties/${propertyId}/listing-status`, {
    method: 'PATCH',
    headers: headers(pin),
    body: JSON.stringify({ listing_status: listingStatus }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not update listing status.');
  }
}

export async function fetchPropertyBlocks(
  pin: string,
  propertyId: string
): Promise<AdminAvailabilityBlock[]> {
  const res = await fetch(`${API_BASE}/admin/properties/${propertyId}/availability`, {
    headers: headers(pin),
  });
  if (!res.ok) throw new Error('Failed to load availability blocks.');
  const json = await res.json();
  return json.blocks;
}

export async function createPropertyBlock(
  pin: string,
  propertyId: string,
  payload: { start_date: string; end_date: string; reason: string }
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/properties/${propertyId}/availability`, {
    method: 'POST',
    headers: headers(pin),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not block dates.');
  }
}

export async function deletePropertyBlock(pin: string, blockId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/availability/${blockId}`, {
    method: 'DELETE',
    headers: headers(pin),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not delete block.');
  }
}

export async function fetchAdminAgents(pin: string): Promise<AdminAgentItem[]> {
  const res = await fetch(`${API_BASE}/admin/agents`, { headers: headers(pin) });
  if (!res.ok) throw new Error('Failed to load agents.');
  const json = await res.json();
  return json.agents;
}

export async function createAdminAgent(
  pin: string,
  payload: { first_name: string; last_name: string; email: string; role: string }
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/agents`, {
    method: 'POST',
    headers: headers(pin),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Could not add agent.');
  }
}
