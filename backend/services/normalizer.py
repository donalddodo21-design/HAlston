"""
normalizer.py — Pure Python normalization layer.

Converts raw ParsedIntent values into clean, typed NLPRequestSchema fields.
No AI involved — deterministic and testable without any API key.
"""
import uuid
import re
from datetime import date, timedelta
from typing import Optional
from schemas.nlp import (
    NLPRequestSchema,
    LocationSchema,
    PropertyRequirementsSchema,
    DatesSchema,
    BudgetSchema,
    FeaturesSchema,
    ConfidenceFlagsSchema,
    BedroomConstraintEnum,
    BudgetPeriodEnum,
    SourceEnum,
)
from services.nlp_parser import ParsedIntent

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

DAY_MAP = {
    "mon": 0, "monday": 0,
    "tue": 1, "tues": 1, "tuesday": 1,
    "wed": 2, "wednesday": 2,
    "thu": 3, "thurs": 3, "thursday": 3,
    "fri": 4, "friday": 4,
    "sat": 5, "saturday": 5,
    "sun": 6, "sunday": 6,
}

WORD_NUMS = {
    "a": 1, "one": 1, "two": 2, "three": 3,
    "four": 4, "five": 5, "six": 6, "seven": 7,
}


def _next_weekday(base: date, target_weekday: int, include_today: bool = False) -> date:
    days_ahead = (target_weekday - base.weekday()) % 7
    if days_ahead == 0 and not include_today:
        days_ahead = 7
    return base + timedelta(days=days_ahead)


def _extract_duration_nights(phrase: str) -> Optional[int]:
    m = re.search(r"\b(\d+|a|one|two|three|four|five|six|seven)\s*(nights?|days?|weeks?)\b", phrase)
    if not m:
        return None
    raw_num = m.group(1)
    unit = m.group(2)
    n = int(raw_num) if raw_num.isdigit() else WORD_NUMS.get(raw_num, 1)
    if unit.startswith("week"):
        return n * 7
    return n


def resolve_dates(
    raw_input: str,
    check_in: Optional[str],
    check_out: Optional[str],
) -> tuple[Optional[date], Optional[date]]:
    """Resolve ISO dates or natural relative phrases to actual calendar dates."""
    today = date.today()
    resolved_in: Optional[date] = None
    resolved_out: Optional[date] = None

    if check_in:
        try:
            resolved_in = date.fromisoformat(check_in)
        except ValueError:
            pass

    if check_out:
        try:
            resolved_out = date.fromisoformat(check_out)
        except ValueError:
            pass

    phrase = (raw_input or "").lower().strip()
    duration_nights = _extract_duration_nights(phrase)

    if not resolved_in and phrase:
        # 1. Explicit month range: "sept 18-20", "dec 20 to 23", "dec 28 to jan 2"
        month_pat = "|".join(sorted(MONTH_MAP.keys(), key=len, reverse=True))
        m_mr = re.search(
            rf"\b({month_pat})\s+(\d{{1,2}})(?:st|nd|rd|th)?\s*(?:-|to|–|—)\s*(?:({month_pat})\s+)?(\d{{1,2}})(?:st|nd|rd|th)?\b",
            phrase,
        )
        if m_mr:
            m1 = MONTH_MAP[m_mr.group(1)]
            d1 = int(m_mr.group(2))
            m2 = MONTH_MAP[m_mr.group(3)] if m_mr.group(3) else m1
            d2 = int(m_mr.group(4))
            year = today.year
            try:
                cand_in = date(year, m1, d1)
                if cand_in < today:
                    cand_in = date(year + 1, m1, d1)
                out_year = cand_in.year + (1 if (m2, d2) <= (m1, d1) else 0)
                cand_out = date(out_year, m2, d2)
                resolved_in, resolved_out = cand_in, cand_out
            except ValueError:
                pass

        # 2. Day-of-week range: "friday to sunday", "fri - sun"
        if not resolved_in:
            day_pat = "|".join(sorted(DAY_MAP.keys(), key=len, reverse=True))
            m_dow = re.search(rf"\b({day_pat})\s*(?:to|-|until|through)\s*({day_pat})\b", phrase)
            if m_dow:
                start_wd = DAY_MAP[m_dow.group(1)]
                end_wd = DAY_MAP[m_dow.group(2)]
                resolved_in = _next_weekday(today, start_wd, include_today=False)
                delta = (end_wd - start_wd) % 7
                if delta == 0:
                    delta = 7
                resolved_out = resolved_in + timedelta(days=delta)

        # 3. Relative weekends
        if not resolved_in:
            if "next weekend" in phrase:
                upcoming_fri = _next_weekday(today, 4, include_today=False)
                resolved_in = upcoming_fri + timedelta(days=7)
                resolved_out = resolved_in + timedelta(days=duration_nights or 2)
            elif "this weekend" in phrase or "weekend" in phrase:
                resolved_in = _next_weekday(today, 4, include_today=(today.weekday() == 4))
                resolved_out = resolved_in + timedelta(days=duration_nights or 2)
            elif "tonight" in phrase or "today" in phrase:
                resolved_in = today
                resolved_out = today + timedelta(days=duration_nights or 1)
            elif "tomorrow" in phrase:
                resolved_in = today + timedelta(days=1)
                resolved_out = resolved_in + timedelta(days=duration_nights or 1)
            else:
                day_pat = "|".join(sorted(DAY_MAP.keys(), key=len, reverse=True))
                m_nf = re.search(rf"\bnext\s+({day_pat})\b", phrase)
                if m_nf:
                    resolved_in = _next_weekday(today, DAY_MAP[m_nf.group(1)], include_today=False)
                    resolved_out = resolved_in + timedelta(days=duration_nights or 2)

    # Sanity check: check_out must be after check_in
    if resolved_in and (not resolved_out or resolved_out <= resolved_in):
        resolved_out = resolved_in + timedelta(days=duration_nights or 1)

    # Guard: don't return dates in the past
    if resolved_in and resolved_in < today:
        resolved_in = None
        resolved_out = None

    return resolved_in, resolved_out


def normalize_budget(max_amount: Optional[int]) -> Optional[int]:
    if max_amount is None:
        return None
    if isinstance(max_amount, str):
        cleaned = re.sub(r"[^\d]", "", max_amount)
        return int(cleaned) if cleaned else None
    return int(max_amount)


def normalize(parsed: ParsedIntent, source: str = "website") -> NLPRequestSchema:
    """Convert a ParsedIntent into a fully validated NLPRequestSchema."""
    loc = parsed.location
    location = LocationSchema(
        required=loc.get("required", []),
        preferred=loc.get("preferred", []),
        alternatives=loc.get("alternatives", []),
        flexibility=loc.get("flexibility", "exact"),
    )

    pr = parsed.property_requirements
    bedroom_constraint_raw = pr.get("bedroom_constraint", "exact")
    try:
        bedroom_constraint = BedroomConstraintEnum(bedroom_constraint_raw)
    except ValueError:
        bedroom_constraint = BedroomConstraintEnum.exact

    property_requirements = PropertyRequirementsSchema(
        bedrooms_requested=pr.get("bedrooms_requested"),
        bedroom_constraint=bedroom_constraint,
        guests=pr.get("guests"),
        property_type=pr.get("property_type"),
    )

    raw_dates = parsed.dates
    resolved_in, resolved_out = resolve_dates(
        raw_dates.get("raw_input", ""),
        raw_dates.get("check_in"),
        raw_dates.get("check_out"),
    )

    dates = DatesSchema(
        check_in=resolved_in,
        check_out=resolved_out,
        is_flexible=raw_dates.get("is_flexible", False),
        raw_input=raw_dates.get("raw_input", ""),
    )

    raw_budget = parsed.budget
    try:
        budget_period = BudgetPeriodEnum(raw_budget.get("period", "per_night"))
    except ValueError:
        budget_period = BudgetPeriodEnum.per_night

    budget = BudgetSchema(
        max_amount=normalize_budget(raw_budget.get("max_amount")),
        currency=raw_budget.get("currency", "NGN"),
        period=budget_period,
    )

    raw_features = parsed.features
    features = FeaturesSchema(
        required_amenities=raw_features.get("required_amenities", []),
        preferred_amenities=raw_features.get("preferred_amenities", []),
        required_utilities=raw_features.get("required_utilities", []),
        excluded_features=raw_features.get("excluded_features", []),
        experience_preferences=raw_features.get("experience_preferences", []),
    )

    confidence = ConfidenceFlagsSchema(
        needs_clarification=parsed.needs_clarification,
        clarification_reason=parsed.clarification_reason,
    )

    return NLPRequestSchema(
        request_id=str(uuid.uuid4()),
        source=SourceEnum(source) if source in ("website", "whatsapp") else SourceEnum.website,
        location=location,
        property_requirements=property_requirements,
        dates=dates,
        budget=budget,
        features=features,
        special_requests=parsed.special_requests,
        confidence_flags=confidence,
    )
