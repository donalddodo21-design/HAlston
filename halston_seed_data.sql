-- ============================================================================
-- HALSTON MVP — SEED DATA SCRIPT
-- ============================================================================
-- Run this after running 'halston_schema.sql' to populate the database
-- with realistic Abuja properties and test data for the Match Engine.
-- ============================================================================

-- 1. Create Partners (Property Owners/Managers)
INSERT INTO partners (id, company_name, primary_contact_name, email, phone_number, status)
VALUES 
    ('a1000000-0000-0000-0000-000000000001', 'Abuja Luxury Stays', 'Chinedu Eze', 'chinedu@abujaluxury.com', '+2348030001111', 'active'),
    ('a2000000-0000-0000-0000-000000000002', 'Capital Haven Shortlets', 'Amina Yusuf', 'amina@capitalhaven.ng', '+2348030002222', 'active');

-- 2. Create Properties (Coverage: Jahi, Wuse 2, Asokoro, Maitama, Jabi)
INSERT INTO properties (
    id, partner_id, title, description, property_type, district, address, 
    bedrooms, bathrooms, max_guests, base_price_per_night, weekend_price_per_night, 
    min_stay_nights, has_247_power, has_wifi, has_pool, has_parking, 
    power_setup_details, other_amenities, has_water, house_rules,
    check_in_time, check_out_time, check_in_method,
    verification_status, listing_status
) VALUES 
-- Property A: Budget-friendly 2BR in Jahi (Good power, no pool)
(
    'b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
    'The Jahi Horizon 2-Bedroom', 'A cozy, newly built apartment in the heart of Jahi. Perfect for short business trips.',
    'apartment', 'jahi', '14 Horizon Boulevard, Jahi, Abuja',
    2, 2.5, 4, 120000, 130000, 1, 
    true, true, false, true, 
    '15KVA Inverter + Estate Generator (24/7)', '["security", "workspace", "smart_tv"]', true, '["No smoking indoors", "No parties"]',
    '14:00', '12:00', 'host_assisted',
    'approved', 'published'
),
-- Property B: Premium 3BR in Wuse 2 (Pool, 24/7 Power, high price, 2 night min)
(
    'b2000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001',
    'Wuse 2 Oasis - 3BR Premium', 'Luxury in Wuse 2. Walkable to major restaurants, armed security, massive pool.',
    'apartment', 'wuse 2', '7 Aminu Kano Crescent (Off), Wuse 2, Abuja',
    3, 3.5, 6, 250000, 280000, 2, 
    true, true, true, true, 
    'Dedicated 100KVA Gen + Solar Hybrid', '["security", "workspace", "smart_tv", "gym", "elevator"]', true, '["No parties"]',
    '15:00', '11:00', 'self_check_in',
    'approved', 'published'
),
-- Property C: 1BR Studio in Maitama (Business focus, high price)
(
    'b3000000-0000-0000-0000-000000000003', 'a2000000-0000-0000-0000-000000000002',
    'Maitama Executive Suite', 'Quiet, ultra-secure studio inside Maitama ideal for consultants.',
    'apartment', 'maitama', '22 Gana Street Extension, Maitama',
    1, 1.0, 2, 140000, 140000, 1, 
    true, true, false, true, 
    'Central Maitama Grid + 50KVA Backup', '["security", "workspace", "smart_tv", "chef_kitchen"]', true, '["No smoking"]',
    '14:00', '12:00', 'host_assisted',
    'approved', 'published'
),
-- Property D: 4BR Villa in Asokoro (Family/Wedding block, very expensive)
(
    'b4000000-0000-0000-0000-000000000004', 'a2000000-0000-0000-0000-000000000002',
    'The Asokoro Villa Collection', 'Stunning 4 bedroom detached villa. Huge parking space, ideal for wedding preparations.',
    'villa', 'asokoro', '10 Thomas Sankara Street, Asokoro, Abuja',
    4, 4.5, 8, 450000, 500000, 2, 
    true, true, true, true, 
    'Solar + 2x 250KVA Estate Gens', '["security", "workspace", "gym", "bq", "chef_kitchen"]', true, '["No loud music after 10PM"]',
    '14:00', '12:00', 'host_assisted',
    'approved', 'published'
),
-- Property E: 2BR in Jabi (Alternative to Jahi for budget matching)
(
    'b5000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000001',
    'Lakeside 2BR Jabi', 'Close to Jabi Lake Mall, great views, reliable but not 100% 24/7 power.',
    'apartment', 'jabi', '4 Lake View Court, Jabi',
    2, 2.0, 4, 95000, 95000, 1, 
    false, true, true, true, -- has_247_power is false
    'Estate Gen only (6PM to 8AM)', '["security", "lake_view"]', true, '["No smoking"]',
    '14:00', '12:00', 'self_check_in',
    'approved', 'published'
),
-- Property F: Unverified 2BR in Garki (To test that Match Engine ignores it)
(
    'b6000000-0000-0000-0000-000000000006', 'a2000000-0000-0000-0000-000000000002',
    'Garki Central 2BR', 'Nice unit, pending checks.',
    'apartment', 'garki', '12 Garki Market Road',
    2, 2.0, 4, 80000, 80000, 1, 
    false, false, false, false, 
    null, '[]', false, '[]',
    null, null, null,
    'pending', 'draft' -- Should not show up in searches
);

-- 3. Create placeholder Property Images (Using Unsplash placeholders)
INSERT INTO property_images (property_id, url, is_cover, sort_order)
VALUES 
    -- Jahi 2BR
    ('b1000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267', true, 1),
    ('b1000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1540518614846-7eded433c457', false, 2),
    -- Wuse 2 3BR
    ('b2000000-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9', true, 1),
    ('b2000000-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a', false, 2),
    -- Maitama Studio
    ('b3000000-0000-0000-0000-000000000003', 'https://images.unsplash.com/photo-1502672260266-1c1ff2d3c2ac', true, 1);

-- 4. Create dummy Reservations (To populate historical data & reviews)
INSERT INTO reservations (
    id, reference_code, property_id, guest_name, guest_phone, check_in, check_out, 
    guest_count, nightly_rate_applied, total_nights, total_amount, status
) VALUES 
    (
        'c1000000-0000-0000-0000-000000000001', 'HAL-A1B2C3', 'b1000000-0000-0000-0000-000000000001',
        'John Doe', '+2348000000001', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE - INTERVAL '7 days',
        2, 120000, 3, 360000, 'completed'
    ),
    (
        'c2000000-0000-0000-0000-000000000002', 'HAL-D4E5F6', 'b2000000-0000-0000-0000-000000000002',
        'Jane Smith', '+2348000000002', CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE - INTERVAL '2 days',
        4, 250000, 3, 750000, 'completed'
    );

-- 5. Trigger Reviews (This will automatically update properties.avg_rating via the trigger)
INSERT INTO reviews (
    reservation_id, property_id, overall_rating, cleanliness, accuracy, power_reliability, public_comment
) VALUES 
    (
        'c1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001',
        5, 5, 5, 5, 'Great stay in Jahi, inverter carried us through.'
    ),
    (
        'c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000002',
        4, 5, 4, 3, 'Massive pool, but the generator took 5 mins to switch over once.'
    );

-- 6. Add Availability Blocks (To test Match Engine Hard-Filters)
INSERT INTO availability_blocks (property_id, start_date, end_date, reason)
VALUES 
    -- Block the Asokoro Villa for the upcoming weekend (Maintenance)
    ('b4000000-0000-0000-0000-000000000004', CURRENT_DATE, CURRENT_DATE + INTERVAL '4 days', 'maintenance');

-- NOTE: Now test the SQL query from halston_match_scoring.md:
-- The Maitama Studio, Jahi 2BR, and Wuse 2 3BR should be ready to match based on user filters. 
