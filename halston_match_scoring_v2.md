# Halston Match — Scoring Logic (Reference Spec)

This is the algorithm behind "Halston Match" (blueprint Sections 10, 48).
It is intentionally **not machine learning** — it's a deterministic weighted
score, cheap to compute, easy to debug, and good enough to replace manual
matching from day one. Swap in ML later once you have booking outcome data
to train against (Phase 4).

Port this into whatever language your stack uses — the logic below is the
spec; the JS at the bottom is a working reference implementation, not a
requirement to use JS.

---

## Step 1 — Hard filters (disqualify, don't score)

A property is **not eligible** for a request if any of these fail:

1. `verification_status = 'approved'` AND `listing_status = 'published'`
2. `max_guests >= request.guests_count`
3. No overlapping row in `availability_blocks` for the requested date range
4. `min_stay_nights <= (check_out - check_in)`

Run these as a SQL `WHERE` / pre-filter query — never compute a score for a
property the customer can't actually book. This keeps the scoring function
fast and keeps "why did you show me an unavailable property" bugs out.

---

## Step 2 — Weighted score (0–100) for each surviving property

| Component        | Weight | Logic |
|-------------------|:------:|-------|
| Location match     | 30 | Exact `location_area` match = 30. Otherwise 0 for MVP (add distance-based partial credit once lat/lng + a real "nearby areas" map exists). |
| Budget fit          | 25 | Full 25 if `nightly_price` is within `[budget_min, budget_max]`. Linearly decay to 0 as price exceeds `budget_max` by 30% or more. Price *below* `budget_min` still scores full marks (cheaper is never penalized). |
| Bedroom match       | 15 | Exact bedroom count requested = 15. One more bedroom than needed = 10 (still fine, slightly over-spec). Two+ more = 5. Fewer bedrooms than requested should already be filtered out upstream if it's a hard requirement — if not enforced as a hard filter, score 0. |
| Amenity match       | 20 | `(number of requested amenities the property has) / (number of amenities requested)` × 20. If the customer requested zero specific amenities, award full 20 (nothing to fail). |
| Quality signal      | 10 | `(avg_rating / 5) × 10`. If the property has no reviews yet (`review_count = 0`), default to 7/10 — new inventory shouldn't be penalized to zero, but shouldn't outrank proven properties either. |

**Total = sum of components, max 100.**

Return the **top N** (blueprint uses N=3–4) sorted by score descending, ties
broken by `review_count` descending (more-reviewed properties break ties —
slightly favors proven inventory).

---

## Step 3 — Persist the result

Insert one row per returned property into `request_matches` (`request_id`,
`property_id`, `score`, `rank`). This gives you:

- A permanent record of what the customer was shown (useful for disputes
  and for training a future ML model)
- A hook for agents to override — `agent_selected = true` on a row means a
  human deliberately picked/promoted that option, which is a strong future
  training signal ("system said X, human picked Y — why?")

---

## Reference implementation (JavaScript, framework-agnostic)

```javascript
/**
 * scoreProperty — computes a 0-100 match score for one property against
 * one request. Assumes the property has already passed hard filters
 * (availability, capacity, min-stay, verification/publish status).
 *
 * @param {Object} property - { location_area, nightly_price, bedrooms,
 *   amenities: string[], avg_rating: number|null, review_count: number }
 * @param {Object} request - { location_area, budget_min, budget_max,
 *   bedrooms_needed, preferences: string[] }
 * @returns {number} score 0-100
 */
function scoreProperty(property, request) {
  let score = 0;

  // --- Location (30 pts) ---
  if (normalize(property.location_area) === normalize(request.location_area)) {
    score += 30;
  }

  // --- Budget fit (25 pts) ---
  const price = property.nightly_price;
  const { budget_min, budget_max } = request;
  if (budget_max == null) {
    score += 25; // no budget ceiling given, don't penalize
  } else if (price <= budget_max) {
    score += 25; // covers "below budget_min is fine" case too
  } else {
    const overshoot = (price - budget_max) / budget_max; // e.g. 0.15 = 15% over
    const decay = Math.max(0, 1 - overshoot / 0.30); // hits 0 at 30% over budget
    score += 25 * decay;
  }

  // --- Bedroom match (15 pts) ---
  const bedDiff = property.bedrooms - request.bedrooms_needed;
  if (bedDiff === 0) score += 15;
  else if (bedDiff === 1) score += 10;
  else if (bedDiff > 1) score += 5;
  // bedDiff < 0 (fewer bedrooms than needed) should be filtered out upstream; score 0 if not.

  // --- Amenity match (20 pts) ---
  const requested = request.preferences || [];
  if (requested.length === 0) {
    score += 20;
  } else {
    const have = new Set(property.amenities || []);
    const matched = requested.filter((a) => have.has(a)).length;
    score += (matched / requested.length) * 20;
  }

  // --- Quality signal (10 pts) ---
  if (property.review_count > 0 && property.avg_rating != null) {
    score += (property.avg_rating / 5) * 10;
  } else {
    score += 7; // neutral default for unreviewed inventory
  }

  return Math.round(score * 100) / 100; // 2 decimal places
}

/**
 * rankProperties — scores a list of already-hard-filtered properties and
 * returns the top N sorted by score desc, review_count as tiebreaker.
 */
function rankProperties(properties, request, topN = 4) {
  return properties
    .map((p) => ({ property: p, score: scoreProperty(p, request) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.property.review_count || 0) - (a.property.review_count || 0);
    })
    .slice(0, topN);
}

function normalize(str) {
  return (str || "").trim().toLowerCase();
}

module.exports = { scoreProperty, rankProperties };
```

---

## Suggested hard-filter SQL (run before scoring)

```sql
SELECT p.*
FROM properties p
WHERE p.verification_status = 'approved'
  AND p.listing_status = 'published'
  AND p.max_guests >= :guests_count
  AND p.min_stay_nights <= (:check_out::date - :check_in::date)
  AND NOT EXISTS (
    SELECT 1 FROM availability_blocks ab
    WHERE ab.property_id = p.id
      AND ab.start_date < :check_out
      AND ab.end_date > :check_in
  );
```

Feed the resulting rows (with their amenities and review aggregates joined
in) into `rankProperties()`.

---

## Notes for later (Phase 4, not now)

- Add distance-based location scoring once lat/lng is populated and you
  define which areas are "adjacent" to which.
- Add a personalization term (Section 32) using `customers.preferences`
  once you have repeat customers — e.g. +5 if property matches their last
  booking's amenities.
- Once `request_matches.agent_selected` data accumulates, compare agent
  overrides against system rank — that's your training signal for moving
  past hand-tuned weights.
