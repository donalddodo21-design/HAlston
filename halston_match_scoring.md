# Halston Match — Scoring Logic (Merged V1 & V2 Spec)

This algorithm combines the V2 dynamic decay concepts (budget and bedroom scaling) with the critical product blueprint requirements from V1 (explicitly restoring baseline Power Reliability scoring, which is a key differentiator in this market).

It is intentionally **not machine learning** — it's a deterministic weighted score, cheap to compute, easy to debug, and good enough to replace manual matching from day one. Swap in ML later once you have booking outcome data to train against (Phase 4).

---

## Step 1 — Hard filters (disqualify, don't score)

A property is **not eligible** for a request if any of these fail:

1. `verification_status = 'approved'` AND `listing_status = 'published'`
2. `max_guests >= request.guests_count`
3. No overlapping row in `availability_blocks` for the requested date range
4. `min_stay_nights <= (check_out - check_in)`
5. `bedrooms >= request.bedrooms_needed` (Fewer bedrooms than requested strictly excludes)

Run these as a SQL `WHERE` / pre-filter query — never compute a score for a property the customer can't actually book. 

---

## Step 2 — Weighted score (0–100) for each surviving property

| Component        | Weight | Logic |
|-------------------|:------:|-------|
| **Location match**| 25 | Exact `district` match = 25. Included adjacent district map logic for partial credit (10 pts). Otherwise 0. |
| **Budget fit**    | 20 | Full 20 if `base_price_per_night` <= `max_budget`. Linearly decays to 0 as price exceeds `max_budget` by up to 30%. |
| **Bedroom fit**   | 10 | Exact bedrooms needed = 10. +1 bedroom = 5. +2 or more = 2. Negative is filtered out upstream. |
| **Power (Crucial)**| 20 | Explicit check for `has_247_power`. Yes = 20, No = 5 (baseline/intermittent grid). Restored from V1 as this is a primary driver for Nigerian shortlets. |
| **Amenity match** | 15 | `(matched amenities / requested amenities) × 15`. If the customer requested zero specific amenities, award full 15 (nothing to fail). |
| **Quality signal**| 10 | `(avg_rating / 5) × 10`. If `review_count = 0`, default to 7/10 so new inventory isn't penalized to zero. |

**Total = sum of components, max 100.**

Return the **top N** sorted by score descending, ties broken by `review_count` descending.

---

## Step 3 — Persist the result

Insert one row per returned property into `request_matches` (`request_id`, `property_id`, `match_score`, `category`). This provides a permanent record of what the customer was shown (useful for future ML model training logic).

---

## Reference implementation (JavaScript, framework-agnostic)

```javascript
/**
 * scoreProperty — computes a 0-100 match score for one property against
 * one request. Assumes property passed hard filters.
 *
 * @param {Object} property
 * @param {Object} request
 * @returns {number} score 0-100
 */
function scoreProperty(property, request) {
  let score = 0;

  // --- Location (25 pts) ---
  const propDist = normalize(property.district);
  const reqDist = normalize(request.desired_district);
  
  if (propDist === reqDist) {
    score += 25;
  } else if (isAdjacentDistrict(propDist, reqDist)) {
    score += 10;
  }

  // --- Budget fit (20 pts) ---
  const price = property.base_price_per_night;
  const maxBudget = request.max_budget_per_night;
  
  if (maxBudget == null) {
    score += 20; 
  } else if (price <= maxBudget) {
    score += 20; 
  } else {
    // Linear decay up to 30% over budget
    const overshoot = (price - maxBudget) / maxBudget; 
    const decay = Math.max(0, 1 - (overshoot / 0.30)); 
    score += 20 * decay;
  }

  // --- Bedroom match (10 pts) ---
  if (request.min_bedrooms) {
    const bedDiff = property.bedrooms - request.min_bedrooms;
    if (bedDiff === 0) score += 10;
    else if (bedDiff === 1) score += 5;
    else if (bedDiff >= 2) score += 2;
    // < 0 is blocked by upstream filter
  } else {
    score += 10;
  }

  // --- Power Infrastructure (20 pts) ---
  // Restored: Power is too critical to lump into generic amenities
  if (property.has_247_power) {
    score += 20;
  } else {
    score += 5; 
  }

  // --- Amenity match (15 pts) ---
  // Filter out power preferences if they requested it, as it's scored separately above
  const rawPreferences = request.preferences || [];
  const requested = rawPreferences.filter(p => !['power', '247_power'].includes(normalize(p)));
  
  if (requested.length === 0) {
    score += 15;
  } else {
    // We treat structured keys and 'other_amenities' array equally
    const matched = requested.filter((a) => {
      return property[`has_${a}`] === true || (property.other_amenities && property.other_amenities.includes(a));
    }).length;
    score += (matched / requested.length) * 15;
  }

  // --- Quality signal (10 pts) ---
  if (property.review_count > 0 && property.avg_rating != null) {
    score += (property.avg_rating / 5) * 10;
  } else {
    score += 7; // neutral default for unreviewed inventory
  }

  return Math.round(score * 100) / 100;
}

/**
 * rankProperties — scores a list of hard-filtered properties and
 * returns the top N sorted by score desc, review_count as tiebreaker.
 */
function rankProperties(properties, request, topN = 4) {
  return properties
    .map((p) => {
        const score = scoreProperty(p, request);
        let category = 'Alternative';
        if (score >= 85) category = 'Best Match';
        else if (score >= 70) category = 'Strong Match';
        else if (p.base_price_per_night <= (request.max_budget_per_night * 0.8)) category = 'Budget Match';
        
        return { property: p, score: score, category: category };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.property.review_count || 0) - (a.property.review_count || 0);
    })
    .slice(0, topN);
}

function normalize(str) {
  return (str || "").trim().toLowerCase();
}

function isAdjacentDistrict(d1, d2) {
    const adjacencies = {
        'jahi': ['maitama', 'gwarinpa', 'mabushi'],
        'wuse 2': ['maitama', 'wuse zone 6', 'garki'],
        'asokoro': ['guzape', 'central area']
    };
    return adjacencies[d1]?.includes(d2) || adjacencies[d2]?.includes(d1);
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
  AND p.bedrooms >= :min_bedrooms
  AND p.min_stay_nights <= (:check_out::date - :check_in::date)
  AND NOT EXISTS (
    SELECT 1 FROM availability_blocks ab
    WHERE ab.property_id = p.id
      AND ab.start_date < :check_out
      AND ab.end_date > :check_in
  );
```
