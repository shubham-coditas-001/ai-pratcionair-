# M2 — Visitor Pre-Registration

## Scope
Hosts create, reschedule and cancel visits for interviewees; invites sent to visitors.

## Requirements
- FR-1: Host creates a visit with visitor name, phone, email, purpose (round/position), date, time slot, host, optional room booking (calls M4).
- FR-2: Invite sent (email; SMS in P3) with visit ID, QR code (P2), office address, reporting time.
- FR-3: Host reschedules or cancels; visitor notified (M5). Cancel sets status `CANCELLED`.
- FR-4 (P2): Bulk CSV upload for interview drives — validate rows, report per-row errors, create valid visits.
- VR-5: Visitor de-duplicated by phone/email (reuse existing Visitor record).
- VR-6: Host sees "My visits" list filtered by date/status.

## Entities
**Visitor** — id, name, phone, email, idType, idNumber (encrypted), photoUrl
**Visit** — id, visitorId, hostId, purpose, scheduledStart, scheduledEnd, status, qrToken, isWalkIn, approvedBy, bookingId?

## Rules
- Only `EXPECTED` visits can be rescheduled/cancelled.
- `qrToken` is random, unguessable, and single-visit.
- scheduledEnd > scheduledStart; date not in the past.

## Acceptance criteria
- Creating a visit triggers an invite email within 1 minute.
- CSV of 200 rows with 3 invalid rows → 197 created, 3 errors returned with row numbers.
