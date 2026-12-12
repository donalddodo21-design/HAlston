"""
seed.py — Curated Abuja shortlet inventory & edge-case test dataset for Halston.

Run:
    python seed.py          # seeds only if empty
    python seed.py --reset  # drops and recreates tables with fresh curated data
"""
import sys
import datetime
from sqlalchemy.orm import Session
from database import SessionLocal, engine, Base
from models import (
    Agent,
    Partner,
    Property,
    PropertyImage,
    PropertyVerification,
    AvailabilityBlock,
    Request,
    Reservation,
    PartnerStatus,
    VerificationStatus,
    VerificationOutcome,
    ListingStatus,
    AvailabilityReason,
    RequestType,
    RequestChannel,
    RequestStatus,
    ReservationStatus,
    PaymentStatus,
)


def seed_db(reset: bool = False):
    if reset:
        print("Dropping existing tables...")
        Base.metadata.drop_all(bind=engine)

    print("Creating tables...")
    Base.metadata.create_all(bind=engine)

    db: Session = SessionLocal()

    if not reset and db.query(Property).count() > 0:
        print("Database already seeded. Pass --reset to re-seed.")
        db.close()
        return

    print("Seeding partners, agents, and verified Abuja residences...")

    partner_1 = Partner(
        id="a1000000-0000-0000-0000-000000000001",
        company_name="Abuja Luxury Stays",
        primary_contact_name="Chinedu Eze",
        email="chinedu@abujaluxury.com",
        phone_number="+2348030001111",
        status=PartnerStatus.active,
    )
    partner_2 = Partner(
        id="a2000000-0000-0000-0000-000000000002",
        company_name="Capital Haven Residences",
        primary_contact_name="Amina Yusuf",
        email="amina@capitalhaven.ng",
        phone_number="+2348030002222",
        status=PartnerStatus.active,
    )
    agent_1 = Agent(
        id="ag000000-0000-0000-0000-000000000001",
        first_name="Mercy",
        last_name="Adebayo",
        email="mercy@halston.ng",
        role="match_specialist",
        is_active=True,
    )
    agent_2 = Agent(
        id="ag000000-0000-0000-0000-000000000002",
        first_name="Tobi",
        last_name="Adeyemi",
        email="tobi@halston.ng",
        role="concierge_lead",
        is_active=True,
    )
    db.add_all([partner_1, partner_2, agent_1, agent_2])
    db.commit()

    properties_data = [
        # prop_a: Benchmark 2BR in Jahi — ₦140k, parking, 24/7 power, Wi-Fi
        {
            "id": "prop_a",
            "partner_id": partner_1.id,
            "title": "The Halston Residence, Jahi",
            "district": "Jahi",
            "address": "14 Horizon Boulevard, Jahi, Abuja",
            "geo_lat": 9.0833,
            "geo_lng": 7.4167,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.5,
            "max_guests": 4,
            "base_price_per_night": 140000,
            "weekend_price_per_night": 150000,
            "long_stay_price_per_night": 125000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "15KVA Solar Inverter + Estate Backup Generator (24/7)",
            "other_amenities": ["security", "workspace", "smart_tv", "kitchen", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or unregistered events",
                "Quiet hours from 10:00 PM to 7:00 AM",
                "Valid government ID required at check-in",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "A calm, bright two-bedroom residence in Jahi outfitted with quiet inverter backup, "
                "120 Mbps fibre Wi-Fi, a dedicated work desk, and gated estate security. "
                "Suited to business travellers, couples, and small families who want reliable basics."
            ),
            "avg_rating": 4.9,
            "review_count": 14,
            "verified_date": datetime.date(2026, 9, 15),
            "wifi_mbps": 120,
            "images": [
                "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_b: Value 2BR in Jahi — ₦95k, no parking
        {
            "id": "prop_b",
            "partner_id": partner_1.id,
            "title": "Jahi Courtyard Suite",
            "district": "Jahi",
            "address": "8 Olive Close, Jahi, Abuja",
            "geo_lat": 9.0811,
            "geo_lng": 7.4201,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.0,
            "max_guests": 4,
            "base_price_per_night": 95000,
            "weekend_price_per_night": 100000,
            "long_stay_price_per_night": 85000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": False,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "10KVA Inverter + Estate Generator (24/7)",
            "other_amenities": ["security", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or events",
                "Maximum of 4 overnight guests",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "self_check_in",
            "description": (
                "An understated, well-kept two-bedroom apartment in Jahi with dependable 24/7 "
                "inverter power, fast ride-hailing access, and daily housekeeping. Note that "
                "on-compound parking is not available at this building."
            ),
            "avg_rating": 4.6,
            "review_count": 9,
            "verified_date": datetime.date(2026, 9, 10),
            "wifi_mbps": 80,
            "images": [
                "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1540518614846-7eded433c457?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_c: 3BR in Jahi — ₦145k, parking, power, 6 guests
        {
            "id": "prop_c",
            "partner_id": partner_1.id,
            "title": "The Horizon 3-Bedroom Residence",
            "district": "Jahi",
            "address": "21 Cedar Lane, Jahi, Abuja",
            "geo_lat": 9.0850,
            "geo_lng": 7.4190,
            "property_type": "apartment",
            "bedrooms": 3,
            "bathrooms": 3.5,
            "max_guests": 6,
            "base_price_per_night": 145000,
            "weekend_price_per_night": 160000,
            "long_stay_price_per_night": 130000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": True,
            "has_water": True,
            "power_setup_details": "Solar Hybrid + 60KVA Standby Generator (24/7)",
            "other_amenities": ["security", "workspace", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No loud music after 10:00 PM",
                "Pool hours: 7:00 AM to 9:00 PM",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "Spacious three-bedroom residence built for families and visiting teams. "
                "Includes a full dining lounge, equipped kitchen, private parking for two cars, "
                "and residents-only pool access."
            ),
            "avg_rating": 4.8,
            "review_count": 11,
            "verified_date": datetime.date(2026, 9, 18),
            "wifi_mbps": 150,
            "images": [
                "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_d: 2BR in Jabi — ₦135k, parking, pool, power
        {
            "id": "prop_d",
            "partner_id": partner_1.id,
            "title": "Jabi Lakeview Terrace",
            "district": "Jabi",
            "address": "4 Lake View Court, Jabi, Abuja",
            "geo_lat": 9.0705,
            "geo_lng": 7.4240,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.0,
            "max_guests": 4,
            "base_price_per_night": 135000,
            "weekend_price_per_night": 145000,
            "long_stay_price_per_night": 120000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": True,
            "has_water": True,
            "power_setup_details": "Dedicated Inverter + 100KVA Estate Generator (24/7)",
            "other_amenities": ["security", "workspace", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or events",
                "Respect estate quiet hours after 10:00 PM",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "self_check_in",
            "description": (
                "Five minutes from Jabi Lake and Jabi Lake Mall, this quiet two-bedroom terrace "
                "pairs a calm interior with practical convenience: pool access, private parking, "
                "and uninterrupted 24/7 estate power."
            ),
            "avg_rating": 4.9,
            "review_count": 18,
            "verified_date": datetime.date(2026, 9, 12),
            "wifi_mbps": 140,
            "images": [
                "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_e: 2BR in Maitama — ₦150k, parking, power, quiet
        {
            "id": "prop_e",
            "partner_id": partner_2.id,
            "title": "Maitama Diplomatic Suite",
            "district": "Maitama",
            "address": "22 Gana Street Extension, Maitama, Abuja",
            "geo_lat": 9.0882,
            "geo_lng": 7.4934,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.5,
            "max_guests": 4,
            "base_price_per_night": 150000,
            "weekend_price_per_night": 165000,
            "long_stay_price_per_night": 138000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "Maitama Dedicated Line + 50KVA Soundproof Generator + Inverter",
            "other_amenities": ["security", "workspace", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or commercial photography",
                "Strict visitor sign-in at security gate",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "Discreet, diplomatic-grade privacy in Maitama, minutes from Transcorp Hilton and "
                "embassies. Outfitted with acoustic glazing, a full study desk, 200 Mbps fibre "
                "internet, and 24-hour uniformed estate security."
            ),
            "avg_rating": 5.0,
            "review_count": 21,
            "verified_date": datetime.date(2026, 9, 20),
            "wifi_mbps": 200,
            "images": [
                "https://images.unsplash.com/photo-1502672260266-1c1ff2d3c2ac?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1615873968403-89e068629265?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_f: Top-floor 2BR in Jahi — ₦160k
        {
            "id": "prop_f",
            "partner_id": partner_1.id,
            "title": "The Atelier Penthouse, Jahi",
            "district": "Jahi",
            "address": "3B Skyline Crescent, Jahi, Abuja",
            "geo_lat": 9.0865,
            "geo_lng": 7.4150,
            "property_type": "penthouse",
            "bedrooms": 2,
            "bathrooms": 2.5,
            "max_guests": 4,
            "base_price_per_night": 160000,
            "weekend_price_per_night": 175000,
            "long_stay_price_per_night": 145000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": True,
            "has_water": True,
            "power_setup_details": "20KVA Lithium Solar + Automated Estate Generator (24/7)",
            "other_amenities": ["security", "workspace", "gym", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or events",
                "Check-out promptly by 12:00 PM",
            ],
            "check_in_time": datetime.time(15, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "An architectural top-floor apartment in Jahi with open sunset views, a private "
                "terrace, rooftop pool access, and 20KVA lithium solar power backup."
            ),
            "avg_rating": 4.9,
            "review_count": 7,
            "verified_date": datetime.date(2026, 9, 22),
            "wifi_mbps": 180,
            "images": [
                "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600573472591-ee6b68d14c68?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_g: 2BR in Jahi — ₦130k, blocked Sept 20-23
        {
            "id": "prop_g",
            "partner_id": partner_2.id,
            "title": "Jahi Parkview Apartment",
            "district": "Jahi",
            "address": "19 Parkview Drive, Jahi, Abuja",
            "geo_lat": 9.0822,
            "geo_lng": 7.4178,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.0,
            "max_guests": 4,
            "base_price_per_night": 130000,
            "weekend_price_per_night": 140000,
            "long_stay_price_per_night": 115000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "15KVA Inverter + Estate Standby Generator (24/7)",
            "other_amenities": ["security", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No pets allowed",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "self_check_in",
            "description": (
                "Bright, restful two-bedroom residence overlooking greenery in Jahi. "
                "Equipped with dedicated parking, high-speed internet, and full housekeeping support."
            ),
            "avg_rating": 4.7,
            "review_count": 6,
            "verified_date": datetime.date(2026, 9, 14),
            "wifi_mbps": 100,
            "blocked_range": (datetime.date(2026, 9, 20), datetime.date(2026, 9, 23)),
            "images": [
                "https://images.unsplash.com/photo-1616137466211-f939a420be84?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_h: 3BR in Wuse 2 — ₦220k, pool, gym, 6 guests
        {
            "id": "prop_h",
            "partner_id": partner_1.id,
            "title": "Wuse 2 Oasis 3-Bedroom Suite",
            "district": "Wuse 2",
            "address": "7 Aminu Kano Crescent (Off), Wuse 2, Abuja",
            "geo_lat": 9.0765,
            "geo_lng": 7.4760,
            "property_type": "apartment",
            "bedrooms": 3,
            "bathrooms": 3.5,
            "max_guests": 6,
            "base_price_per_night": 220000,
            "weekend_price_per_night": 245000,
            "long_stay_price_per_night": 195000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": True,
            "has_water": True,
            "power_setup_details": "Dedicated 100KVA Gen + Solar Hybrid (24/7)",
            "other_amenities": ["security", "workspace", "gym", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties or events",
                "Complimentary housekeeping every 48 hours",
            ],
            "check_in_time": datetime.time(15, 0),
            "check_out_time": datetime.time(11, 0),
            "check_in_method": "host_assisted",
            "description": (
                "Quiet Wuse 2 residence steps from Aminu Kano dining and cafés. Includes a swimming "
                "pool, private fitness room, uniformed gate security, and generous living spaces "
                "for families and visiting teams."
            ),
            "avg_rating": 4.9,
            "review_count": 16,
            "verified_date": datetime.date(2026, 9, 19),
            "wifi_mbps": 200,
            "images": [
                "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_i: 1BR Studio in Wuse 2 — ₦110k
        {
            "id": "prop_i",
            "partner_id": partner_2.id,
            "title": "The Adetokunbo Executive Loft",
            "district": "Wuse 2",
            "address": "15 Adetokunbo Ademola Crescent, Wuse 2, Abuja",
            "geo_lat": 9.0789,
            "geo_lng": 7.4820,
            "property_type": "apartment",
            "bedrooms": 1,
            "bathrooms": 1.5,
            "max_guests": 2,
            "base_price_per_night": 110000,
            "weekend_price_per_night": 120000,
            "long_stay_price_per_night": 98000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "Solar Inverter + 80KVA Estate Backup (24/7)",
            "other_amenities": ["security", "workspace", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "self_check_in",
            "description": (
                "Quiet one-bedroom loft in Wuse 2 built for solo and work travel. Outfitted with "
                "an ergonomic desk, 180 Mbps Starlink Wi-Fi, espresso corner, and keypad check-in."
            ),
            "avg_rating": None,
            "review_count": 0,
            "verified_date": datetime.date(2026, 10, 1),
            "wifi_mbps": 180,
            "images": [
                "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1560185127-6ed189bf02f4?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_j: 4BR Villa in Asokoro — ₦380k, pool, 8 guests
        {
            "id": "prop_j",
            "partner_id": partner_2.id,
            "title": "The Asokoro Sanctuary Villa",
            "district": "Asokoro",
            "address": "10 Thomas Sankara Street, Asokoro, Abuja",
            "geo_lat": 9.0480,
            "geo_lng": 7.5230,
            "property_type": "villa",
            "bedrooms": 4,
            "bathrooms": 4.5,
            "max_guests": 8,
            "base_price_per_night": 380000,
            "weekend_price_per_night": 420000,
            "long_stay_price_per_night": 340000,
            "cleaning_fee": 0,
            "min_stay_nights": 2,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": True,
            "has_water": True,
            "power_setup_details": "Full Solar Array + Dual 250KVA Estate Generators (24/7)",
            "other_amenities": ["security", "workspace", "gym", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No loud outdoor music after 10:00 PM",
                "No smoking indoors",
                "Minimum 2-night stay",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "An architectural four-bedroom detached villa in the hills of Asokoro with a "
                "private compound, swimming pool, chef's kitchen, and parking for five vehicles. "
                "Suited to family wedding stays and visiting executives."
            ),
            "avg_rating": 5.0,
            "review_count": 8,
            "verified_date": datetime.date(2026, 9, 25),
            "wifi_mbps": 220,
            "images": [
                "https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600585154363-67eb9e2e2099?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1600566753151-384129cf4e3e?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_k: 3BR in Garki — ₦185k, parking, power, 6 guests
        {
            "id": "prop_k",
            "partner_id": partner_1.id,
            "title": "Garki Heritage 3-Bedroom",
            "district": "Garki",
            "address": "18 Gimbiya Street, Area 11, Garki, Abuja",
            "geo_lat": 9.0335,
            "geo_lng": 7.4950,
            "property_type": "apartment",
            "bedrooms": 3,
            "bathrooms": 3.0,
            "max_guests": 6,
            "base_price_per_night": 185000,
            "weekend_price_per_night": 195000,
            "long_stay_price_per_night": 165000,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": True,
            "has_247_power": True,
            "has_wifi": True,
            "has_pool": False,
            "has_water": True,
            "power_setup_details": "15KVA Inverter + Estate Standby Generator (24/7)",
            "other_amenities": ["security", "workspace", "kitchen", "smart_tv", "ac"],
            "house_rules": [
                "No smoking indoors",
                "No parties",
            ],
            "check_in_time": datetime.time(14, 0),
            "check_out_time": datetime.time(12, 0),
            "check_in_method": "host_assisted",
            "description": (
                "Refined three-bedroom apartment in Garki Area 11, minutes from government ministries, "
                "business hubs, and fine dining. Spacious bedrooms, dedicated parking, and dependable 24/7 power."
            ),
            "avg_rating": 4.8,
            "review_count": 12,
            "verified_date": datetime.date(2026, 9, 17),
            "wifi_mbps": 130,
            "images": [
                "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1616486029423-aaa4789e8c9a?w=1200&auto=format&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1200&auto=format&fit=crop",
            ],
        },
        # prop_draft: Unverified draft (must NEVER be returned by Discover, Match, or Details!)
        {
            "id": "prop_draft",
            "partner_id": partner_2.id,
            "title": "Unverified Garki Draft Unit",
            "district": "Garki",
            "address": "12 Garki Market Road, Abuja",
            "geo_lat": 9.0300,
            "geo_lng": 7.4900,
            "property_type": "apartment",
            "bedrooms": 2,
            "bathrooms": 2.0,
            "max_guests": 4,
            "base_price_per_night": 80000,
            "weekend_price_per_night": 80000,
            "long_stay_price_per_night": None,
            "cleaning_fee": 0,
            "min_stay_nights": 1,
            "has_parking": False,
            "has_247_power": False,
            "has_wifi": False,
            "has_pool": False,
            "has_water": False,
            "power_setup_details": None,
            "other_amenities": [],
            "house_rules": [],
            "check_in_time": None,
            "check_out_time": None,
            "check_in_method": None,
            "description": "Pending Halston verification.",
            "avg_rating": None,
            "review_count": 0,
            "verification_status": VerificationStatus.pending,
            "listing_status": ListingStatus.draft,
            "images": [],
        },
    ]

    for item in properties_data:
        images = item.pop("images", [])
        blocked_range = item.pop("blocked_range", None)
        verified_date = item.pop("verified_date", None)
        wifi_mbps = item.pop("wifi_mbps", 100)
        ver_status = item.pop("verification_status", VerificationStatus.approved)
        list_status = item.pop("listing_status", ListingStatus.published)

        prop = Property(
            **item,
            verification_status=ver_status,
            listing_status=list_status,
        )
        db.add(prop)
        db.flush()

        for idx, url in enumerate(images):
            db.add(
                PropertyImage(
                    property_id=prop.id,
                    url=url,
                    is_cover=(idx == 0),
                    sort_order=idx + 1,
                )
            )

        if verified_date and ver_status == VerificationStatus.approved:
            db.add(
                PropertyVerification(
                    property_id=prop.id,
                    agent_id=agent_1.id,
                    visit_date=verified_date,
                    outcome=VerificationOutcome.approved,
                    power_verified=bool(prop.has_247_power),
                    wifi_speed_mbps=wifi_mbps,
                    security_rating=5,
                    general_notes="Physical inspection passed. Power, Wi-Fi, water, and interior verified.",
                )
            )

        if blocked_range:
            db.add(
                AvailabilityBlock(
                    property_id=prop.id,
                    start_date=blocked_range[0],
                    end_date=blocked_range[1],
                    reason=AvailabilityReason.owner_blocked,
                )
            )

    # Seed 1 sample pending reservation (on prop_h, non-conflicting future dates) & 1 sample Concierge request
    sample_res = Reservation(
        id="res-demo-001",
        reference_code="HAL-DEMO01",
        property_id="prop_h",
        guest_name="Kemi Adeola",
        guest_phone="+2348035550192",
        guest_email="kemi@example.com",
        check_in=datetime.date(2027, 1, 15),
        check_out=datetime.date(2027, 1, 17),
        guest_count=4,
        special_requests="Arriving around 5 PM from Lagos flight.",
        nightly_rate_applied=245000,
        total_nights=2,
        cleaning_fee_applied=0,
        total_amount=490000,
        status=ReservationStatus.pending,
        payment_status=PaymentStatus.pending,
    )
    db.add(sample_res)
    db.flush()
    db.add(
        AvailabilityBlock(
            property_id="prop_h",
            start_date=datetime.date(2027, 1, 15),
            end_date=datetime.date(2027, 1, 17),
            reason=AvailabilityReason.reservation,
            reservation_id=sample_res.id,
        )
    )
    db.add(
        Request(
            id="req-demo-con-001",
            reference_code="CON-DEMO1",
            guest_name="Dr. Sani Bello",
            guest_phone="+2348094440188",
            guest_email="sani.bello@example.com",
            type=RequestType.concierge,
            channel=RequestChannel.website,
            desired_district="Maitama",
            check_in=datetime.date(2027, 1, 22),
            check_out=datetime.date(2027, 1, 25),
            guest_count=10,
            min_bedrooms=3,
            max_budget_per_night=250000,
            preferences=["parking", "reliable_power", "quiet"],
            raw_prompt="We are 10 family members attending a wedding near Transcorp Hilton and need two nearby apartments.",
            status=RequestStatus.new,
        )
    )

    db.commit()
    print(f"Seed complete! Seeded {len(properties_data)} properties (11 published, 1 unverified draft), 2 agents, 1 sample reservation & 1 concierge request.")
    db.close()


if __name__ == "__main__":
    seed_db(reset="--reset" in sys.argv)
