# HALSTON MVP SCOPE & MILESTONES (VERSION 1.0)

## Purpose
This document strictly defines the boundaries of the Halston Version 1.0 (MVP) release. To maintain velocity and product focus, any feature not explicitly listed in the "V1 Scope" section is deferred to post-MVP development.

---

## 1. Customer-Facing Features (V1)
The primary objective of the V1 customer experience is to guide the user from intent to a confirmed reservation with zero friction, leaning heavily on the "Tell Halston" philosophy.

* **Homepage:** The primary landing experience.
* **Hero/NLP Input:** The natural language "Tell Halston" entry point.
* **Discover:** Browseable, curated inventory for users who prefer exploring over searching.
* **Search/Filter:** Traditional structured controls to refine intent.
* **Match:** The intelligent matching engine returning scored results.
* **Property Details:** Comprehensive view of a single stay, including verified utility stats and house rules.
* **Concierge:** Direct escalation to human agents for complex queries.
* **Reservation Flow:** Selecting dates and finalizing intent to book.
* **Guest Checkout:** Frictionless checkout without requiring an account upfront.
* **Login/Signup:** Account creation/management (likely post-booking).
* **WhatsApp Handoff:** Seamless transition of request context to a WhatsApp conversation.
* **Reservation Confirmation:** The final booking pass and reference code generation.

---

## 2. Halston Team Operations (V1)
The primary objective of the V1 internal tools is to allow Halston staff to curate inventory, manage verifications, and fulfill reservations manually where automation ends.

* **Admin Dashboard:** Centralized view of system health and pending tasks.
* **Property Management:** Adding, editing, and publishing inventory.
* **Property Verification:** The structured checklist workflow (recording physical visits, power/water checks, and approval states).
* **Availability Management:** Blocking out dates for maintenance or owner holds.
* **Customer Requests:** Viewing and managing incoming Match and Concierge requests.
* **Agent Assignment:** Routing requests to specific Halston agents.
* **Reservation Management:** Tracking the lifecycle of a booking from "pending" to "completed".

---

## 3. Explicitly Deferred (Not V1)
The following features are acknowledged as valuable but are strictly out of scope for the MVP to ensure a timely, high-quality initial release.

* **Native Mobile App:** V1 will be a responsive mobile-first web application.
* **Sophisticated AI Agent:** V1 will use deterministic NLP parsing to structure requests, not a conversational chatbot.
* **Automated Dynamic Pricing:** V1 will rely on static base, weekend, and long-stay rates.
* **Full Partner Self-Service Ecosystem:** In V1, Halston staff will manage property listings on behalf of partners to ensure quality control.
* **Loyalty Programme:** Deferred to V2.
* **Complex Group-Trip Planning:** Multi-property or complex itinerary automation is deferred (these requests will be routed to the human Concierge in V1).

---

## 4. Development Milestones
*(To be mapped against specific engineering sprints once backend development commences)*

* **Milestone 1:** Database Schema & Seed Data (Complete)
* **Milestone 2:** Frontend UX Prototype (Complete)
* **Milestone 3:** Backend API Foundations (ORM, Postgres integration)
* **Milestone 4:** Match Engine & NLP Parsing implementation
* **Milestone 5:** Availability, Pricing, & Reservations integration
* **Milestone 6:** Admin Dashboard MVP
* **Milestone 7:** E2E Testing & Launch Readiness
