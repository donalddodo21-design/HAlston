# Halston NLP Parser — Implementation Spec

This document details how natural language input (from the homepage search bar or initial WhatsApp message) is translated into the structured `requests` table row defined in the MVP schema.

Per **Blueprint Section 11 & 53**, AI isn't the core product — it is an invisible helper to eliminate form-filling fatigue. The customer types a sentence, and this module maps it to hard data.

---

## 1. The Goal

Convert an unstructured input string:
> *"I need a 2 bedroom in Jahi for 4 adults this weekend under 180k per night with a pool and strong power."*

Into a structured `requests` dictionary that directly maps to the database and feeds the Matching Engine:
```json
{
  "desired_district": "jahi",
  "min_bedrooms": 2,
  "guest_count": 4,
  "check_in": "2026-09-19",      // Date inference based on "this weekend"
  "check_out": "2026-09-22",
  "max_budget_per_night": 180000,
  "preferences": ["pool", "247_power"]
}
```

---

## 2. Implementation Approach: LLM Structured Output (Function Calling)

Building a custom regex/rules engine for NLP is fraught with edge cases. Given the MVP stage, the easiest, most reliable approach is to use an LLM (like OpenAI `gpt-4o-mini` or Claude 3 Haiku) with **JSON Mode / Tool Calling** to extract the entities.

### The System Prompt

When a user submits a prompt, feed it to the LLM wrapped in this strict system context:

```text
You are the Halston Stay Extraction Engine. Your job is to extract search parameters from a user's request for a shortlet apartment in Abuja, Nigeria.
Extract the following fields into a precise JSON object:

1. `desired_district`: String. Standardize to known Abuja districts (e.g., 'jahi', 'wuse 2', 'maitama', 'garki', 'jabi', 'guzape', 'asokoro'). Return null if not specified.
2. `min_bedrooms`: Integer. If they ask for a "studio" or "1 room", return 1.
3. `guest_count`: Integer. Number of people. If empty, default to = min_bedrooms * 2.
4. `check_in`: YYYY-MM-DD. Infer from text based on today's date (Today is {{CURRENT_DATE}}). e.g., "this weekend" usually means upcoming Friday. Return null if unspecified.
5. `check_out`: YYYY-MM-DD.
6. `max_budget_per_night`: Number in Naira. Understand abbreviations (e.g., "180k" = 180000, "150,000" = 150000).
7. `preferences`: Array of specific standard amenity strings. Choose ONLY from: ["pool", "247_power", "wifi", "parking", "security", "workspace", "gym"]. If they ask for "reliable power" or "solar", return "247_power".

Only return the raw JSON object, no markdown wrappers and no explanation.
```

---

## 3. Fallback & Completeness Logic (The "Missing Info" Loop)

The LLM will parse what's there, but the user might not provide everything. Halston's UX rule is "reduce friction". The system must silently handle missing data instead of throwing validation errors.

- **Missing Location?** Do not block. Match engine will broaden the search and drop the `Location match (25 pts)` requirement from the score.
- **Missing Dates?** Insert a `NULL` for `check_in` and `check_out`. The Match engine will skip the `availability_blocks` hard-filter entirely and just score on fitness. (The frontend will prompt the user to input dates *after* they click a property they like).
- **Missing Budget?** Omit the budget filter. Score using fallback logic (budget component gets full 20 pts).
- **Missing Guests?** If `min_bedrooms` is known, guess `min_bedrooms * 2`. Otherwise, default to 2.

---

## 4. Reference Node.js/TypeScript Implementation

This reference function wraps an LLM call to return the strict payload ready to be inserted into `requests`.

```typescript
import OpenAI from 'openai';
import { format, nextFriday, addDays } from 'date-fns';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface HalstonExtractedRequest {
    desired_district: string | null;
    min_bedrooms: number | null;
    guest_count: number | null;
    check_in: string | null;
    check_out: string | null;
    max_budget_per_night: number | null;
    preferences: string[];
}

/**
 * Parses raw text into a Halston structured request.
 */
export async function parseCustomerRequest(rawPrompt: string): Promise<HalstonExtractedRequest> {
    const today = format(new Date(), 'yyyy-MM-dd');
    
    // Setup JSON Schema for guaranteed structure
    const extractionSchema = {
        name: "extract_stay_requirements",
        schema: {
            type: "object",
            properties: {
                desired_district: { type: ["string", "null"] },
                min_bedrooms: { type: ["number", "null"] },
                guest_count: { type: ["number", "null"] },
                check_in: { type: ["string", "null"], description: `YYYY-MM-DD. Today is ${today}.` },
                check_out: { type: ["string", "null"], description: "YYYY-MM-DD" },
                max_budget_per_night: { type: ["number", "null"] },
                preferences: {
                    type: "array",
                    items: {
                        type: "string",
                        enum: ["pool", "247_power", "wifi", "parking", "security", "workspace", "gym"]
                    }
                }
            }
        }
    };

    const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini", // Fast, cheap, capable of strict extraction
        messages: [
            { 
                role: "system", 
                content: "You are the Halston parsing engine. Extract shortlet properties. Convert raw expressions into exact datatypes." 
            },
            { role: "user", content: rawPrompt }
        ],
        tools: [{ type: "function", function: extractionSchema }],
        tool_choice: { type: "function", function: { name: "extract_stay_requirements" } }
    });

    const parsedArgs = JSON.parse(completion.choices[0].message.tool_calls[0].function.arguments);

    // Apply strict Data Sanitization / Defaults
    return {
        desired_district: parsedArgs.desired_district ? parsedArgs.desired_district.toLowerCase().trim() : null,
        min_bedrooms: parsedArgs.min_bedrooms || null,
        guest_count: parsedArgs.guest_count || (parsedArgs.min_bedrooms ? parsedArgs.min_bedrooms * 2 : 2),
        check_in: parsedArgs.check_in || null,
        check_out: parsedArgs.check_out || null,
        max_budget_per_night: parsedArgs.max_budget_per_night || null,
        preferences: parsedArgs.preferences || []
    };
}
```

---

## 5. Handoff to Match Engine and Data Model

Once `parseCustomerRequest()` returns:
1. **Insert into `requests`**: Save the payload along with the original `raw_prompt` directly to Postgres.
2. **Execute Match**: If enough details are present, fetch properties, run them against `halston_match_scoring.md`'s ranking logic.
3. **If Details are vastly missing** (e.g., they literally just typed "abj"): Show the UI Wizard ("Halston Match") auto-filled with what we *did* parse, asking the user standard UI questions to fill in the rest before running the matcher.
