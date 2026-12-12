"""
test_admin_api.py — End-to-end verification of the Halston Admin & Agent Control Room API.
"""
import sys
import os
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from seed import seed_db
from main import app
from config import ADMIN_ACCESS_PIN

seed_db(reset=True)
client = TestClient(app)
HEADERS = {"X-Admin-Key": ADMIN_ACCESS_PIN}


def run_tests():
    # 1. Auth gate check
    r_unauth = client.get("/api/admin/overview")
    assert r_unauth.status_code == 401
    r_login = client.post("/api/admin/login", json={"pin": ADMIN_ACCESS_PIN})
    assert r_login.status_code == 200 and r_login.json()["authenticated"] is True
    print("✓ 1. Staff PIN authentication gate verified")

    # 2. Overview KPIs
    r_ov = client.get("/api/admin/overview", headers=HEADERS)
    assert r_ov.status_code == 200
    kpis = r_ov.json()["kpis"]
    assert kpis["active_properties"] == 11
    assert kpis["pending_verification"] == 1
    assert kpis["pending_reservations"] == 1
    assert kpis["unassigned_concierge"] == 1
    assert kpis["active_agents"] == 2
    print("✓ 2. GET /api/admin/overview -> KPIs accurate")

    # 3. No verification -> no listing guard
    r_bad_pub = client.patch(
        "/api/admin/properties/prop_draft/listing-status",
        headers=HEADERS,
        json={"listing_status": "published"},
    )
    assert r_bad_pub.status_code == 400
    print("✓ 3. Unverified publish blocked (400 Bad Request)")

    # 4. Separate Verification Audit vs Publishing (halston_admin_verification.md)
    r_ver = client.post(
        "/api/admin/properties/prop_draft/verify",
        headers=HEADERS,
        json={
            "agent_id": "ag000000-0000-0000-0000-000000000001",
            "visit_date": "2026-12-11",
            "outcome": "approved",
            "power_verified": True,
            "wifi_speed_mbps": 140,
            "security_rating": 4,
            "general_notes": "Clean apartment, ATS switch tested under 3 seconds.",
            "publish_immediately": False,
        },
    )
    assert r_ver.status_code == 200
    assert r_ver.json()["verification_status"] == "approved"
    assert r_ver.json()["listing_status"] != "published"
    print("✓ 4a. Verification approved without auto-publishing (separate steps honored)")

    r_pub = client.patch(
        "/api/admin/properties/prop_draft/listing-status",
        headers=HEADERS,
        json={"listing_status": "published"},
    )
    assert r_pub.status_code == 200 and r_pub.json()["listing_status"] == "published"
    print("✓ 4b. Separate admin Publish step succeeded -> live in inventory")

    # 5. Reservation confirmation & cancellation releasing dates
    r_conf = client.patch(
        "/api/admin/reservations/res-demo-001/status",
        headers=HEADERS,
        json={"status": "confirmed"},
    )
    assert r_conf.status_code == 200
    assert r_conf.json()["status"] == "confirmed"
    assert r_conf.json()["payment_status"] == "paid"
    print("✓ 5a. Reservation confirmed & marked paid")

    # Verify Jan 15-17 is currently blocked on prop_h
    r_av_blk = client.get("/api/properties/prop_h/availability?check_in=2027-01-15&check_out=2027-01-17&guests=2")
    assert r_av_blk.json()["available"] is False

    # Cancel -> must automatically delete availability_block!
    r_canc = client.patch(
        "/api/admin/reservations/res-demo-001/status",
        headers=HEADERS,
        json={"status": "cancelled", "payment_status": "refunded"},
    )
    assert r_canc.status_code == 200 and r_canc.json()["status"] == "cancelled"
    r_av_open = client.get("/api/properties/prop_h/availability?check_in=2027-01-15&check_out=2027-01-17&guests=2")
    assert r_av_open.json()["available"] is True
    print("✓ 5b. Cancelling reservation automatically released its blocked dates")

    # 6. Assign agent to Concierge request
    r_assign = client.patch(
        "/api/admin/requests/req-demo-con-001",
        headers=HEADERS,
        json={"assigned_agent_id": "ag000000-0000-0000-0000-000000000002"},
    )
    assert r_assign.status_code == 200 and r_assign.json()["status"] == "assigned"
    print("✓ 6. Agent assigned to Concierge request (status transitioned new -> assigned)")

    # 7. Manual maintenance availability block add + delete
    r_blk_add = client.post(
        "/api/admin/properties/prop_a/availability",
        headers=HEADERS,
        json={"start_date": "2027-02-01", "end_date": "2027-02-04", "reason": "maintenance"},
    )
    assert r_blk_add.status_code == 201
    blk_id = r_blk_add.json()["id"]
    r_blk_del = client.delete(f"/api/admin/availability/{blk_id}", headers=HEADERS)
    assert r_blk_del.status_code == 200
    print("✓ 7. Manual availability block create & delete verified")

    # Re-seed clean state
    seed_db(reset=True)
    print("\n==================================================")
    print("ALL ADMIN / AGENT CONTROL ROOM API TESTS PASSED!")
    print("==================================================")


if __name__ == "__main__":
    run_tests()
