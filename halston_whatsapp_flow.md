# HALSTON WHATSAPP FLOW (VERSION 1.0)

## Purpose
This document defines how the Halston WhatsApp integration operates, ensuring it functions as a true extension of the core platform rather than a siloed customer service channel.

---

## 1. The Omnichannel Architecture

The critical technical requirement for Halston is that **the Website and WhatsApp must share the exact same backend brain.** 

* **Unified Match Engine:** A natural language request parsed via WhatsApp uses the exact same `halston_nlp_parser` and Match scoring algorithms as the website's Hero input.
* **Unified Dashboard:** A request originating on WhatsApp is immediately logged in the Admin Dashboard, allowing human agents to monitor and intervene.
* **Context Preservation (The Handoff):** If a customer begins a request on the website (e.g., searches for a 2BR in Jahi, hits Zero Matches) and clicks "Talk to Halston", the resulting WhatsApp link must carry a contextual ID (e.g., `?request_id=REQ-12345`). This allows the WhatsApp integration to pull the existing parsed intent so the customer never has to repeat themselves.

---

## 2. The WhatsApp User Flow

This is the standard conversational flow for a user interacting with the Halston WhatsApp number:

```text
CUSTOMER                 HALSTON (Automated / Agent)
   │
   ├─ (Starts Chat) ───▶ "Hi, welcome to Halston. How can we help you find a stay?"
   │
   ├─ "I need a 2 bedroom in Jabi for this weekend."
   │                     │
   │                     ▼ (NLP Extraction & Match Engine)
   │
   ◀──────────────────── "Got it. 📍 Jabi · 🛏 2 Bedrooms · 📅 This Weekend. 
   │                      We found 3 stays that match your request. 
   │                      Here is the best match: [Link to Property Details]"
   │                     │
   │                     ▼
   │                  1. [Customer clicks link, views property on web, reserves]
   │                  2. [Customer replies asking for alternatives]
   │                  3. [Customer asks for human help]
   │
   ├─ "Can I speak to someone?"
   │                     │
   │                     ▼ (Agent Escalation)
   │
   ◀──────────────────── "I'll connect you with a Halston Concierge immediately."
   │                     │
   │                     ▼ (Dashboard Alert)
   │                  Agent takes over the chat with full context of the 
   │                  parsed requirements and previous matches.
```

---

## 3. Data Entities (Context Passing)

To support this omnichannel architecture, the `Customer Requests` table in the database will act as the source of truth for both channels.

* **Request ID:** The unique identifier tracking the customer's intent.
* **Source:** Enum denoting origin (`website` vs `whatsapp`).
* **Parsed Context:** The JSON payload extracted by the NLP engine.
* **Assigned Agent:** Null if automated, populated with an Admin ID if escalated.

If a customer escalates from the Website to WhatsApp, the generated click-to-chat URL will look like:
`wa.me/234XXXXXXXXXX?text=Hi%2C%20I%20need%20help%20with%20my%20request%20[REQ-99821]`

The backend WhatsApp webhook intercepts `[REQ-99821]`, associates the user's phone number with the request, and notifies the assigned agent.
