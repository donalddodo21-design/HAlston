# Halston API Contract Addition — Property Details

Corrected version of the Property Details spec. Reconciled against `halston_schema.sql` and `halston_api_contract.md`.

---

## 1. Endpoint

```
GET /api/properties/{property_id}
```

Returns full customer-facing details for one property. Only properties that are `verification_status = 'approved'` **and** `listing_status = 'published'` are returned.

---

## 2. Response shape

```json
{
  "property_id": "b1000000-0000-0000-0000-000000000001",
  "title": "The Jahi Horizon 2-Bedroom",
  "property_type": "apartment",

  "location": {
    "district": "jahi",
    "city": "Abuja",
    "state": "FCT",
    "country": "Nigeria",
    "display_address": "Jahi, Abuja",
    "latitude": 9.0833,
    "longitude": 7.4167
  },

  "bedrooms": 2,
  "bathrooms": 2.5,
  "max_guests": 4,

  "description": "A cozy, newly built apartment in the heart of Jahi...",

  "pricing": {
    "currency": "NGN",
    "nightly_price": 120000,
    "weekend_price": 130000,
    "long_stay_price": null,
    "cleaning_fee": 0,
    "min_stay_nights": 1
  },

  "images": [
    { "url": "https://...", "is_cover": true, "sort_order": 1 },
    { "url": "https://...", "is_cover": false, "sort_order": 2 }
  ],

  "amenities": ["wifi", "parking", "reliable_power"],

  "power": {
    "has_247_power": true,
    "setup_details": "15KVA Inverter + Estate Generator (24/7)"
  },

  "water_available": true,

  "house_rules": ["No smoking indoors", "No parties or events"],

  "check_in": { "time": "14:00", "method": "host_assisted" },
  "check_out": { "time": "12:00" },

  "verification": {
    "verified": true,
    "verified_at": "2026-09-15"
  },

  "rating": {
    "avg_rating": 5.0,
    "review_count": 1
  },

  "match_context": null
}
```

---

## 3. Field-by-field Notes

| Field | Notes |
|---|---|
| `property_id` | Real UUID matching `properties.id`. |
| `title` | Renamed to `title` to match Match contract. |
| `location.district` | Same lowercase values Match uses (`jahi`, `wuse 2`, etc.). |
| `location.city/state/country` | Hardcoded constants for MVP (`"Abuja"`, `"FCT"`, `"Nigeria"`). |
| `location.display_address` | Returning only a general display string (district + city), not literal address until booked. |
| `pricing.nightly_price` | Maps to schema `base_price_per_night`. |
| `images[].is_cover` / `sort_order` | Maps to `property_images`. |
| `amenities` | Lowercase snake_case tags matching Match contract. |
| `water_available` | Maps to `properties.has_water`. |
| `house_rules` | Maps to `properties.house_rules`. |
| `check_in` / `check_out` | Maps to schema check-in time and methods. |
| `verification.verified` / `verified_at` | Derived from `verification_status = 'approved'` and `property_verifications`. |

---

## 4. Verification

Do not add a new `status` column. 
The backend query filters on both `verification_status = 'approved' AND listing_status = 'published'`.

---

## 5. Match context (optional enhancement)

```
GET /api/properties/{property_id}?match_request_id={request_id}
```

```json
"match_context": {
  "category": "best_match",
  "amenities_matched": ["parking", "reliable_power"],
  "amenities_missing": ["pool"]
}
```

---

## 6. Availability check

```
GET /api/properties/{property_id}/availability?check_in=YYYY-MM-DD&check_out=YYYY-MM-DD
```

```json
{
  "property_id": "b1000000-0000-0000-0000-000000000001",
  "check_in": "2026-09-18",
  "check_out": "2026-09-20",
  "available": true,
  "nightly_price": 145000,
  "total_nights": 2,
  "total_amount": 290000
}
```

**Must use the exact same availability query and pricing calculation as `POST /api/reservations`.**

---

## 7. Reservation handoff

"Reserve this stay" on the Details page feeds `property_id` + `check_in`/`check_out`/`guest_count` straight into the existing `POST /api/reservations`. No parallel reservation path.
