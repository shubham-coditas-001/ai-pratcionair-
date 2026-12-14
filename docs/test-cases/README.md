# GateKeeper — Test Case Documents

One file per module (see [`docs/requirements/`](../requirements/README.md) and [`DESIGN.md`](../../DESIGN.md)).

| Module | File |
|---|---|
| M1 Auth & Users | [01-auth-users.tests.md](01-auth-users.tests.md) |
| M2 Visitor Pre-Registration | [02-visitor-registration.tests.md](02-visitor-registration.tests.md) |
| M3 Guard Desk | [03-guard-desk.tests.md](03-guard-desk.tests.md) |
| M4 Rooms & Bookings | [04-rooms-bookings.tests.md](04-rooms-bookings.tests.md) |
| M5 Notifications | [05-notifications.tests.md](05-notifications.tests.md) |
| M6 Reports & Audit | [06-reports-audit.tests.md](06-reports-audit.tests.md) |
| Non-functional | [07-non-functional.tests.md](07-non-functional.tests.md) |

## Test strategy
| Level | Scope | Tools | Location |
|---|---|---|---|
| Unit (BE) | services, validators, utils, middlewares, serializers — DB/mailer mocked | Vitest + vi.mock | `backend/tests/unit/<module>/` |
| Integration (BE) | HTTP → routes → controllers → services → real PostgreSQL (test DB, reset per file) | Vitest + Supertest + Prisma, Testcontainers or docker compose | `backend/tests/integration/<module>/` |
| Unit (FE) | components, hooks, Zod schemas | Vitest + Testing Library + MSW | `frontend/src/features/<module>/__tests__/` |

## Conventions
- IDs: `<MOD>-U-nn` = unit, `<MOD>-I-nn` = integration, `<MOD>-FE-nn` = frontend unit.
- Each case lists the requirement it covers (traceability).
- Fixtures: seeded users `admin@`, `host1@`, `host2@`, `guard@`; badges `B-001..B-010`; rooms `Everest (10)`, `K2 (4)`.
- Time is frozen with `vi.useFakeTimers()` / `vi.setSystemTime('2026-12-14T04:30:00Z')` (10:00 IST).
- Mailer mocked with in-memory transport in integration tests; assert sent messages.
- Coverage target: services ≥ 90 % lines, overall ≥ 80 %.
