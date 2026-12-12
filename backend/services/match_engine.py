"""
match_engine.py — Halston Intelligent Match Engine.

Pipeline:
  1. Hard Requirements (published, verified, guest capacity, bedrooms, required location/amenities/utilities)
  2. Authoritative Availability & Real Stay Pricing (via services/pricing.py)
  3. Bounded Soft Preference Scoring (preferred/alternative/nearby location, amenities, rating, bounded value)
  4. Explanation Generation (match_reasons + tradeoffs) & Dynamic Presentation Categories
  5. Controlled Relaxation Fallback (when 0 exact matches exist, identifies WHY and suggests
     explicitly-labelled alternatives without ever silently violating hard constraints)
"""
from dataclasses import dataclass, field
from typing import List, Optional
from sqlalchemy.orm import Session
from models import Property, ListingStatus, VerificationStatus
from schemas.nlp import NLPRequestSchema, BedroomConstraintEnum
from schemas.api import PropertyMatch
from services.pricing import (
    check_availability,
    calculate_stay_pricing,
    extract_property_amenities,
    get_nearby_districts,
)


@dataclass
class MatchEngineResult:
    status: str  # "matched" | "no_matches"
    matches: List[PropertyMatch] = field(default_factory=list)
    relaxed_alternatives: List[PropertyMatch] = field(default_factory=list)
    suggestion_code: Optional[str] = None
    suggestion: Optional[str] = None
    fallback_action: str = "offer_concierge"


def _norm(s: str) -> str:
    return (s or "").strip().lower()


def _has_amenity(prop: Property, amenity_key: str) -> bool:
    key = _norm(amenity_key)
    if key in ("parking",):
        return bool(prop.has_parking)
    if key in ("pool", "swimming_pool"):
        return bool(prop.has_pool)
    if key in ("wifi", "wi-fi", "internet"):
        return bool(prop.has_wifi)
    if key in ("power", "247_power", "reliable_power", "backup_power"):
        return bool(prop.has_247_power)
    if key in ("water",):
        return bool(prop.has_water)
    other = [_norm(x) for x in (prop.other_amenities or [])]
    return key in other


AMENITY_LABELS = {
    "parking": "Parking",
    "pool": "Swimming Pool",
    "wifi": "Wi-Fi",
    "power": "24/7 Backup Power",
    "247_power": "24/7 Backup Power",
    "reliable_power": "24/7 Backup Power",
    "water": "Reliable Water",
    "workspace": "Workspace",
    "gym": "Gym",
    "security": "Estate Security",
    "kitchen": "Full Kitchen",
}


def _label(key: str) -> str:
    return AMENITY_LABELS.get(_norm(key), key.replace("_", " ").title())


class MatchEngine:
    @staticmethod
    def _filter_candidates(
        all_published: List[Property],
        request: NLPRequestSchema,
        *,
        relax_location: bool = False,
        budget_stretch: float = 1.0,
        relax_required_amenities: bool = False,
        relax_bedrooms: bool = False,
    ) -> tuple[List[Property], dict[str, str]]:
        """
        Apply hard constraints + availability. Returns surviving properties and
        a map of diagnostic rejection reasons (for accurate zero-match suggestions).
        """
        req_locs = {_norm(d) for d in request.location.required}
        pref_locs = {_norm(d) for d in request.location.preferred}
        alt_locs = {_norm(d) for d in request.location.alternatives}
        nearby_locs = set()
        for d in pref_locs | req_locs:
            nearby_locs.update(get_nearby_districts(d))

        req_beds = request.property_requirements.bedrooms_requested
        bed_constraint = request.property_requirements.bedroom_constraint
        req_guests = request.property_requirements.guests
        req_type = _norm(request.property_requirements.property_type) if request.property_requirements.property_type else None
        max_budget = request.budget.max_amount
        budget_period = request.budget.period.value if hasattr(request.budget.period, "value") else str(request.budget.period)

        surviving: List[Property] = []
        rejection_counts: dict[str, int] = {
            "location": 0,
            "availability": 0,
            "budget": 0,
            "capacity": 0,
            "bedrooms": 0,
            "amenities": 0,
            "type": 0,
        }

        for p in all_published:
            p_dist = _norm(p.district)

            # 1. Location filter
            if not relax_location:
                if req_locs and p_dist not in req_locs:
                    rejection_counts["location"] += 1
                    continue
                if pref_locs and not req_locs:
                    if request.location.flexibility == "exact" and not alt_locs:
                        if p_dist not in pref_locs:
                            rejection_counts["location"] += 1
                            continue
                    elif request.location.flexibility in ("nearby_ok", "exact"):
                        allowed = pref_locs | alt_locs | nearby_locs
                        if p_dist not in allowed:
                            rejection_counts["location"] += 1
                            continue
            else:
                # Controlled location relaxation still stays within nearby districts if possible
                if (req_locs or pref_locs) and nearby_locs:
                    allowed = req_locs | pref_locs | alt_locs | nearby_locs
                    if p_dist not in allowed:
                        rejection_counts["location"] += 1
                        continue

            # 2. Guest capacity (always a hard safety limit)
            if req_guests is not None and p.max_guests < req_guests:
                rejection_counts["capacity"] += 1
                continue

            # 3. Bedrooms
            if req_beds is not None:
                if relax_bedrooms:
                    if p.bedrooms < req_beds:
                        rejection_counts["bedrooms"] += 1
                        continue
                else:
                    if bed_constraint == BedroomConstraintEnum.exact:
                        if p.bedrooms != req_beds:
                            rejection_counts["bedrooms"] += 1
                            continue
                    else:
                        if p.bedrooms < req_beds:
                            rejection_counts["bedrooms"] += 1
                            continue

            # 4. Property type
            if req_type and _norm(p.property_type) != req_type:
                rejection_counts["type"] += 1
                continue

            # 5. Required amenities & utilities
            if not relax_required_amenities:
                missing_hard = False
                for am in request.features.required_amenities:
                    if not _has_amenity(p, am):
                        missing_hard = True
                        break
                if not missing_hard:
                    for ut in request.features.required_utilities:
                        if not _has_amenity(p, ut):
                            missing_hard = True
                            break
                if missing_hard:
                    rejection_counts["amenities"] += 1
                    continue

            # 6. Authoritative availability check (sacred — never relaxed)
            if request.dates.check_in and request.dates.check_out:
                is_avail, _ = check_availability(
                    p, request.dates.check_in, request.dates.check_out, req_guests
                )
                if not is_avail:
                    rejection_counts["availability"] += 1
                    continue

            # 7. Real stay pricing vs budget
            if max_budget is not None:
                pricing = calculate_stay_pricing(p, request.dates.check_in, request.dates.check_out)
                effective_limit = max_budget * budget_stretch
                compare_price = pricing["total_amount"] if budget_period == "total_stay" else pricing["nightly_price"]
                if compare_price > effective_limit:
                    rejection_counts["budget"] += 1
                    continue

            surviving.append(p)

        return surviving, rejection_counts

    @staticmethod
    def _score_property(
        p: Property,
        request: NLPRequestSchema,
        is_relaxed: bool = False,
        extra_tradeoffs: Optional[List[str]] = None,
    ) -> PropertyMatch:
        score = 0.0
        reasons: List[str] = []
        tradeoffs: List[str] = list(extra_tradeoffs or [])
        matched_amenities: List[str] = []
        missing_amenities: List[str] = []

        p_dist = _norm(p.district)
        req_locs = {_norm(d) for d in request.location.required}
        pref_locs = {_norm(d) for d in request.location.preferred}
        alt_locs = {_norm(d) for d in request.location.alternatives}
        nearby_locs = set()
        for d in pref_locs | req_locs:
            nearby_locs.update(get_nearby_districts(d))

        # --- Location score (max 25 pts) ---
        if p_dist in pref_locs or p_dist in req_locs:
            score += 25
            reasons.append(f"Located in {p.district}")
        elif p_dist in alt_locs:
            score += 15
            reasons.append(f"Located in your alternative area ({p.district})")
        elif p_dist in nearby_locs:
            score += 8
            target = (request.location.preferred or request.location.required)[0]
            if request.location.flexibility == "nearby_ok":
                reasons.append(f"Located in {p.district}, near {target}")
            else:
                tradeoffs.append(f"Located in nearby {p.district} instead of {target}")
        elif not req_locs and not pref_locs:
            score += 15
            reasons.append(f"Verified stay in {p.district}")

        # --- Bedrooms (max 15 pts) ---
        req_beds = request.property_requirements.bedrooms_requested
        if req_beds is not None:
            if p.bedrooms == req_beds:
                score += 15
                reasons.append(f"Exactly {req_beds} bedroom{'s' if req_beds != 1 else ''}")
            elif p.bedrooms > req_beds:
                score += 10
                if request.property_requirements.bedroom_constraint == BedroomConstraintEnum.exact:
                    tradeoffs.append(f"{p.bedrooms} bedrooms (larger than the {req_beds}BR requested)")
                else:
                    reasons.append(f"{p.bedrooms} bedrooms (meets your {req_beds}BR+ requirement)")
        else:
            score += 10

        # --- Real Pricing & Bounded Value Score (max 15 pts) ---
        pricing = calculate_stay_pricing(p, request.dates.check_in, request.dates.check_out)
        nightly = pricing["nightly_price"]
        max_budget = request.budget.max_amount
        budget_period = request.budget.period.value if hasattr(request.budget.period, "value") else str(request.budget.period)

        if max_budget is not None:
            compare_price = pricing["total_amount"] if budget_period == "total_stay" else nightly
            if compare_price <= max_budget:
                ratio = compare_price / max_budget if max_budget > 0 else 1.0
                # Tightly bounded value bonus (10 base + up to 1.5 bonus so cheapness never dominates fit)
                bonus = min(1.5, round((1.0 - ratio) * 4.0, 2))
                score += 10.0 + bonus
                if ratio <= 0.85:
                    reasons.append("Well within your budget")
                else:
                    reasons.append("Within your budget")
            else:
                over_by = int(compare_price - max_budget)
                score += 3.0
                tradeoffs.append(f"₦{over_by:,} above your stated budget")
        else:
            score += 10.0

        # --- Power Infrastructure (max 20 pts — core Abuja differentiator) ---
        if p.has_247_power:
            score += 20
            reasons.append(p.power_setup_details or "Verified 24/7 backup power")
        else:
            score += 5
            if "power" in [_norm(u) for u in request.features.required_utilities]:
                tradeoffs.append("Power is not 24/7 backup")

        # --- Requested Amenities & Utilities (max 15 pts) ---
        all_requested = list(
            dict.fromkeys(
                [_norm(x) for x in request.features.required_amenities]
                + [_norm(x) for x in request.features.preferred_amenities]
                + [_norm(x) for x in request.features.required_utilities]
            )
        )

        if all_requested:
            per_item = 15.0 / len(all_requested)
            for am_key in all_requested:
                norm_tag = "reliable_power" if am_key in ("power", "247_power", "reliable_power") else am_key
                if _has_amenity(p, am_key):
                    score += per_item
                    if norm_tag not in matched_amenities:
                        matched_amenities.append(norm_tag)
                    if norm_tag != "reliable_power":  # already added power reason above
                        reasons.append(f"{_label(am_key)} available")
                else:
                    if norm_tag not in missing_amenities:
                        missing_amenities.append(norm_tag)
                    tradeoffs.append(f"No {_label(am_key).lower()}")
        else:
            # Base 11 pts + up to 4 pts for verified core amenities (parking, wifi, pool, water)
            score += 11.0
            for key in ("reliable_power", "wifi", "parking", "pool"):
                if _has_amenity(p, key):
                    matched_amenities.append(key)
                    score += 1.0

        # --- Quality / Review Signal (max 10 pts) ---
        if p.review_count and p.avg_rating is not None:
            score += round((p.avg_rating / 5.0) * 10.0, 2)
        else:
            score += 7.0  # Neutral grace score for newly verified stays

        # Cover image (sorted by is_cover desc, sort_order asc)
        cover_url = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&auto=format&fit=crop"
        if p.images:
            sorted_imgs = sorted(p.images, key=lambda img: (not img.is_cover, img.sort_order or 0))
            cover_url = sorted_imgs[0].url

        category = "alternative" if (is_relaxed or len(tradeoffs) > 0) else "strong_match"
        if not is_relaxed and not tradeoffs and max_budget and nightly <= max_budget * 0.8:
            category = "budget_match"

        return PropertyMatch(
            property_id=p.id,
            title=p.title,
            district=p.district,
            property_type=p.property_type,
            bedrooms=p.bedrooms,
            bathrooms=float(p.bathrooms),
            max_guests=p.max_guests,
            category=category,
            nightly_price=nightly,
            total_price=pricing["total_amount"] if (request.dates.check_in and request.dates.check_out) else None,
            total_nights=pricing["total_nights"] if (request.dates.check_in and request.dates.check_out) else None,
            amenities=extract_property_amenities(p),
            amenities_matched=matched_amenities,
            amenities_missing=missing_amenities,
            has_water=bool(p.has_water),
            has_reliable_power=bool(p.has_247_power),
            power_setup_details=p.power_setup_details,
            cover_image_url=cover_url,
            score=round(score, 2),
            avg_rating=p.avg_rating,
            review_count=p.review_count or 0,
            match_reasons=reasons,
            tradeoffs=tradeoffs,
        )

    @staticmethod
    def _assign_presentation_categories(matches: List[PropertyMatch], request: NLPRequestSchema) -> None:
        """Assign clean presentation badges based on rank and alignment."""
        if not matches:
            return
        max_budget = request.budget.max_amount
        for idx, m in enumerate(matches):
            if idx == 0 and not m.tradeoffs:
                m.category = "best_match"
            elif m.tradeoffs:
                m.category = "alternative" if idx > 0 else "strong_match"
            elif max_budget and m.nightly_price <= max_budget * 0.8 and idx > 0:
                m.category = "budget_match"
            else:
                m.category = "strong_match"

    @staticmethod
    def match_with_fallback(db: Session, request: NLPRequestSchema, top_n: int = 6) -> MatchEngineResult:
        """
        Full Halston Match execution:
        1. Run strict Phase A + Phase B scoring.
        2. If 0 exact matches survive, diagnose why and run controlled relaxation
           (never silently pretending relaxed results are exact matches).
        """
        all_published = (
            db.query(Property)
            .filter(
                Property.listing_status == ListingStatus.published,
                Property.verification_status == VerificationStatus.approved,
            )
            .all()
        )

        eligible, rejections = MatchEngine._filter_candidates(all_published, request)

        if eligible:
            scored = [MatchEngine._score_property(p, request, is_relaxed=False) for p in eligible]
            scored.sort(key=lambda m: (m.score or 0, m.review_count or 0), reverse=True)
            top = scored[:top_n]
            MatchEngine._assign_presentation_categories(top, request)
            return MatchEngineResult(
                status="matched",
                matches=top,
                relaxed_alternatives=[],
            )

        # --- Diagnose why 0 exact matches survived ---
        suggestion_code = "no_properties_in_district"
        suggestion_msg = "We couldn't find an exact match for those criteria right now."

        if rejections["capacity"] > 0 and rejections["capacity"] >= max(rejections.values()):
            suggestion_code = "capacity_too_high"
            suggestion_msg = "We don't have a single verified property for that group size — our Concierge can arrange nearby apartments together."
        elif rejections["availability"] > 0 and rejections["availability"] >= rejections["budget"]:
            suggestion_code = "no_availability_for_dates"
            suggestion_msg = "Our verified stays matching those criteria are booked for those exact dates."
        elif rejections["budget"] > 0:
            suggestion_code = "budget_too_low"
            suggestion_msg = "We couldn't find an exact match within that budget, so we found close alternatives below."
        elif rejections["location"] > 0:
            suggestion_code = "no_properties_in_district"
            suggestion_msg = "We don't have an exact verified stay in that district yet — see nearby options or talk to a Halston Agent."

        # --- Controlled Relaxation (one constraint at a time, never violating availability or guest capacity) ---
        relaxed_pool: List[PropertyMatch] = []
        seen_ids: set[str] = set()

        relaxation_passes = [
            ("budget_20pct", {"budget_stretch": 1.25}, []),
            ("nearby_location", {"relax_location": True}, []),
            ("larger_bedrooms", {"relax_bedrooms": True}, []),
            ("amenities_relaxed", {"relax_required_amenities": True}, []),
            ("nearby_and_budget", {"relax_location": True, "budget_stretch": 1.25}, []),
        ]

        for _, kwargs, _ in relaxation_passes:
            cands, _ = MatchEngine._filter_candidates(all_published, request, **kwargs)
            for p in cands:
                if p.id in seen_ids:
                    continue
                seen_ids.add(p.id)
                m = MatchEngine._score_property(p, request, is_relaxed=True)
                m.category = "alternative"
                relaxed_pool.append(m)
            if len(relaxed_pool) >= 4:
                break

        relaxed_pool.sort(key=lambda m: (m.score or 0, m.review_count or 0), reverse=True)

        return MatchEngineResult(
            status="no_matches",
            matches=[],
            relaxed_alternatives=relaxed_pool[:4],
            suggestion_code=suggestion_code,
            suggestion=suggestion_msg,
            fallback_action="offer_concierge",
        )

    @staticmethod
    def run(db: Session, request: NLPRequestSchema) -> List[PropertyMatch]:
        """Backwards-compatible entry point returning exact ranked matches."""
        result = MatchEngine.match_with_fallback(db, request)
        return result.matches
