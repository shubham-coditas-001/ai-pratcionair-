# GateKeeper — Module-wise Requirements

Source: [`/REQUIREMENTS.md`](../../REQUIREMENTS.md) (v0.1). Each FR/NFR is assigned to exactly one module. Design is in [`/DESIGN.md`](../../DESIGN.md).

| # | Module | File | FRs | Phase |
|---|---|---|---|---|
| M1 | Auth & User Management | [01-auth-users.md](01-auth-users.md) | Roles, RBAC (NFR-3) | MVP (SSO → P3) |
| M2 | Visitor Pre-Registration | [02-visitor-registration.md](02-visitor-registration.md) | FR-1 – FR-4 | MVP (QR, CSV → P2) |
| M3 | Guard Desk — Entry & Exit | [03-guard-desk.md](03-guard-desk.md) | FR-5 – FR-14 | MVP (QR, walk-in, overstay → P2) |
| M4 | Meeting Rooms & Bookings | [04-rooms-bookings.md](04-rooms-bookings.md) | FR-15 – FR-24 | MVP (reminders → P2, recurring/auto-release → P3) |
| M5 | Notifications | [05-notifications.md](05-notifications.md) | FR-25 | MVP email + in-app (SMS/WhatsApp → P3) |
| M6 | Reports, Dashboard & Audit | [06-reports-audit.md](06-reports-audit.md) | FR-26 – FR-28 | MVP daily log (exports/stats → P2) |
| — | Cross-cutting NFRs | [07-non-functional.md](07-non-functional.md) | NFR-1 – NFR-6 | All |

## Module dependencies
```
M1 Auth ──► every module (identity + RBAC)
M2 Visitors ──► M3 Guard Desk (expected list) ──► M5 Notifications (arrival)
M4 Rooms ◄── M2 (optional room with visit)
M5 Notifications ◄── M2, M3, M4
M6 Reports/Audit ◄── reads M2, M3, M4; AuditLog written by all
```

## Build order (suggested)
M1 → M4 (independent) and M2 → M3 → M5 → M6.
