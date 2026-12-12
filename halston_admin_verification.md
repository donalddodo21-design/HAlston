# Halston — Admin Verification Approval Screen

This spec details the **Admin Verification Workflow** (Blueprint Section 26 & 43). 

Halston's core differentiator is **Verified Local Inventory**. If customers cannot trust the photos or the power backups, the entire "DON'T SEARCH. TELL HALSTON." premise fails because the Match engine will recommend lies.

---

## 1. The Verification Philosophy

Verification is a workflow, not a toggle switch.
1. **Agent site visit:** A human agent physically goes to the property, tests the Wi-Fi, confirms the ATS switches over to the inverter fast enough, and takes real photos.
2. **Audit trail logging:** The agent submits a `property_verifications` report.
3. **Approval:** The property's `verification_status` updates to `approved`.
4. **Publishing (Separate):** An admin explicitly flips the property's `listing_status` to `published` so it becomes visible to the Match Engine. 

---

## 2. Admin UI: "Verification Queue" Screen

**URL Route:** `/admin/properties/verifications`

This is the control center where Admins review properties submitted by Agents.

### A. The KPI / Overview Header
- **Pending Visits:** Properties submitted by partners waiting for an Agent visit.
- **Pending Review:** Agent has completed a visit and submitted the report; waiting for Admin sign-off.
- **Approved & Unpublished:** Ready to go live to the matching pool.

### B. The Queue Table
A table tracking pending approvals:
- **Property:** "Jahi Horizon 2BR"
- **Partner:** "Kola Rentals"
- **Agent:** "Mercy (Visited 24h ago)"
- **Initial Status:** `pending`
- **Action Button:** `[Review Audit & Approve]`

---

## 3. Admin UI: "Approval Modal / Screen"

When an admin clicks `[Review Audit & Approve]`, they are presented with a split-screen view.

### Left Column: The Property vs Reality (What the Agent found)

- **Power Rating:** "24/7 Solar + 100KVA Gen" (Agent ticked: `power_verified: true`)
- **Internet:** Agent ran speed test: `150 Mbps Wi-Fi confirmed`.
- **Security Rating:** 4/5 (Gated estate, 2 guards).
- **Agent Photos vs Partner Photos:** A quick image carousel showing the slick partner promotional photos next to the Agent's raw smartphone photos (e.g., checking if the couch is actually clean).
- **Agent General Notes:** *"The AC in the second bedroom is a bit noisy, but works fine. Partner agreed to clean the pool before Friday."* 

### Right Column: The Action Panel

**1. Verification Conclusion**
Select the `outcome` (Writes to `property_verifications`):
- `[ ] Approved`
- `[ ] Needs Revisit` (e.g., AC requires fixing first)
- `[ ] Rejected` (Fraudulent or fails Halston standard)

*If Approved, `properties.verification_status` updates to 'approved'.*

**2. Proceed to Publish?**
Admins have a secondary toggle (Writes to `properties.listing_status`):
- `(Toggle) Publish Immediately to Match Engine`

This ensures that a property that is physically verified but still finalizing a partner payout agreement doesn't accidentally get matched to a live customer.

---

## 4. Backend GraphQL/REST Contract

When the Admin hits "Confirm":

```json
POST /api/admin/properties/:id/verify
{
  "agent_id": "uuid-of-visiting-agent",
  "visit_date": "2026-09-11",
  "outcome": "approved",           
  "power_verified": true,
  "wifi_speed_mbps": 150,
  "security_rating": 4,
  "general_notes": "AC slightly noisy, pool clean.",
  "internal_flags": { "requires_followup": false },
  
  // Follow-up actions
  "publish_immediately": true
}
```

**Controller Logic:**
1. SQL: `INSERT INTO property_verifications ...`
2. If `outcome === "approved"`, SQL: `UPDATE properties SET verification_status = 'approved'`
3. If `publish_immediately === true`, SQL: `UPDATE properties SET listing_status = 'published'`
