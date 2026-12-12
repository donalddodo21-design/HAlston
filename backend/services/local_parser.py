"""
local_parser.py — Built-in zero-cost deterministic NLP parser for Halston.

Implements Blueprint Section 32:
  "The initial system can use deterministic parsing + structured logic
   for common cases, then add an LLM layer where useful."

Tailored for Abuja shortlet requests in formal English, casual shorthand,
and Nigerian Pidgin. Zero API cost, offline-capable, ~1ms latency, and
supports multi-turn context merging for missing-info clarification loops.
"""
import re
from typing import Optional

# Canonical Abuja districts (checked longest-first to avoid partial matches)
ABUJA_DISTRICTS = [
    ("wuse 2", "Wuse 2"),
    ("wuse ii", "Wuse 2"),
    ("wuse zone 6", "Wuse"),
    ("central area", "Central Area"),
    ("central business district", "Central Area"),
    ("cbd", "Central Area"),
    ("life camp", "Life Camp"),
    ("lifecamp", "Life Camp"),
    ("katampe extension", "Katampe"),
    ("katampe ext", "Katampe"),
    ("gwarinpa", "Gwarinpa"),
    ("gwarimpa", "Gwarinpa"),
    ("maitama", "Maitama"),
    ("asokoro", "Asokoro"),
    ("guzape", "Guzape"),
    ("katampe", "Katampe"),
    ("mabushi", "Mabushi"),
    ("lokogoma", "Lokogoma"),
    ("garki 2", "Garki"),
    ("garki", "Garki"),
    ("utako", "Utako"),
    ("jahi", "Jahi"),
    ("jabi", "Jabi"),
    ("wuse", "Wuse"),
    ("kado", "Kado"),
    ("lugbe", "Lugbe"),
    ("kubwa", "Kubwa"),
    ("apo", "Apo"),
]

# Abuja landmark -> nearest district (triggers nearby_ok flexibility)
ABUJA_LANDMARKS = [
    ("jabi lake", "Jabi"),
    ("transcorp", "Maitama"),
    ("hilton", "Maitama"),
    ("ceddi plaza", "Central Area"),
    ("national hospital", "Central Area"),
    ("international conference", "Central Area"),
    ("icc", "Central Area"),
    ("airport", "Lugbe"),
]

WORD_TO_NUM = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "fourteen": 14, "fifteen": 15,
}

PROPERTY_TYPES = [
    ("penthouse", "penthouse"),
    ("duplex", "duplex"),
    ("villa", "villa"),
    ("bungalow", "bungalow"),
    ("terrace", "terrace"),
    ("townhouse", "townhouse"),
    ("studio", "apartment"),
    ("apartment", "apartment"),
    ("flat", "apartment"),
    ("house", "house"),
]


def _word_num_to_int(token: str) -> Optional[int]:
    token = token.strip().lower()
    if token.isdigit():
        return int(token)
    return WORD_TO_NUM.get(token)


def _extract_locations(text: str) -> dict:
    lower = text.lower()
    found: list[tuple[int, str, bool]] = []  # (position, canonical, from_landmark)
    occupied_spans: list[tuple[int, int]] = []

    # First check landmarks
    for phrase, canonical in ABUJA_LANDMARKS:
        m = re.search(rf"\b{re.escape(phrase)}\b", lower)
        if m:
            found.append((m.start(), canonical, True))
            occupied_spans.append((m.start(), m.end()))

    # Then check districts, skipping overlapping spans
    for alias, canonical in ABUJA_DISTRICTS:
        for m in re.finditer(rf"\b{re.escape(alias)}\b", lower):
            span = (m.start(), m.end())
            if any(not (span[1] <= s[0] or span[0] >= s[1]) for s in occupied_spans):
                continue
            found.append((m.start(), canonical, False))
            occupied_spans.append(span)

    # Sort by appearance order and deduplicate preserving order
    found.sort(key=lambda x: x[0])
    ordered_districts: list[str] = []
    used_landmark = False
    for _, canonical, from_lm in found:
        if from_lm:
            used_landmark = True
        if canonical not in ordered_districts:
            ordered_districts.append(canonical)

    # Detect flexibility cues (ignore "budget around 150k" numeric phrasing)
    has_nearby_cue = bool(
        re.search(r"\b(near|close\s+to|nearby|axis|environs)\b", lower)
        or re.search(r"(?<!budget\s)\baround\s+(?!₦|ngn|naira|\d)", lower)
    ) or used_landmark
    has_anywhere_cue = bool(re.search(r"\banywhere\b", lower))
    has_strict_loc_cue = bool(
        re.search(r"\b(must be in|has to be in|strictly in|only in|specifically in)\b", lower)
    )

    required: list[str] = []
    preferred: list[str] = []
    alternatives: list[str] = []
    flexibility = "exact"

    if not ordered_districts:
        if has_anywhere_cue:
            flexibility = "anywhere"
        elif has_nearby_cue:
            flexibility = "nearby_ok"
    else:
        primary = ordered_districts[0]
        rest = ordered_districts[1:]

        if has_strict_loc_cue and not rest:
            required = [primary]
            preferred = [primary]
            flexibility = "exact"
        else:
            preferred = [primary]
            alternatives = rest
            if has_nearby_cue:
                flexibility = "nearby_ok"
            elif has_anywhere_cue and not rest:
                flexibility = "anywhere"
            else:
                flexibility = "exact"

    return {
        "required": required,
        "preferred": preferred,
        "alternatives": alternatives,
        "flexibility": flexibility,
    }


def _extract_bedrooms(text: str) -> tuple[Optional[int], str]:
    lower = text.lower()
    num_pat = r"(\d+|one|two|three|four|five|six|seven|eight)"

    # Flexible range: "2 or 3 bedrooms", "2-3 bed", "2 to 3 rooms"
    m_flex = re.search(
        rf"\b{num_pat}\s*(?:or|to|-)\s*{num_pat}\s*(?:-\s*)?(?:bed(?:room)?s?|br|rooms?)\b",
        lower,
    )
    if m_flex:
        n1 = _word_num_to_int(m_flex.group(1))
        if n1 is not None:
            return n1, "flexible"

    # Minimum: "at least 3 bedrooms", "minimum 2 bed", "3+ bedrooms", "3 or more bedrooms"
    m_min1 = re.search(
        rf"\b(?:at\s+least|minimum(?:\s+of)?|min\.?)\s+{num_pat}\s*(?:-\s*)?(?:bed(?:room)?s?|br|rooms?)\b",
        lower,
    )
    if m_min1:
        n = _word_num_to_int(m_min1.group(1))
        if n is not None:
            return n, "minimum"

    m_min2 = re.search(
        rf"\b{num_pat}\s*(?:\+|or\s+more)\s*(?:-\s*)?(?:bed(?:room)?s?|br|rooms?)\b",
        lower,
    )
    if m_min2:
        n = _word_num_to_int(m_min2.group(1))
        if n is not None:
            return n, "minimum"

    # Exact: "2 bedroom", "2-bedroom", "2bed", "2br", "2 rooms", "two bedroom"
    m_exact = re.search(
        rf"\b{num_pat}\s*(?:-\s*)?(?:bed(?:room)?s?|br|rooms?)\b",
        lower,
    )
    if m_exact:
        n = _word_num_to_int(m_exact.group(1))
        if n is not None:
            return n, "exact"

    # Compact without space: "2bed", "3br", "2bedroom"
    m_compact = re.search(r"\b(\d+)(?:bed(?:room)?s?|br)\b", lower)
    if m_compact:
        return int(m_compact.group(1)), "exact"

    if re.search(r"\bstudio\b", lower):
        return 1, "exact"

    return None, "exact"


def _extract_guests(text: str) -> Optional[int]:
    lower = text.lower()
    num_pat = r"(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen)"

    patterns = [
        # "4 guests", "6 people", "4 adults", "4 ppl", "4 persons", "4 of us"
        rf"\b{num_pat}\s*(?:guests?|people|adults?|ppl|persons?|of\s+us)\b",
        # "family of 5", "group of 12", "party of 8"
        rf"\b(?:family|group|team|party)\s+of\s+{num_pat}\b",
        # "we're 12", "we are 10"
        rf"\bwe(?:'re|\s+are)\s+{num_pat}\b",
        # "for 4" (NOT followed by nights/days/weeks/months/hours/k/bed/room)
        rf"\bfor\s+{num_pat}(?!\s*(?:nights?|days?|weeks?|months?|hours?|k\b|m\b|naira|bed|br|room))\b",
    ]
    for pat in patterns:
        m = re.search(pat, lower)
        if m:
            n = _word_num_to_int(m.group(1))
            if n is not None and 1 <= n <= 50:
                return n

    if re.search(r"\b(my\s+(?:wife|husband|partner)\s+and\s+i|couple|two\s+of\s+us)\b", lower):
        return 2
    if re.search(r"\b(just\s+me|solo|only\s+me|by\s+myself)\b", lower):
        return 1

    return None


def _extract_property_type(text: str) -> Optional[str]:
    lower = text.lower()
    for token, canonical in PROPERTY_TYPES:
        if re.search(rf"\b{token}s?\b", lower):
            return canonical
    return None


def _extract_budget(text: str) -> dict:
    lower = text.lower()
    period = "total_stay" if re.search(r"\b(total|altogether|for\s+the\s+(?:whole\s+)?stay)\b", lower) else "per_night"

    def parse_amount(num_str: str, suffix: Optional[str]) -> int:
        val = float(num_str.replace(",", ""))
        if suffix:
            s = suffix.lower()
            if s == "k":
                val *= 1_000
            elif s in ("m", "million"):
                val *= 1_000_000
        return int(round(val))

    max_amount: Optional[int] = None

    # Range: "between 100k and 150k" or "100k - 150k" -> upper bound is max_amount
    m_range = re.search(
        r"(?:₦|ngn|n)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k|m)?\s*(?:-|to|and)\s*(?:₦|ngn|n)?\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*(k|m)\b",
        lower,
    )
    if m_range:
        max_amount = parse_amount(m_range.group(3), m_range.group(4))
    else:
        # Shorthand with k/m: "150k", "₦200k", "1.5m"
        m_short = re.search(
            r"(?:₦|ngn|n)?\s*(\d+(?:\.\d+)?)\s*(k|m|million)\b",
            lower,
        )
        if m_short:
            max_amount = parse_amount(m_short.group(1), m_short.group(2))
        else:
            # Explicit Naira numbers: "₦150,000", "200,000", "budget 150000"
            m_full = re.search(
                r"(?:₦|ngn|naira|budget(?:\s+(?:is|of|around|under))?|under|max(?:imum)?|around)\s*(?:₦|ngn)?\s*(\d{2,3}(?:,\d{3})+|\d{5,7})\b",
                lower,
            )
            if m_full:
                max_amount = parse_amount(m_full.group(1), None)

    return {
        "max_amount": max_amount,
        "currency": "NGN",
        "period": period,
    }


def _extract_dates(text: str) -> dict:
    lower = text.lower()
    raw_matches: list[str] = []
    is_flexible = False

    # ISO range: 2026-12-20 to 2026-12-23
    m_iso = re.search(r"(\d{4}-\d{2}-\d{2})\s*(?:to|-|until|through)\s*(\d{4}-\d{2}-\d{2})", lower)
    if m_iso:
        return {
            "check_in": m_iso.group(1),
            "check_out": m_iso.group(2),
            "is_flexible": False,
            "raw_input": m_iso.group(0),
        }

    # Explicit month ranges: "Sept 18-20", "September 18 to 21", "Dec 20 - Dec 23"
    month_pat = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
    m_month_range = re.search(
        rf"\b({month_pat}\s+\d{{1,2}}(?:st|nd|rd|th)?\s*(?:-|to|–|—)\s*(?:{month_pat}\s+)?\d{{1,2}}(?:st|nd|rd|th)?)\b",
        lower,
    )
    if m_month_range:
        raw_matches.append(m_month_range.group(1))

    # Day-of-week range: "Friday to Sunday", "Fri - Sun"
    day_pat = r"(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)"
    m_dow = re.search(rf"\b({day_pat}\s*(?:to|-|until|through)\s*{day_pat})\b", lower)
    if m_dow:
        raw_matches.append(m_dow.group(1))

    # Relative keywords
    if re.search(r"\bnext\s+weekend\b", lower):
        raw_matches.append("next weekend")
    elif re.search(r"\b(this\s+weekend|for\s+the\s+weekend|the\s+weekend|weekend)\b", lower):
        raw_matches.append("this weekend")
    elif re.search(r"\btomorrow\b", lower):
        raw_matches.append("tomorrow")
    elif re.search(r"\b(tonight|today)\b", lower):
        raw_matches.append("tonight")
    elif re.search(rf"\bnext\s+{day_pat}\b", lower):
        m_nf = re.search(rf"\b(next\s+{day_pat})\b", lower)
        if m_nf:
            raw_matches.append(m_nf.group(1))

    # Duration: "for 3 nights", "3 nights", "for a week"
    m_dur = re.search(r"\b(?:for\s+)?(\d+|one|two|three|four|five|six|seven|a)\s*(nights?|days?|weeks?)\b", lower)
    if m_dur:
        raw_matches.append(m_dur.group(0))

    # Flexible month/timing cues
    if re.search(r"\b(next\s+month|sometime|flexible|end\s+of\s+(?:the\s+)?month|anytime)\b", lower):
        is_flexible = True
        m_flex_phrase = re.search(r"\b(sometime\s+next\s+month|next\s+month|end\s+of\s+(?:the\s+)?month|flexible)\b", lower)
        if m_flex_phrase:
            raw_matches.append(m_flex_phrase.group(1))

    raw_input = " ".join(dict.fromkeys(raw_matches))
    return {
        "check_in": None,
        "check_out": None,
        "is_flexible": is_flexible,
        "raw_input": raw_input,
    }


def _extract_features(text: str) -> dict:
    lower = text.lower()
    required_amenities: list[str] = []
    preferred_amenities: list[str] = []
    required_utilities: list[str] = []
    excluded_features: list[str] = []
    experience_preferences: list[str] = []

    # --- Utilities (Power & Water) ---
    power_pattern = r"\b(power|electricity|nepa|inverter|solar|generator|gen\b|constant\s+light|24/7\s+light)\b"
    if re.search(power_pattern, lower):
        required_utilities.append("power")

    if re.search(r"\b(water|running\s+water|borehole)\b", lower):
        required_utilities.append("water")

    # Helper to classify an amenity based on surrounding text
    def classify_amenity(name: str, pattern: str, default_required_with_need: bool = False):
        matches = list(re.finditer(pattern, lower))
        if not matches:
            return

        # Check negation around the mention
        for m in matches:
            window_before = lower[max(0, m.start() - 30):m.start()]
            window_after = lower[m.end():min(len(lower), m.end() + 25)]
            if re.search(r"\b(no|without|don'?t\s+(?:want|need)|avoid)\s*$", window_before.strip()):
                if name not in excluded_features:
                    excluded_features.append(name)
                return

        # Check explicit hard requirement cues near the mention
        is_explicit_required = False
        is_explicit_preferred = False

        for m in matches:
            window_before = lower[max(0, m.start() - 40):m.start()]
            window_after = lower[m.end():min(len(lower), m.end() + 30)]
            if re.search(r"\b(preferably|ideally|would\s+be\s+nice|bonus|if\s+possible|nice\s+to\s+have)\b", window_before) or \
               re.search(r"\b(preferred|would\s+be\s+nice|is\s+a\s+plus|optional)\b", window_after):
                is_explicit_preferred = True
            if re.search(r"\b(must(?:\s+have)?|really\s+need|require[sd]?|essential|non-?negotiable|definitely\s+need)\b", window_before) or \
               re.search(r"\b(is\s+a\s+must|is\s+required|is\s+essential|required)\b", window_after):
                is_explicit_required = True

        if is_explicit_required:
            required_amenities.append(name)
        elif is_explicit_preferred:
            preferred_amenities.append(name)
        elif default_required_with_need and re.search(r"\b(need|want|with)\b", lower):
            required_amenities.append(name)
        else:
            preferred_amenities.append(name)

    # Parking is typically treated as required when requested unless explicitly soft ("preferably")
    classify_amenity("parking", r"\b(parking|car\s*park|garage)\b", default_required_with_need=True)
    classify_amenity("pool", r"\b(swimming\s+pool|pool)\b", default_required_with_need=False)
    classify_amenity("wifi", r"\b(wi-?fi|internet|broadband|starlink|fiber|fibre)\b", default_required_with_need=False)
    classify_amenity("workspace", r"\b(workspace|work\s+space|desk|home\s+office)\b", default_required_with_need=False)
    classify_amenity("gym", r"\b(gym|fitness)\b", default_required_with_need=False)
    classify_amenity("kitchen", r"\b(kitchen|cook|cooking)\b", default_required_with_need=False)
    classify_amenity("security", r"\b(security|gated|safe|secure)\b", default_required_with_need=False)

    # Negative preferences beyond standard amenities
    if re.search(r"\bno\s+stairs\b|\bcan(?:'t|not)\s+climb\s+stairs\b|\bground\s+floor\b", lower):
        excluded_features.append("stairs")
    if re.search(r"\bno\s+shared\s+compound\b|\bdon'?t\s+want\s+(?:a\s+)?shared\s+compound\b", lower):
        excluded_features.append("shared_compound")

    # Experience preferences
    exp_map = [
        ("quiet", r"\b(quiet|peaceful|serene|calm|away\s+from\s+busy\s+roads)\b"),
        ("modern", r"\b(modern|contemporary|aesthetic|nice\s+interior)\b"),
        ("luxury", r"\b(luxury|premium|upscale|high-?end|executive)\b"),
        ("family", r"\b(family|kids|children|parents)\b"),
        ("business", r"\b(business|work|working|consultant|executive)\b"),
    ]
    for tag, pat in exp_map:
        if re.search(pat, lower):
            experience_preferences.append(tag)

    return {
        "required_amenities": required_amenities,
        "preferred_amenities": preferred_amenities,
        "required_utilities": required_utilities,
        "excluded_features": excluded_features,
        "experience_preferences": experience_preferences,
    }


def _extract_special_requests(text: str) -> Optional[str]:
    lower = text.lower()
    notes: list[str] = []

    special_cues = [
        (r"\b(two|three|\d+)\s+apartments?\b|\bmultiple\s+apartments?\b|\bclose\s+(?:to\s+each\s+other|together)\b",
         "Group/multi-apartment stay requested"),
        (r"\bwedding\b", "Wedding/event accommodation"),
        (r"\b(elderly|cannot\s+climb\s+stairs|no\s+stairs|ground\s+floor|wheelchair)\b",
         "Accessibility / ground-floor requirement"),
        (r"\baway\s+from\s+busy\s+roads\b|\bvery\s+quiet\b",
         "Very quiet environment away from busy roads"),
        (r"\bhospital\b", "Proximity to hospital needed"),
    ]

    for pat, label in special_cues:
        if re.search(pat, lower):
            notes.append(label)

    return "; ".join(notes) if notes else None


def _merge_with_context(new_raw: dict, context: dict) -> dict:
    """Merge newly extracted fields onto previously parsed context for clarification loops."""
    merged = {
        "location": {
            "required": list(context.get("location", {}).get("required", [])),
            "preferred": list(context.get("location", {}).get("preferred", [])),
            "alternatives": list(context.get("location", {}).get("alternatives", [])),
            "flexibility": context.get("location", {}).get("flexibility", "exact"),
        },
        "property_requirements": {
            "bedrooms_requested": context.get("bedrooms") or context.get("property_requirements", {}).get("bedrooms_requested"),
            "bedroom_constraint": context.get("bedroom_constraint") or context.get("property_requirements", {}).get("bedroom_constraint", "exact"),
            "guests": context.get("guests") or context.get("property_requirements", {}).get("guests"),
            "property_type": context.get("property_type") or context.get("property_requirements", {}).get("property_type"),
        },
        "dates": {
            "check_in": context.get("check_in") or context.get("dates", {}).get("check_in"),
            "check_out": context.get("check_out") or context.get("dates", {}).get("check_out"),
            "is_flexible": context.get("dates_flexible", False) or context.get("dates", {}).get("is_flexible", False),
            "raw_input": context.get("dates_raw", "") or context.get("dates", {}).get("raw_input", ""),
        },
        "budget": {
            "max_amount": context.get("budget_max") or context.get("budget", {}).get("max_amount"),
            "currency": "NGN",
            "period": context.get("budget_period") or context.get("budget", {}).get("period", "per_night"),
        },
        "features": {
            "required_amenities": list(context.get("required_amenities") or context.get("features", {}).get("required_amenities", [])),
            "preferred_amenities": list(context.get("preferred_amenities") or context.get("features", {}).get("preferred_amenities", [])),
            "required_utilities": list(context.get("required_utilities") or context.get("features", {}).get("required_utilities", [])),
            "excluded_features": list(context.get("excluded_features") or context.get("features", {}).get("excluded_features", [])),
            "experience_preferences": list(context.get("experience_preferences") or context.get("features", {}).get("experience_preferences", [])),
        },
        "special_requests": context.get("special_requests"),
        "confidence_flags": {
            "needs_clarification": False,
            "clarification_reason": None,
        },
    }

    # Overlay newly parsed location if present
    nloc = new_raw["location"]
    if nloc["required"] or nloc["preferred"] or nloc["flexibility"] == "anywhere":
        merged["location"] = nloc

    # Overlay property requirements
    npr = new_raw["property_requirements"]
    if npr["bedrooms_requested"] is not None:
        merged["property_requirements"]["bedrooms_requested"] = npr["bedrooms_requested"]
        merged["property_requirements"]["bedroom_constraint"] = npr["bedroom_constraint"]
    if npr["guests"] is not None:
        merged["property_requirements"]["guests"] = npr["guests"]
    if npr["property_type"] is not None:
        merged["property_requirements"]["property_type"] = npr["property_type"]

    # Overlay dates
    nd = new_raw["dates"]
    if nd["check_in"] or nd["raw_input"] or nd["is_flexible"]:
        merged["dates"] = nd

    # Overlay budget
    if new_raw["budget"]["max_amount"] is not None:
        merged["budget"] = new_raw["budget"]

    # Union features
    for key in ("required_amenities", "preferred_amenities", "required_utilities", "excluded_features", "experience_preferences"):
        for item in new_raw["features"].get(key, []):
            if item not in merged["features"][key]:
                merged["features"][key].append(item)

    if new_raw["special_requests"]:
        if merged["special_requests"]:
            merged["special_requests"] += f"; {new_raw['special_requests']}"
        else:
            merged["special_requests"] = new_raw["special_requests"]

    return merged


def parse_locally(text: str, context: Optional[dict] = None) -> dict:
    """
    Deterministically extract structured booking intent from raw text.
    Returns a raw dict matching EXTRACTION_FUNCTION's schema.
    """
    location = _extract_locations(text)
    bedrooms, bedroom_constraint = _extract_bedrooms(text)
    guests = _extract_guests(text)
    property_type = _extract_property_type(text)
    dates = _extract_dates(text)
    budget = _extract_budget(text)
    features = _extract_features(text)
    special_requests = _extract_special_requests(text)

    has_any_signal = any([
        location["required"],
        location["preferred"],
        location["flexibility"] != "exact",
        bedrooms is not None,
        guests is not None,
        property_type is not None,
        dates["check_in"] is not None,
        bool(dates["raw_input"]),
        dates["is_flexible"],
        budget["max_amount"] is not None,
        features["required_amenities"],
        features["preferred_amenities"],
        features["required_utilities"],
        features["excluded_features"],
        special_requests is not None,
    ])

    needs_clarification = not has_any_signal
    clarification_reason = (
        "Could you share which area of Abuja, how many bedrooms, and what dates you're looking for?"
        if needs_clarification
        else None
    )

    raw = {
        "location": location,
        "property_requirements": {
            "bedrooms_requested": bedrooms,
            "bedroom_constraint": bedroom_constraint,
            "guests": guests,
            "property_type": property_type,
        },
        "dates": dates,
        "budget": budget,
        "features": features,
        "special_requests": special_requests,
        "confidence_flags": {
            "needs_clarification": needs_clarification,
            "clarification_reason": clarification_reason,
        },
    }

    if context:
        return _merge_with_context(raw, context)

    return raw
