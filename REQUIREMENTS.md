# GateKeeper — Visitor & Meeting Room Management

**Version:** 0.1 (Draft) · **Date:** 2026-12-14

## 1. Overview
GateKeeper replaces paper registers and verbal coordination at the gate. Employees pre-register interviewees, guards verify expected visitors online, issue entry badges and mark check-in/check-out, and employees book, extend and update meeting rooms.

## 2. Tech Stack
| Layer | Technology |
|---|---|
| Backend | Node.js + Express (REST API) |
| Frontend | React (responsive — desktop for hosts/admins, tablet/mobile for guards) |
| Database | TBD (PostgreSQL or MongoDB recommended) |
| Auth | JWT; SSO (Google/Microsoft) optional |
| Notifications | Email (Nodemailer), in-app; SMS/WhatsApp optional |

### Suggested folder structure
```
gatekeeper/
├── backend/      # Node + Express API
├── frontend/     # React app
└── REQUIREMENTS.md
```

## 3. User Roles
| Role | Who | Permissions |
|---|---|---|
| Admin | HR / Facilities | Manage users, rooms, badges, settings; view all reports |
| Host / Interviewer | Employees, HR, TA team | Register visitors, book/extend/update/cancel rooms, receive arrival alerts |
| Guard | Front desk security | View expected visitors, verify ID, issue badge, check-in/check-out |
| Visitor | Interview candidate (external) | Receives invite with QR code / visit ID (no login) |

## 4. Functional Requirements

### 4.1 Visitor Pre-Registration
- FR-1: Host creates a visit: name, phone, email, purpose (interview round/position), date, time slot, host, optional room booking.
- FR-2: System sends invite (email/SMS) with QR code / visit ID, address, reporting time.
- FR-3: Host can reschedule or cancel; visitor is notified.
- FR-4: Bulk upload via CSV for interview drives.

### 4.2 Guard Desk — Entry
- FR-5: "Today's Expected Visitors" list with search by name / phone / visit ID and QR scan.
- FR-6: Visit status: `EXPECTED → CHECKED_IN → CHECKED_OUT` or `NO_SHOW` / `CANCELLED`.
- FR-7: Check-in captures ID proof type + number (optional photo), assigns badge number, logs timestamp.
- FR-8: Host gets instant notification: "Your visitor X has arrived."
- FR-9: Walk-ins: guard creates entry → host approves in app → badge issued.
- FR-10: Badge may only be issued to visitors scheduled for today or approved walk-ins.

### 4.3 Exit
- FR-11: Check-out via badge number / QR / search; guard confirms badge returned; exit time logged.
- FR-12: Host can mark "interview completed" to signal the visitor should be exiting.
- FR-13: Overstay alert when visitor remains past slot end or office hours.
- FR-14: Track unreturned badges.

### 4.4 Meeting Room Booking
- FR-15: Admin manages rooms: name, floor, capacity, amenities (TV, VC, whiteboard).
- FR-16: Calendar/timeline view of room availability.
- FR-17: Book room: date, start/end time, title, attendees, optional linked visit.
- FR-18: Prevent double booking (server-side overlap check).
- FR-19 (optional): Recurring bookings.

### 4.5 Meeting Extend / Update
- FR-20: Extend by 15/30/60 min if room free; else suggest alternative free rooms.
- FR-21: Update time, room, title, attendees; attendees notified.
- FR-22: Cancel or release early, freeing the room.
- FR-23: Reminder 10 min before end with "Extend?" action.
- FR-24 (optional): Auto-release if no check-in within X minutes of start.

### 4.6 Notifications
- FR-25: Invite sent, visitor arrived, walk-in approval required, meeting reminder, extend prompt, overstay alert.

### 4.7 Reports & Dashboard
- FR-26: Daily visitor log (in/out time, host, badge) with Excel/PDF export.
- FR-27: Room utilization and no-show stats.
- FR-28: Audit trail of all changes (who, what, when).

## 5. Non-Functional Requirements
- NFR-1: Guard check-in completes in < 30 seconds per visitor.
- NFR-2: Responsive UI, usable on low-cost Android tablet at the gate.
- NFR-3: Role-based access control on every API endpoint.
- NFR-4: ID numbers masked in UI and encrypted at rest; configurable data retention (e.g. 90 days); DPDP Act compliance.
- NFR-5: Input validation and rate limiting on the API.
- NFR-6: All timestamps stored in UTC, displayed in local time zone.

## 6. Core Data Entities (initial)
- **User** — id, name, email, role, phone
- **Visitor** — id, name, phone, email, idType, idNumber (encrypted), photo
- **Visit** — id, visitorId, hostId, purpose, scheduledStart, scheduledEnd, status, badgeNo, checkInAt, checkOutAt, qrToken, isWalkIn, approvedBy
- **Room** — id, name, floor, capacity, amenities
- **Booking** — id, roomId, organizerId, title, start, end, attendees, visitId, status
- **Badge** — id, number, status (available / issued / lost)
- **AuditLog** — id, actorId, action, entity, entityId, timestamp, diff

## 7. Phasing
**MVP (Phase 1):** Auth & roles, visitor pre-registration, guard expected list, check-in/check-out with badge, host arrival notification, room booking with conflict check, extend/update/cancel, daily visitor log.

**Phase 2:** QR invites & scanning, walk-in approval flow, overstay alerts, reports/exports, CSV bulk upload, end-of-meeting reminders.

**Phase 3:** SSO, calendar sync (Google/Outlook), SMS/WhatsApp, recurring bookings, auto-release, multi-location.

## 8. Open Questions
1. Native mobile app needed, or responsive web only?
2. Sync rooms with Google Workspace / Outlook calendars?
3. Visitor scope: only interviewees, or also clients/vendors?
4. Physical numbered badges, printed badges, or digital pass?
5. Single office or multiple locations/gates?
6. Walk-ins allowed with approval, or blocked?
7. ID/photo capture required?
8. Database preference (PostgreSQL vs MongoDB)?
9. Expected number of users and daily visitors?
