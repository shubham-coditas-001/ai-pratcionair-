# M3 — Guard Desk: Entry, Exit & Badges

## Scope
Guard-facing tablet UI: expected list, check-in with ID + badge, walk-ins, check-out, overstay, badge inventory.

## Visit status machine
```
EXPECTED ──check-in──► CHECKED_IN ──check-out──► CHECKED_OUT
   │                         
   ├──host/admin cancel──► CANCELLED
   └──end of day (job)──► NO_SHOW
WALK_IN_PENDING ──host approves──► EXPECTED (today) ──► …
                └─host rejects──► CANCELLED
```

## Entry requirements
- FR-5: "Today's Expected Visitors" list; search by name / phone / visit ID; QR scan (P2).
- FR-6: Status transitions only as above (enforced server-side).
- FR-7: Check-in captures ID type + number (optional photo), assigns an available badge, logs `checkInAt`.
- FR-8: Host notified instantly: "Your visitor X has arrived" (M5).
- FR-9 (P2): Walk-in: guard creates entry → host approves in app → badge issued.
- FR-10: Badge issued only to visits scheduled today or approved walk-ins.

## Exit requirements
- FR-11: Check-out by badge number / QR / search; guard confirms badge returned; `checkOutAt` logged; badge → `AVAILABLE`.
- FR-12: Host marks "interview completed" (flag `interviewCompletedAt`) → shown on guard list.
- FR-13 (P2): Overstay alert when CHECKED_IN past slot end or office hours.
- FR-14: Unreturned badges list; guard/admin can mark badge `LOST`.

## Badge management (Admin)
- BG-1: Admin adds badges (number range) and views status (AVAILABLE / ISSUED / LOST).

## Entities
**Badge** — id, number, status, currentVisitId?

## Non-functional
- NFR-1: Check-in flow < 30 s: search → confirm → ID → badge auto-suggested → done (≤ 4 taps).
- NFR-2: Large touch targets; works on low-cost Android tablet.
- NFR-4: ID number masked (`XXXX-1234`) in UI.
