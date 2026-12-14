# M6 — Reports, Dashboard & Audit

## Requirements
- FR-26: Daily visitor log (visitor, host, in/out time, badge, status); filter by date range/host; Excel/PDF export (P2).
- FR-27 (P2): Room utilization (% booked hours per room) and no-show stats.
- FR-28: Audit trail of all create/update/delete actions: who, what, when, diff.
- RP-4: Dashboard cards — today's expected, checked-in, checked-out, overstays, rooms in use.
- RP-5: Admin only for full reports; hosts see their own visits.

## Entities
**AuditLog** — id, actorId, action, entity, entityId, diff (JSON), ip, timestamp

## Rules
- Audit log is append-only (no update/delete API).
- ID numbers never appear in exports unmasked.
