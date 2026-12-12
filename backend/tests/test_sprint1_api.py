"""
test_sprint1_api.py — End-to-end verification of all Sprint 1 backend APIs:
  - GET  /health
  - POST /api/parse (parse_only, full match, clarification loop with context, controlled relaxation)
  - POST /api/requests (structured Match Wizard request)
  - GET  /api/properties (Discover filters + unverified draft exclusion)
  - GET  /api/properties/{id} (Property Details contract + 404 on draft + match_request_id context)
  - GET  /api/properties/{id}/availability (blocked dates, open dates, weekend pricing)
  - POST /api/reservations (real DB persistence, 409 double-booking guard, back-to-back check-in)
  - GET  /api/reservations/{reference_code} (guest reference lookup)
  - POST /api/concierge (unified DB persistence + WhatsApp handoff URL)
  - POST /api/partners/submit (pending + draft only, never leaks to Discover)
"""
import sys
import os
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from seed import seed_db
from main import app

# Start from a clean seeded DB
seed_db(reset=True)
client = TestClient(app)


def run_all():
    # 1. Health check
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["nlp_provider"] == "local", r.text
    print("✓ 1. /health -> healthy (nlp_provider=local)")

    # 2. Discover — verify 10 published properties, draft NEVER leaked
    r = client.get("/api/properties")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 11, f"Expected 11 published, got {data['total']}"
    ids = [p["property_id"] for p in data["properties"]]
    assert "prop_draft" not in ids, "Unverified draft leaked into Discover!"
    print(f"✓ 2. GET /api/properties -> {data['total']} verified residences, draft excluded")

    # 3. Discover filtering (Jahi + parking + max_price 150k)
    r = client.get("/api/properties?district=Jahi&amenities=parking&max_price=150000")
    assert r.status_code == 200
    filtered_ids = {p["property_id"] for p in r.json()["properties"]}
    assert "prop_a" in filtered_ids and "prop_b" not in filtered_ids and "prop_f" not in filtered_ids
    print(f"✓ 3. Discover filters -> {sorted(filtered_ids)}")

    # 4. Property Details — 404 on unverified draft, 200 full contract on prop_a
    r_draft = client.get("/api/properties/prop_draft")
    assert r_draft.status_code == 404, f"Expected 404 on draft, got {r_draft.status_code}"
    r_prop = client.get("/api/properties/prop_a")
    assert r_prop.status_code == 200
    pd = r_prop.json()
    assert pd["title"] == "The Halston Residence, Jahi"
    assert pd["water_available"] is True
    assert pd["verification"]["verified"] is True
    assert len(pd["images"]) == 3
    assert len(pd["house_rules"]) >= 3
    print("✓ 4. GET /api/properties/{id} -> full contract verified & 404 on unverified draft")

    # 5. Parse -> parse_only ("Got It" screen) + clarification loop with context merging
    r1 = client.post("/api/parse", json={
        "text": "I need a 2 bedroom in Jahi with parking and good power",
        "parse_only": False,
    })
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["status"] == "clarification_needed", d1
    assert "dates" in d1["missing_fields"]
    print("✓ 5a. Clarification loop triggered when dates missing")

    r2 = client.post("/api/parse", json={
        "text": "this weekend under 150k for 4 people",
        "context": d1["parsed_so_far"],
        "parse_only": False,
    })
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["status"] == "matched", d2
    assert len(d2["matches"]) >= 1
    assert d2["matches"][0]["property_id"] in ("prop_a", "prop_g")
    assert d2["request_id"] is not None
    assert "wa.me/2349133908617" in d2["whatsapp_url"]
    print(f"✓ 5b. Clarification merged -> matched {len(d2['matches'])} stay(s), top: {d2['matches'][0]['title']}")

    # 5c. Verify Property Details returns match_context when passed match_request_id!
    top_id = d2["matches"][0]["property_id"]
    r_ctx = client.get(f"/api/properties/{top_id}?match_request_id={d2['request_id']}")
    assert r_ctx.status_code == 200
    assert r_ctx.json()["match_context"] is not None
    assert len(r_ctx.json()["match_context"]["match_reasons"]) > 0
    print("✓ 5c. GET /api/properties/{id}?match_request_id=... -> match_context hydrated from DB")

    # 6. Controlled relaxation when 0 exact matches (e.g. 2BR in Jahi under ₦80k)
    r_relax = client.post("/api/parse", json={
        "text": "I need a 2 bedroom in Jahi this weekend under 80k",
        "parse_only": False,
    })
    assert r_relax.status_code == 200
    dr = r_relax.json()
    assert dr["status"] == "no_matches", dr
    assert dr["suggestion_code"] == "budget_too_low", dr
    assert len(dr["relaxed_alternatives"]) >= 1, "Expected controlled relaxation alternatives!"
    assert dr["relaxed_alternatives"][0]["category"] == "alternative"
    print(f"✓ 6. Controlled relaxation -> status=no_matches, code={dr['suggestion_code']}, {len(dr['relaxed_alternatives'])} alternative(s)")

    # 7. Availability check — blocked Sept 20-23 on prop_g vs available open dates with weekend pricing
    r_blk = client.get("/api/properties/prop_g/availability?check_in=2026-09-20&check_out=2026-09-22&guests=2")
    assert r_blk.status_code == 200 and r_blk.json()["available"] is False
    r_open = client.get("/api/properties/prop_a/availability?check_in=2026-12-18&check_out=2026-12-20&guests=4")
    assert r_open.status_code == 200
    av = r_open.json()
    assert av["available"] is True
    # Dec 18 (Fri) & Dec 19 (Sat) are weekend nights -> 150k * 2 = 300k!
    assert av["total_nights"] == 2 and av["total_amount"] == 300000, av
    print(f"✓ 7. Availability + weekend pricing verified (Fri-Sun total: ₦{av['total_amount']:,})")

    # 8. Real Reservation persistence + 409 double-booking guard + back-to-back allowed + lookup
    res_payload = {
        "property_id": "prop_a",
        "check_in": "2026-12-18",
        "check_out": "2026-12-20",
        "guest_count": 4,
        "guest": {"name": "Amaka Obi", "phone": "+2348030009999", "email": "amaka@example.com"},
        "request_id": d2["request_id"],
    }
    r_book = client.post("/api/reservations", json=res_payload)
    assert r_book.status_code == 201, r_book.text
    bk = r_book.json()
    assert bk["reference_code"].startswith("HAL-")
    assert bk["total_amount"] == 300000
    assert bk["status"] == "pending"
    print(f"✓ 8a. POST /api/reservations -> created {bk['reference_code']} (₦{bk['total_amount']:,})")

    # Duplicate booking on overlapping dates MUST return 409 Conflict
    r_dup = client.post("/api/reservations", json=res_payload)
    assert r_dup.status_code == 409 and r_dup.json()["error"] == "dates_unavailable", r_dup.text
    print("✓ 8b. Double-booking guard -> 409 Conflict (dates_unavailable)")

    # Back-to-back booking starting on checkout day (Dec 20-22) MUST succeed!
    r_b2b = client.post("/api/reservations", json={
        **res_payload,
        "check_in": "2026-12-20",
        "check_out": "2026-12-22",
    })
    assert r_b2b.status_code == 201, r_b2b.text
    print(f"✓ 8c. Back-to-back check-in on checkout day allowed -> {r_b2b.json()['reference_code']}")

    # Guest booking lookup by reference code
    r_lookup = client.get(f"/api/reservations/{bk['reference_code']}")
    assert r_lookup.status_code == 200 and r_lookup.json()["guest_name"] == "Amaka Obi"
    print("✓ 8d. GET /api/reservations/{ref} -> guest lookup works")

    # 9. Concierge request
    r_con = client.post("/api/concierge", json={
        "name": "Tunde Bakare",
        "phone": "+2348091112222",
        "message": "We need 3 apartments near Maitama for a family wedding (12 guests).",
        "desired_district": "Maitama",
        "guest_count": 12,
    })
    assert r_con.status_code == 201
    con = r_con.json()
    assert con["reference_code"].startswith("CON-")
    assert "wa.me/2349133908617" in con["whatsapp_url"]
    print(f"✓ 9. POST /api/concierge -> logged {con['reference_code']} + WhatsApp handoff URL")

    # 10. Partner property submission (must stay pending + draft, never appear in Discover)
    r_part = client.post("/api/partners/submit", json={
        "owner_name": "Ibrahim Musa",
        "company_name": "Guzape Heights Ltd",
        "email": "ibrahim@guzapeheights.ng",
        "phone": "+2348023334444",
        "property_title": "Guzape Hilltop 3BR",
        "district": "Guzape",
        "address": "42 Hilltop Close, Guzape",
        "bedrooms": 3,
        "bathrooms": 3.5,
        "max_guests": 6,
        "nightly_price": 210000,
        "has_247_power": True,
        "has_wifi": True,
        "has_parking": True,
    })
    assert r_part.status_code == 201
    prt = r_part.json()
    assert prt["verification_status"] == "pending" and prt["listing_status"] == "draft"
    # Verify Discover total is STILL 10 (newly submitted draft is NOT published!)
    r_disc_after = client.get("/api/properties")
    assert r_disc_after.json()["total"] == 11, "Submitted partner draft leaked into public Discover!"
    print("✓ 10. POST /api/partners/submit -> saved as pending/draft, blocked from public Discover")

    # Reset DB to clean seeded state after tests
    seed_db(reset=True)
    print("\n==================================================")
    print("ALL SPRINT 1 BACKEND INTEGRATION TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    run_all()
