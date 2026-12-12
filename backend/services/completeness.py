"""
completeness.py — Checks whether a parsed request has enough information
to run the Match Engine.

If required fields are missing, returns a structured clarification response
so the frontend can ask the customer for the missing information,
rather than running a match on an incomplete request or dumping a form.

This is pure Python — no AI, no database.
"""
from typing import Optional
from schemas.nlp import NLPRequestSchema


class CompletenessResult:
    def __init__(self, is_complete: bool, missing_fields: list[str], clarification_prompt: Optional[str]):
        self.is_complete = is_complete
        self.missing_fields = missing_fields
        self.clarification_prompt = clarification_prompt


def check_completeness(request: NLPRequestSchema) -> CompletenessResult:
    """
    Evaluate whether a normalized NLPRequestSchema has enough information
    to run a meaningful match.

    Rules:
    - Location is strongly preferred. If missing entirely, flag it.
    - Dates are required for a complete match. Without them, we can show
      location-filtered results but flag them as "no dates selected."
    - Budget missing is fine — we return all results within the inventory.
    - Bedrooms missing is fine — we return all property sizes.

    For MVP, we only hard-require enough information to at least run a
    partial match. We never block the customer completely — we always
    offer the Concierge as a fallback.
    """
    missing = []
    prompts = []

    # Check location
    loc = request.location
    has_location = (
        bool(loc.required) or
        bool(loc.preferred) or
        loc.flexibility == "anywhere"
    )
    if not has_location:
        missing.append("location")
        prompts.append("Which area of Abuja are you looking at? (e.g. Jahi, Maitama, Jabi)")

    # Check dates
    has_dates = request.dates.check_in is not None and request.dates.check_out is not None
    is_flexible_dates = request.dates.is_flexible
    if not has_dates and not is_flexible_dates:
        missing.append("dates")
        prompts.append("When are you planning to stay? Let us know your check-in and check-out dates.")

    if not missing:
        return CompletenessResult(is_complete=True, missing_fields=[], clarification_prompt=None)

    # Build a natural clarification prompt from missing fields
    if len(prompts) == 1:
        clarification_prompt = prompts[0]
    else:
        clarification_prompt = " Also, ".join(prompts)

    return CompletenessResult(
        is_complete=False,
        missing_fields=missing,
        clarification_prompt=clarification_prompt
    )
