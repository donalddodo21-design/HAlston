-- ============================================================================
-- HALSTON MVP — DATABASE SCHEMA (PostgreSQL) — MERGED / FINAL
-- ============================================================================
-- This merges the dev team's draft (reference codes, message dedup,
-- structured verification checklist, cleaning fees, reaction tracking)
-- with fixes for gaps found in review. Every merge/fix is commented inline
-- with a [MERGED] or [FIX] tag so the team can see exactly what changed.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------

CREATE TYPE verification_status_enum AS ENUM (
    'pending',
    'action_required',
    'approved',
    'suspended'
);

-- [FIX] Separate enum for a single site-visit OUTCOME, distinct from the
-- property's overall verification_status. Reusing verification_status_enum
-- here let a visit be inserted with outcome = 'suspended', which isn't a
-- meaningful thing for one visit to record. 'suspended' is a property-level
-- state (e.g. after a later complaint), not a visit result.
CREATE TYPE verification_outcome_enum AS ENUM (
    'approved',
    'rejected',
    'needs_revisit'
);

CREATE TYPE listing_status_enum AS ENUM (
    'draft',
    'under_review',
    'published',
    'delisted'
);

-- [FIX] Partner lifecycle status — needed by the admin dashboard (blueprint
-- Section 42: "Partners: Active / Pending / Performance") and had no home.
CREATE TYPE partner_status_enum AS ENUM (
    'pending',
    'active',
    'suspended'
);

CREATE TYPE reservation_status_enum AS ENUM (
    'pending',
    'confirmed',
    'cancelled',
    'completed'
);

CREATE TYPE payment_status_enum AS ENUM (
    'pending',
    'paid',
    'failed',
    'refunded'
);

CREATE TYPE request_status_enum AS ENUM (
    'new',
    'assigned',
    'matched',
    'waiting_for_customer',
    'completed',
    'closed'
);

-- [FIX] Restored — distinguishes a Match request from a Concierge request.
-- These are different workflows in the blueprint (Sections 10 vs 12) and
-- were not distinguishable in the data without this.
CREATE TYPE request_type_enum AS ENUM (
    'match',
    'concierge',
    'discover_inquiry'
);

-- [FIX] Restored — blueprint Section 25 explicitly wants channel tracked
-- per request ("Customer starts on website... moves to WhatsApp...").
CREATE TYPE request_channel_enum AS ENUM (
    'website',
    'whatsapp',
    'phone',
    'walk_in'
);

CREATE TYPE availability_reason_enum AS ENUM (
    'reservation',
    'maintenance',
    'owner_blocked'
);

CREATE TYPE conversation_channel_enum AS ENUM (
    'website',
    'whatsapp',
    'email',
    'phone'
);

-- ----------------------------------------------------------------------------
-- 1. USERS, PARTNERS, & AGENTS
-- ----------------------------------------------------------------------------

CREATE TABLE customers (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    first_name      VARCHAR(100),
    last_name       VARCHAR(100),
    email           VARCHAR(255) UNIQUE,
    phone_number    VARCHAR(50) UNIQUE,

    -- [FIX] Restored — without whatsapp_id there is no reliable way to
    -- link a returning WhatsApp conversation to a known customer once
    -- they're not a first-time guest.
    whatsapp_id     VARCHAR(100),

    -- [FIX] Restored — true until they create an account. Needed to
    -- distinguish "guest who booked once" from "registered customer" for
    -- the post-stay account-creation prompt (blueprint Section 7).
    is_guest        BOOLEAN DEFAULT true,

    -- [FIX] Restored — required for personalization (blueprint Section 32:
    -- "Welcome back. Looking for something similar to your last stay?").
    preferences     JSONB DEFAULT '{}',

    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_customers_whatsapp ON customers(whatsapp_id);

CREATE TABLE partners (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_name            VARCHAR(255),
    primary_contact_name    VARCHAR(255) NOT NULL,
    email                   VARCHAR(255) UNIQUE NOT NULL,
    phone_number            VARCHAR(50) NOT NULL,
    payout_details          JSONB,

    -- [FIX] Restored — admin dashboard needs to filter partners by status.
    status                  partner_status_enum DEFAULT 'pending',

    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE agents (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    role            VARCHAR(50) DEFAULT 'match_specialist',
    is_active       BOOLEAN DEFAULT true,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 2. PROPERTIES & VERIFICATION
-- ----------------------------------------------------------------------------

CREATE TABLE properties (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    partner_id              UUID REFERENCES partners(id),

    title                   VARCHAR(255) NOT NULL,
    description             TEXT,
    property_type           VARCHAR(50) NOT NULL,

    district                VARCHAR(100) NOT NULL,
    address                 TEXT NOT NULL,
    geo_lat                 DECIMAL(10, 8),
    geo_lng                 DECIMAL(11, 8),

    bedrooms                INTEGER NOT NULL,
    bathrooms               DECIMAL(3, 1) NOT NULL,
    max_guests              INTEGER NOT NULL,

    base_price_per_night    DECIMAL(12, 2) NOT NULL,
    cleaning_fee            DECIMAL(10, 2) DEFAULT 0,

    -- [FIX] Restored — blueprint Section 27 calls for weekend and long-stay
    -- pricing tiers, and min_stay_nights is required by the Match hard-filter
    -- query (a property with a 3-night minimum shouldn't match a 2-night
    -- request).
    weekend_price_per_night DECIMAL(12, 2),
    long_stay_price_per_night DECIMAL(12, 2),
    min_stay_nights         SMALLINT NOT NULL DEFAULT 1,

    -- Amenities: kept as structured booleans (dev team's choice) rather than
    -- a tag table. Trade-off worth knowing: adding a NEW *scored* amenity
    -- later needs a migration, not just new data. Acceptable for MVP scope.
    has_247_power           BOOLEAN DEFAULT false,
    has_wifi                BOOLEAN DEFAULT false,
    has_pool                BOOLEAN DEFAULT false,
    has_parking             BOOLEAN DEFAULT false,
    has_water               BOOLEAN DEFAULT false,
    power_setup_details     TEXT,
    other_amenities         JSONB DEFAULT '[]',
    house_rules             JSONB DEFAULT '[]',

    check_in_time           TIME,
    check_out_time          TIME,
    check_in_method         VARCHAR(100),

    verification_status     verification_status_enum DEFAULT 'pending',
    listing_status          listing_status_enum DEFAULT 'draft',

    avg_rating              DECIMAL(3, 2),
    review_count            INTEGER DEFAULT 0,

    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_properties_search ON properties(district, verification_status, listing_status);
CREATE INDEX idx_properties_bedrooms_price ON properties(bedrooms, base_price_per_night);

-- [FIX] Restored — there was no table anywhere to store property photos,
-- despite photos being required for verification, listing pages, and
-- WhatsApp match results throughout the blueprint. This was the single
-- biggest gap in the previous draft.
CREATE TABLE property_images (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
    url         TEXT NOT NULL,
    is_cover    BOOLEAN DEFAULT false,
    sort_order  SMALLINT DEFAULT 0,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_property_images_property ON property_images(property_id);

-- Verification workflow / audit trail (dev team's structured-checklist
-- approach kept as-is — it's a better pattern than an all-JSONB blob).
CREATE TABLE property_verifications (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id         UUID REFERENCES properties(id) NOT NULL,
    agent_id            UUID REFERENCES agents(id),
    visit_date          DATE NOT NULL,

    -- [FIX] Now uses the dedicated outcome enum instead of
    -- verification_status_enum. See enum definition above for why.
    outcome             verification_outcome_enum NOT NULL,

    power_verified      BOOLEAN DEFAULT false,
    wifi_speed_mbps     INTEGER,
    security_rating     INTEGER,
    general_notes       TEXT,
    internal_flags      JSONB,

    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Recommended app-layer flow (not enforced by a trigger, to keep the two
-- steps deliberately separate — see prior note on verification vs publish):
--   1. Agent visits property, inserts a property_verifications row.
--   2. If outcome = 'approved', app sets properties.verification_status = 'approved'.
--   3. A SEPARATE admin action later sets properties.listing_status = 'published'.

CREATE TABLE availability_blocks (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id     UUID REFERENCES properties(id) NOT NULL,
    start_date      DATE NOT NULL,
    end_date        DATE NOT NULL,
    reason          availability_reason_enum DEFAULT 'owner_blocked',
    reservation_id  UUID,

    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT valid_dates CHECK (end_date > start_date)
);

CREATE INDEX idx_availability_property_dates ON availability_blocks(property_id, start_date, end_date);

-- ----------------------------------------------------------------------------
-- 3. CUSTOMER REQUESTS & MATCHES
-- ----------------------------------------------------------------------------

CREATE TABLE requests (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id             UUID REFERENCES customers(id),

    guest_name              VARCHAR(255),
    guest_phone             VARCHAR(50),

    -- [FIX] Restored — see request_type_enum / request_channel_enum above.
    type                    request_type_enum NOT NULL DEFAULT 'match',
    channel                 request_channel_enum NOT NULL DEFAULT 'website',

    desired_district        VARCHAR(100),
    check_in                DATE,
    check_out               DATE,
    guest_count             INTEGER,
    min_bedrooms            INTEGER,
    max_budget_per_night    DECIMAL(12, 2),

    preferences             JSONB DEFAULT '[]',
    raw_prompt              TEXT,

    status                  request_status_enum DEFAULT 'new',
    assigned_agent_id       UUID REFERENCES agents(id),

    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_requests_status_agent ON requests(status, assigned_agent_id);

CREATE TABLE request_matches (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id          UUID REFERENCES requests(id) NOT NULL,
    property_id         UUID REFERENCES properties(id) NOT NULL,

    match_score         DECIMAL(5, 2) NOT NULL,
    category            VARCHAR(50),
    agent_notes         TEXT,

    customer_reaction   VARCHAR(50),

    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_request_matches_request ON request_matches(request_id);

-- ----------------------------------------------------------------------------
-- 4. RESERVATIONS & PAYMENTS
-- ----------------------------------------------------------------------------

CREATE TABLE reservations (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reference_code              VARCHAR(12) UNIQUE NOT NULL,
    property_id                 UUID REFERENCES properties(id) NOT NULL,

    customer_id                 UUID REFERENCES customers(id),
    guest_name                  VARCHAR(255) NOT NULL,
    guest_phone                 VARCHAR(50) NOT NULL,
    guest_email                 VARCHAR(255),

    check_in                    DATE NOT NULL,
    check_out                   DATE NOT NULL,
    guest_count                 INTEGER NOT NULL,
    special_requests            TEXT,

    nightly_rate_applied        DECIMAL(12, 2) NOT NULL,
    total_nights                INTEGER NOT NULL,
    cleaning_fee_applied        DECIMAL(10, 2) DEFAULT 0,
    total_amount                DECIMAL(12, 2) NOT NULL,

    status                      reservation_status_enum DEFAULT 'pending',

    originating_request_id      UUID REFERENCES requests(id),

    created_at                  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_reservation_dates CHECK (check_out > check_in)
);

-- reference_code (e.g. HAL-1A2B3C) should be generated in the application
-- layer at insert time — simplest place to guarantee human-friendly,
-- collision-checked codes without a Postgres sequence/trigger dependency.

ALTER TABLE availability_blocks
ADD CONSTRAINT fk_availability_reservation
FOREIGN KEY (reservation_id) REFERENCES reservations(id);

CREATE INDEX idx_reservations_property_dates ON reservations(property_id, check_in, check_out);

CREATE TABLE payments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reservation_id      UUID REFERENCES reservations(id) NOT NULL,
    amount              DECIMAL(12, 2) NOT NULL,
    method              VARCHAR(50),
    status              payment_status_enum DEFAULT 'pending',
    processor_reference VARCHAR(255),
    notes               TEXT,

    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 5. CHANNEL-AGNOSTIC CONVERSATIONS
-- ----------------------------------------------------------------------------

CREATE TABLE conversations (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id         UUID REFERENCES customers(id),
    reservation_id      UUID REFERENCES reservations(id),
    guest_phone         VARCHAR(50),
    assigned_agent_id   UUID REFERENCES agents(id),

    primary_channel     conversation_channel_enum DEFAULT 'website',
    is_open             BOOLEAN DEFAULT true,

    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE messages (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id         UUID REFERENCES conversations(id) NOT NULL,
    sender_type             VARCHAR(50) NOT NULL,
    sender_id               UUID,

    content                 TEXT,
    channel                 conversation_channel_enum NOT NULL,
    external_message_id     VARCHAR(255),
    read_at                 TIMESTAMP WITH TIME ZONE,

    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at);

-- [FIX] Idempotency guard: without this, a WhatsApp webhook retry (which
-- WILL happen — providers retry on any slow/ambiguous response) duplicates
-- the message in the thread. Partial unique index skips NULLs so
-- website/agent-authored messages (which have no external_message_id)
-- aren't affected.
CREATE UNIQUE INDEX idx_messages_dedup
    ON messages(channel, external_message_id)
    WHERE external_message_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 6. REVIEWS & FEEDBACK
-- ----------------------------------------------------------------------------

CREATE TABLE reviews (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reservation_id          UUID REFERENCES reservations(id) UNIQUE NOT NULL,
    property_id             UUID REFERENCES properties(id) NOT NULL,

    overall_rating          INTEGER CHECK (overall_rating BETWEEN 1 AND 5) NOT NULL,
    cleanliness             INTEGER CHECK (cleanliness BETWEEN 1 AND 5),
    accuracy                INTEGER CHECK (accuracy BETWEEN 1 AND 5),
    power_reliability       INTEGER CHECK (power_reliability BETWEEN 1 AND 5),

    -- [FIX] Restored — blueprint Section 31 explicitly lists these as
    -- review dimensions; only 3 of 7 survived in the previous draft.
    wifi                    INTEGER CHECK (wifi BETWEEN 1 AND 5),
    location_rating         INTEGER CHECK (location_rating BETWEEN 1 AND 5),
    checkin_experience      INTEGER CHECK (checkin_experience BETWEEN 1 AND 5),
    host_responsiveness     INTEGER CHECK (host_responsiveness BETWEEN 1 AND 5),

    public_comment          TEXT,
    private_feedback        TEXT,

    created_at              TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reviews_property ON reviews(property_id);

-- ----------------------------------------------------------------------------
-- TRIGGERS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION update_property_rating()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE properties
    SET avg_rating = (
        SELECT ROUND(AVG(overall_rating)::numeric, 2)
        FROM reviews
        WHERE property_id = NEW.property_id
    ),
    review_count = (
        SELECT COUNT(*)
        FROM reviews
        WHERE property_id = NEW.property_id
    )
    WHERE id = NEW.property_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_property_rating
AFTER INSERT OR UPDATE ON reviews
FOR EACH ROW
EXECUTE FUNCTION update_property_rating();
