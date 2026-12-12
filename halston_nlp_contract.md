# HALSTON NLP REQUEST CONTRACT (VERSION 1.0)

## Purpose
This document defines the strict JSON schema that the NLP layer MUST output. The backend Match Engine will only accept requests that match this structure. This ensures the "AI box" is completely predictable and does not hallucinate data.

---

## The Contract Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "NLP Match Request",
  "type": "object",
  "required": ["request_id", "source"],
  "properties": {
    "request_id": { "type": "string" },
    "source": { "enum": ["website", "whatsapp"] },
    
    "location": {
      "type": "object",
      "properties": {
        "required": { "type": "array", "items": { "type": "string" } },
        "preferred": { "type": "array", "items": { "type": "string" } }
      }
    },
    
    "property_requirements": {
      "type": "object",
      "properties": {
        "bedrooms_min": { "type": "integer", "nullable": true },
        "guests": { "type": "integer", "nullable": true },
        "property_type": { "type": "string", "nullable": true }
      }
    },
    
    "dates": {
      "type": "object",
      "properties": {
        "check_in": { "type": "string", "format": "date", "nullable": true },
        "check_out": { "type": "string", "format": "date", "nullable": true },
        "is_flexible": { "type": "boolean", "default": false },
        "raw_input": { "type": "string" }
      }
    },
    
    "budget": {
      "type": "object",
      "properties": {
        "max_amount": { "type": "integer", "nullable": true },
        "currency": { "type": "string", "default": "NGN" },
        "period": { "enum": ["per_night", "total_stay"] }
      }
    },
    
    "features": {
      "type": "object",
      "properties": {
        "required_amenities": { "type": "array", "items": { "type": "string" } },
        "preferred_amenities": { "type": "array", "items": { "type": "string" } },
        "required_utilities": { "type": "array", "items": { "type": "string" } }
      }
    },
    
    "special_requests": {
      "type": "string",
      "nullable": true,
      "description": "Any text that could not be parsed into structured fields. This flags the request for Concierge review."
    },
    
    "confidence_flags": {
      "type": "object",
      "properties": {
        "needs_clarification": { "type": "boolean", "default": false },
        "clarification_reason": { "type": "string", "nullable": true }
      }
    }
  }
}
```

---

## 1. Hard Requirements vs. Preferences

As mandated, the Match Engine relies on this strict separation:

### Hard Requirements (Filter Out)
If a property fails any of these, it is immediately discarded (Score = 0):
- `location.required`
- `dates` (must not overlap with `availability_blocks`)
- `property_requirements.bedrooms_min`
- `budget.max_amount` (If `per_night` budget is exceeded)
- `features.required_amenities` & `features.required_utilities`

### Preferences (Scoring)
If a property passes all Hard Requirements, it is then scored based on:
- `location.preferred` (+20 points)
- `features.preferred_amenities` (+5 points per match)
- Value (Significantly under max budget = +10 points)

## 2. Guardrails against AI Hallucination
The NLP layer's *only* job is to populate this JSON object based on the user's string. It is explicitly forbidden from:
- Querying the database.
- Promising availability.
- Inventing prices.
- If it doesn't know, it sets `needs_clarification: true`.
