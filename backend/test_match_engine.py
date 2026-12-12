import sys
import os
from database import SessionLocal
from schemas.nlp import NLPRequestSchema, LocationSchema, PropertyRequirementsSchema, DatesSchema, BudgetSchema, FeaturesSchema, BedroomConstraintEnum
from services.match_engine import MatchEngine
import datetime

db = SessionLocal()

def run_test(name, request_schema):
    print(f"\n{'='*50}\nTEST: {name}\n{'='*50}")
    matches = MatchEngine.run(db, request_schema)
    if not matches:
        print("RESULT: No exact match (Controlled Relaxation Triggered)")
    else:
        for m in matches:
            print(f"[{m.category.upper()}] {m.title} - Score: {m.score}")
            print(f"  Price: {m.nightly_price} | Dist: {m.district} | Beds: {m.bedrooms} | Guests: {m.max_guests}")
            print(f"  Reasons: {m.match_reasons}")
            if m.tradeoffs:
                print(f"  Tradeoffs: {m.tradeoffs}")
            print("-" * 30)

# Test 1: 2BR Jahi under 150k
req1 = NLPRequestSchema(
    request_id="t1", source="website",
    location=LocationSchema(required=["Jahi"]),
    property_requirements=PropertyRequirementsSchema(bedrooms_requested=2, bedroom_constraint=BedroomConstraintEnum.exact),
    budget=BudgetSchema(max_amount=150000),
    dates=DatesSchema(raw_input="")
)
run_test("Test 1: 2BR Jahi under 150k", req1)

# Test 2: 2BR Jahi under 150k with parking required
req2 = NLPRequestSchema(
    request_id="t2", source="website",
    location=LocationSchema(required=["Jahi"]),
    property_requirements=PropertyRequirementsSchema(bedrooms_requested=2),
    budget=BudgetSchema(max_amount=150000),
    features=FeaturesSchema(required_amenities=["parking"]),
    dates=DatesSchema(raw_input="")
)
run_test("Test 2: 2BR Jahi under 150k with parking required", req2)

# Test 3: 2BR Jahi or Jabi (preferred vs alternative)
req3 = NLPRequestSchema(
    request_id="t3", source="website",
    location=LocationSchema(preferred=["Jahi"], alternatives=["Jabi"]),
    property_requirements=PropertyRequirementsSchema(bedrooms_requested=2),
    dates=DatesSchema(raw_input="")
)
run_test("Test 3: 2BR Jahi (preferred) or Jabi (alternative)", req3)

# Test 4: 2BR for 6 guests
req4 = NLPRequestSchema(
    request_id="t4", source="website",
    property_requirements=PropertyRequirementsSchema(bedrooms_requested=2, guests=6),
    dates=DatesSchema(raw_input="")
)
run_test("Test 4: 2BR for 6 guests", req4)

# Test 5: 2BR Jahi Sept 20-23 (Should exclude Prop G)
req5 = NLPRequestSchema(
    request_id="t5", source="website",
    location=LocationSchema(required=["Jahi"]),
    property_requirements=PropertyRequirementsSchema(bedrooms_requested=2),
    dates=DatesSchema(check_in=datetime.date(2026, 9, 20), check_out=datetime.date(2026, 9, 23), raw_input="")
)
run_test("Test 5: 2BR Jahi Sept 20-23", req5)

# Test 6: No exact match
req6 = NLPRequestSchema(
    request_id="t6", source="website",
    location=LocationSchema(required=["Gwarinpa"]),
    dates=DatesSchema(raw_input="")
)
run_test("Test 6: No exact match (Gwarinpa)", req6)
