# Halston Match — API Contract (Frontend ↔ Backend)

This is the agreed shape of data between the Match Wizard UI and the backend. Frontend devs build against this. Backend devs implement against this. Neither side should need to read the other's code to know what to send or expect.

---

## 1. `POST /api/requests` — Submit a Match request

The Wizard collects district → dates → guests → bedrooms → budget → preferences, then submits all of it at once as a single request. Don't submit step-by-step — collect the whole thing client-side, submit once, so a half-finished wizard never creates a dangling `requests` row.

### Request body

```json
{
  "type": "match",
  "channel": "website",
  "contact": {
    "name": "Amaka Obi",
    "phone": "+2348030009999",
    "email": "amaka@example.com"
  },
  "desired_district": "jahi",
  "check_in": "2026-09-18",
  "check_out": "2026-09-20",
  "guest_count": 4,
  "min_bedrooms": 2,
  "max_budget_per_night": 150000,
  "preferences": ["pool", "parking", "reliable_power"],
  "raw_prompt": null
}
```

Notes:
- `contact` is required even for guests — there is no logged-in-only path. If a session/customer_id exists, the backend attaches it; the wizard itself never needs to know or care.
- `raw_prompt` is populated only when the request originates from the natural-language box instead of the structured wizard fields — send `null` from the Wizard, send the typed sentence from the NLP entry point. Same endpoint, same table, different entry path.
- `district` values must match the lowercase district strings already used in `properties.district` (`jahi`, `wuse 2`, `maitama`, `asokoro`, `jabi`, `garki`, ...). Frontend should treat this as a fixed enum/dropdown, not free text — free text here is what natural language search is for.

### Response — `201 Created`

```json
{
  "request_id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
  "status": "matched",
  "matches": [
    {
      "property_id": "b1000000-0000-0000-0000-000000000001",
      "category": "best_match",
      "score": 91.5,
      "title": "The Jahi Horizon 2-Bedroom",
      "district": "jahi",
      "bedrooms": 2,
      "max_guests": 4,
      "nightly_price": 120000,
      "cover_image_url": "https://images.unsplash.com/photo-...",
      "avg_rating": 5.0,
      "review_count": 1,
      "amenities_matched": ["parking", "reliable_power"],
      "amenities_missing": ["pool"]
    }
  ]
}
```

### Response — `200 OK` (Zero Matches)

Never return an empty array with no explanation — the Wizard needs to show the customer *something actionable*, not a dead end.

```json
{
  "request_id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
  "status": "no_matches",
  "matches": [],
  "suggestion": "no_properties_in_district",
  "fallback_action": "offer_concierge"
}
```

`suggestion` reasons: `no_properties_in_district`, `no_availability_for_dates`, `budget_too_low`, `capacity_too_high`.
`fallback_action` is always `"offer_concierge"`.

---

## 2. Field-level contract notes

| Field | Rule |
|---|---|
| `category` | `best_match`, `strong_match`, `budget_match`, `alternative`. Drives UI badges. Backend assigns based on rank position. |
| `score` | 0–100, **never shown to the customer directly**. |
| `amenities_matched` / `amenities_missing` | Lets UI show "✓ Parking · Missing: Pool" without frontend deriving from raw lists. |
| `cover_image_url` | Always present. Backend owns the placeholder fallback logic. |
| `avg_rating` / `review_count` | Frontend must handle `null` rating as "New listing" badge, not "0 stars." |
| Dates | Always `YYYY-MM-DD`, no time component, no timezone math on frontend. |

---

## 3. `POST /api/reservations` — Reserve a matched property

### Request body

```json
{
  "request_id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
  "property_id": "b1000000-0000-0000-0000-000000000001",
  "check_in": "2026-09-18",
  "check_out": "2026-09-20",
  "guest_count": 4,
  "guest": {
    "name": "Amaka Obi",
    "phone": "+2348030009999",
    "email": "amaka@example.com"
  },
  "special_requests": null
}
```

### Response — `201 Created`

```json
{
  "reservation_id": "e1a2b3c4-...",
  "reference_code": "HAL-7X9K2M",
  "status": "pending",
  "total_amount": 240000,
  "nightly_rate_applied": 120000,
  "total_nights": 2
}
```
*Frontend should show "Reservation received — we'll confirm shortly," as MVP payments are off-platform.*

### Error — `409 Conflict` (Date Collision)

```json
{
  "error": "dates_unavailable",
  "message": "These dates were just booked by another guest."
}
```
*Frontend should catch this specific error and route back to Match with the same criteria.*

---

## 4. Review checklist

- [ ] Backend never returns `category` outside the fixed enum.
- [ ] Frontend uses a dropdown/fixed values for `district`.
- [ ] Backend re-checks availability at write time for `POST /api/reservations`.
- [ ] `score` is entirely hidden and never rendered on customer-facing screens.
