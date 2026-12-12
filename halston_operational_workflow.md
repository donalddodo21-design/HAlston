# HALSTON INTERNAL OPERATIONAL WORKFLOW (VERSION 1.0)

## Purpose
This document defines the strict operational workflows for the Halston team, specifically how Customer Requests and Bookings transition through various states. This logic underpins the Admin Dashboard architecture.

---

## 1. The Request Flow

Every time a user submits an NLP prompt (via Website or WhatsApp), a `Request` record is generated. This ensures no lead is ever lost, even if automation fails.

```text
       NEW REQUEST (From NLP Input)
              │
              ▼
       AUTOMATIC MATCH (Match Engine runs)
              │
              ▼
         GOOD MATCH? 
        (Are there > 0 results?)
         ↙          ↘
       YES           NO (Zero Matches or Ambiguous)
        │             │
        ▼             ▼
    CUSTOMER        AGENT REVIEW
    OPTIONS         (Dashboard Alert)
     (UI)             │
                      ▼
                   CUSTOMER
                 (Concierge provides custom options via WhatsApp)
```

---

## 2. The Booking Flow

When a customer clicks "Reserve" and submits the Guest Checkout form, a `Reservation` record is created. Since Halston processes payments off-platform for the MVP, the operational flow requires manual state transitions by the Concierge.

```text
       NEW BOOKING (Customer submits form)
              │
              ▼
           PAYMENT (Concierge contacts customer via WhatsApp for transfer)
              │
              ▼
          CONFIRMED (Agent marks reservation as Paid, Dates are Hard-Blocked)
              │
              ▼
        PRE-CHECK-IN (Automated or manual check-in instructions sent 24h prior)
              │
              ▼
          CHECK-IN (Customer arrives)
              │
              ▼
            STAY 
              │
              ▼
         CHECK-OUT
              │
              ▼
           REVIEW (Post-stay feedback loop)
```

## System States
To support these workflows, the Database `reservations` table uses the following `status` enum:
- `pending_payment` (NEW BOOKING / PAYMENT)
- `confirmed` (CONFIRMED / PRE-CHECK-IN)
- `active` (CHECK-IN / STAY)
- `completed` (CHECK-OUT / REVIEW)
- `cancelled`
