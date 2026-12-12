"""
test_nlp_parser.py — 30+ realistic NLP parser test cases.

Run this BEFORE wiring the parser into the live Match Engine.

Usage:
    python tests/test_nlp_parser.py

Each test prints:
  - The raw customer input
  - The normalized structured output
  - A PASS/FAIL verdict based on expected key values

No database required. No Match Engine. Parser only.
"""
import sys
import os
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.nlp_parser import parse_request
from services.normalizer import normalize

# ANSI colors for terminal output
GREEN = "\033[92m"
RED   = "\033[91m"
YELLOW = "\033[93m"
RESET = "\033[0m"
BOLD  = "\033[1m"

pass_count = 0
fail_count = 0
skip_count = 0

def check(label, actual, expected):
    """Assert a single field matches expected value."""
    if actual == expected:
        return True
    print(f"    {RED}✗ {label}: expected {repr(expected)}, got {repr(actual)}{RESET}")
    return False


def run_test(name: str, text: str, assertions: dict):
    """
    Run a single test case.
    assertions: dict of { "field.path": expected_value }
    """
    global pass_count, fail_count
    print(f"\n{BOLD}[TEST] {name}{RESET}")
    print(f"  Input: \"{text}\"")

    try:
        parsed = parse_request(text)
        req = normalize(parsed)
    except ValueError as e:
        # Key not configured — skip gracefully
        if "OPENAI_API_KEY" in str(e):
            global skip_count
            skip_count += 1
            print(f"  {YELLOW}SKIPPED — API key not configured{RESET}")
            return
        print(f"  {RED}PARSE ERROR: {e}{RESET}")
        fail_count += 1
        return
    except Exception as e:
        print(f"  {RED}ERROR: {e}{RESET}")
        fail_count += 1
        return

    # Pretty print the parsed result
    print(f"  Location preferred: {req.location.preferred}")
    print(f"  Location alternatives: {req.location.alternatives}")
    print(f"  Location flexibility: {req.location.flexibility}")
    print(f"  Bedrooms: {req.property_requirements.bedrooms_requested} ({req.property_requirements.bedroom_constraint})")
    print(f"  Guests: {req.property_requirements.guests}")
    print(f"  Check-in: {req.dates.check_in} | Check-out: {req.dates.check_out} | Flexible: {req.dates.is_flexible}")
    print(f"  Budget max: {req.budget.max_amount}")
    print(f"  Required amenities: {req.features.required_amenities}")
    print(f"  Preferred amenities: {req.features.preferred_amenities}")
    print(f"  Required utilities: {req.features.required_utilities}")
    print(f"  Special requests: {req.special_requests}")
    print(f"  Needs clarification: {req.confidence_flags.needs_clarification}")

    # Run assertions
    field_map = {
        "location.preferred": req.location.preferred,
        "location.alternatives": req.location.alternatives,
        "location.flexibility": req.location.flexibility,
        "bedrooms": req.property_requirements.bedrooms_requested,
        "bedroom_constraint": req.property_requirements.bedroom_constraint.value,
        "guests": req.property_requirements.guests,
        "check_in": req.dates.check_in,
        "check_out": req.dates.check_out,
        "dates_flexible": req.dates.is_flexible,
        "budget_max": req.budget.max_amount,
        "required_amenities": req.features.required_amenities,
        "preferred_amenities": req.features.preferred_amenities,
        "required_utilities": req.features.required_utilities,
        "needs_clarification": req.confidence_flags.needs_clarification,
    }

    all_passed = True
    for field, expected in assertions.items():
        actual = field_map.get(field)
        if not check(field, actual, expected):
            all_passed = False

    if all_passed:
        print(f"  {GREEN}✓ PASS{RESET}")
        pass_count += 1
    else:
        print(f"  {RED}✗ FAIL{RESET}")
        fail_count += 1


# ─────────────────────────────────────────────
# TEST CASES
# ─────────────────────────────────────────────

# GROUP 1: Location extraction
run_test(
    "1. Single location, exact",
    "I need a 2 bedroom in Jahi for the weekend.",
    {"location.preferred": ["Jahi"], "bedrooms": 2}
)

run_test(
    "2. Two locations (or)",
    "Need a 2 bedroom in Jahi or Jabi, 4 guests.",
    {"location.preferred": ["Jahi"], "location.alternatives": ["Jabi"], "guests": 4}
)

run_test(
    "3. 'Around' modifier",
    "Somewhere around Maitama, 2 bed.",
    {"location.preferred": ["Maitama"], "location.flexibility": "nearby_ok"}
)

run_test(
    "4. Near a landmark",
    "I need something near Jabi lake resort.",
    {"location.flexibility": "nearby_ok"}
)

run_test(
    "5. Explicit flexibility",
    "Anywhere in Abuja, 2 bedrooms.",
    {"location.flexibility": "anywhere", "bedrooms": 2}
)

run_test(
    "6. No location mentioned",
    "I need a 2 bedroom for 4 people this weekend.",
    {"location.preferred": [], "needs_clarification": False}
)

# GROUP 2: Bedroom constraints
run_test(
    "7. Exact bedroom count",
    "I want a 2 bedroom apartment in Jahi.",
    {"bedrooms": 2, "bedroom_constraint": "exact"}
)

run_test(
    "8. Minimum bedroom count",
    "I need at least 3 bedrooms in Wuse 2.",
    {"bedrooms": 3, "bedroom_constraint": "minimum", "location.preferred": ["Wuse 2"]}
)

run_test(
    "9. Flexible bedroom count",
    "2 or 3 bedrooms in Garki would work.",
    {"bedrooms": 2, "bedroom_constraint": "flexible", "location.preferred": ["Garki"]}
)

# GROUP 3: Guest count
run_test(
    "10. Large group",
    "Need 3 bedroom in Garki for 6 people Friday to Sunday, around 200k.",
    {"bedrooms": 3, "guests": 6, "location.preferred": ["Garki"], "budget_max": 200000}
)

run_test(
    "11. Family trip",
    "Coming with my family of 5 next weekend, need something in Maitama.",
    {"guests": 5, "location.preferred": ["Maitama"]}
)

# GROUP 4: Date extraction
run_test(
    "12. This weekend",
    "I need a 2 bedroom in Jahi this weekend.",
    {"bedrooms": 2, "location.preferred": ["Jahi"], "dates_flexible": False}
)

run_test(
    "13. Next weekend",
    "Looking for something in Wuse 2 next weekend.",
    {"location.preferred": ["Wuse 2"], "dates_flexible": False}
)

run_test(
    "14. Flexible dates",
    "Sometime next month, 2 bed in Jahi.",
    {"bedrooms": 2, "location.preferred": ["Jahi"], "dates_flexible": True}
)

run_test(
    "15. No dates mentioned",
    "I need a quiet 2 bedroom in Asokoro.",
    {"location.preferred": ["Asokoro"], "check_in": None, "check_out": None}
)

# GROUP 5: Budget
run_test(
    "16. Budget in shorthand",
    "Need a 2 bedroom in Jahi, budget around 150k.",
    {"budget_max": 150000}
)

run_test(
    "17. Budget with 'under'",
    "2 bedroom under 200k in Maitama.",
    {"budget_max": 200000, "location.preferred": ["Maitama"]}
)

run_test(
    "18. No budget mentioned",
    "Need a 2 bedroom in Jahi this weekend.",
    {"budget_max": None}
)

run_test(
    "19. High budget (premium)",
    "Looking for something premium in Maitama, budget around 500k.",
    {"budget_max": 500000, "location.preferred": ["Maitama"]}
)

# GROUP 6: Amenity extraction
run_test(
    "20. Parking required",
    "I need a 2 bedroom in Jahi with parking. Parking is a must.",
    {"required_amenities": ["parking"]}
)

run_test(
    "21. Power preferred",
    "2 bedroom in Jabi, preferably with good power.",
    {"required_utilities": ["power"]}
)

run_test(
    "22. Multiple amenities",
    "I need parking and a pool in Maitama, 3 bedrooms.",
    {"location.preferred": ["Maitama"], "bedrooms": 3}
)

run_test(
    "23. Power expressed informally",
    "No NEPA issues please, 2 bedroom in Jahi.",
    {"required_utilities": ["power"], "location.preferred": ["Jahi"]}
)

run_test(
    "24. Good internet",
    "Need somewhere with strong wifi, 2 bed in Wuse 2.",
    {"preferred_amenities": ["wifi"], "location.preferred": ["Wuse 2"]}
)

# GROUP 7: Pidgin / informal language
run_test(
    "25. Nigerian Pidgin",
    "Guy abeg I need 2bed in Jahi this weekend for 4",
    {"location.preferred": ["Jahi"], "bedrooms": 2, "guests": 4}
)

run_test(
    "26. Casual shorthand",
    "Anywhere jabi or jahi, 2 rooms, 4 ppl, under 120k",
    {"budget_max": 120000, "guests": 4, "bedrooms": 2}
)

# GROUP 8: Ambiguity & clarification
run_test(
    "27. Too vague",
    "I need a place.",
    {"needs_clarification": True}
)

run_test(
    "28. Vague but parseable",
    "I need a nice 2 bedroom in Jahi.",
    {"bedrooms": 2, "location.preferred": ["Jahi"], "check_in": None}
)

run_test(
    "29. Group trip edge case",
    "I need somewhere for 10 people, maybe two apartments close together.",
    {"guests": 10}
)

run_test(
    "30. Special request preserved",
    "2 bedroom in Jahi, but I need it to be very quiet and away from busy roads.",
    {"location.preferred": ["Jahi"], "bedrooms": 2}
)

# GROUP 9: Full-sentence comprehensive
run_test(
    "31. Complete request",
    "I need a 2 bedroom in Jahi this weekend for 4 people, under 150k, with parking and good power.",
    {
        "location.preferred": ["Jahi"],
        "bedrooms": 2,
        "guests": 4,
        "budget_max": 150000,
        "required_amenities": ["parking"],
        "required_utilities": ["power"],
        "dates_flexible": False
    }
)

run_test(
    "32. Preferred + alternative with amenities",
    "Need a 2 bedroom in Jahi, but Jabi is fine too. Must have parking. This weekend.",
    {
        "location.preferred": ["Jahi"],
        "location.alternatives": ["Jabi"],
        "required_amenities": ["parking"],
        "bedrooms": 2
    }
)

run_test(
    "33. Family, next month, flexible dates",
    "Coming with family next month, need something with at least 3 bedrooms around Maitama, quiet area.",
    {
        "location.preferred": ["Maitama"],
        "location.flexibility": "nearby_ok",
        "bedrooms": 3,
        "bedroom_constraint": "minimum",
        "dates_flexible": True
    }
)

# ─────────────────────────────────────────────
# SUMMARY
# ─────────────────────────────────────────────
total = pass_count + fail_count + skip_count
print(f"\n{'='*50}")
print(f"{BOLD}PARSER TEST RESULTS{RESET}")
print(f"{'='*50}")
print(f"  {GREEN}PASS:   {pass_count}{RESET}")
print(f"  {RED}FAIL:   {fail_count}{RESET}")
print(f"  {YELLOW}SKIPPED: {skip_count} (API key not configured){RESET}")
print(f"  TOTAL:  {total}")
print(f"{'='*50}")

if skip_count > 0:
    print(f"\n{YELLOW}To run live tests: set OPENAI_API_KEY in backend/.env and re-run.{RESET}")
if fail_count > 0:
    print(f"\n{RED}Review failed tests above. Calibrate the system prompt in nlp_parser.py if needed.{RESET}")
elif fail_count == 0 and skip_count == 0:
    print(f"\n{GREEN}All tests passed. Parser is ready to connect to the Match Engine.{RESET}")
