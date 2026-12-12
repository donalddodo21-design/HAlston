# HALSTON SCREEN & USER-FLOW MAP (VERSION 1.0)

## Purpose
This document outlines the complete hierarchical structure and navigational pathways for the Halston web application. It serves as the primary reference for frontend routing and component architecture.

---

## The Core Application Flow

```text
HALSTON
│
├── HOME
│   ├── Hero / NLP (Primary intent capture)
│   ├── Discover (Curated browsing)
│   ├── Match (Guided discovery)
│   ├── Concierge (Human assistance)
│   └── For Partners (Onboarding)
│
├── DISCOVER
│   ├── Search (Structured query)
│   ├── Filters (Refinement)
│   └── Results (Grid view of stays)
│
├── MATCH
│   ├── NLP Request (Raw input collection)
│   ├── Parsed Request (Intent verification & editable chips)
│   ├── Edit Request (Manual refinement)
│   └── Matches (Scored recommendation list)
│
├── PROPERTY
│   ├── Gallery (Visual overview)
│   ├── Details (Core facts & description)
│   ├── Amenities (Structured capabilities)
│   ├── Availability (Date checking)
│   ├── Reviews (Trust verification)
│   └── Reserve (Handoff to checkout)
│
├── RESERVATION
│   ├── Dates (Confirmation)
│   ├── Guests (Capacity check)
│   ├── Details (Contact info)
│   ├── Payment/Confirmation (Off-platform prompt)
│   └── Success (Booking reference generation)
│
├── CONCIERGE
│   ├── Request (Form / Context passing)
│   ├── Agent Assignment (Internal routing)
│   └── Conversation (Direct chat / WhatsApp handoff)
│
├── ACCOUNT
│   ├── Reservations (Active & past trips)
│   ├── Saved Stays (Wishlists)
│   └── Profile (Preferences & contact)
│
└── ADMIN (Internal Tooling)
    ├── Properties (Inventory management)
    ├── Verification (Inspection workflows)
    ├── Customers (CRM)
    ├── Requests (NLP & Match oversight)
    ├── Reservations (Booking fulfillment)
    └── Agents (Staff management)
```

---

## Key Navigational Transitions

1. **The Match Loop:** `HOME (Hero)` ➔ `MATCH (Parsed Request)` ➔ `MATCH (Matches)` ➔ `PROPERTY (Details)` ➔ `RESERVATION (Checkout)`
2. **The Discover Loop:** `HOME (Discover)` ➔ `DISCOVER (Results)` ➔ `PROPERTY (Details)` ➔ `RESERVATION (Checkout)`
3. **The Escalation Loop:** From any point in the Match or Discover flow where the user hits a dead end (e.g., Zero Matches), they are transitioned directly to `CONCIERGE (Request)` with their current context preserved.
