# GateKeeper — Design Document

**Version:** 0.1 (Draft) · **Date:** 2026-12-14
Requirements: [`REQUIREMENTS.md`](REQUIREMENTS.md) · Module breakdown: [`docs/requirements/`](docs/requirements/README.md)

> **Assumptions** (open questions in REQUIREMENTS §8, change if needed): responsive web only (no native app), **PostgreSQL**, single office, walk-ins allowed with approval, physical numbered badges.

---

## 1. Architecture

```
┌──────────────────────────┐      HTTPS/JSON       ┌───────────────────────────────┐
│ Frontend (React + Vite)  │ ───────────────────►  │ Backend (Node + Express, MVC) │
│ shadcn/ui + Tailwind     │ ◄───── SSE (notifs) ─ │ routes → controllers →        │
│ TanStack Query, RHF+Zod  │                       │ services → models (Prisma)    │
└──────────────────────────┘                       └──────┬─────────────┬──────────┘
                                                          │             │
                                                   PostgreSQL     Jobs (node-cron)
                                                                  + Nodemailer
```

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript + Vite, **shadcn/ui** (Radix + Tailwind CSS), React Router, TanStack Query, React Hook Form + Zod, date-fns-tz, lucide-react, html5-qrcode (P2) |
| Backend | Node 20 + Express + TypeScript, **MVC** structure |
| ORM / DB | Prisma + PostgreSQL 16 |
| Auth | JWT (access 15 min) + refresh token (httpOnly cookie, 7 d), bcrypt |
| Validation / Security | Zod, helmet, cors, express-rate-limit |
| Jobs | node-cron (no-show, overstay, reminders, retention purge) |
| Email | Nodemailer + Handlebars templates |
| Exports (P2) | exceljs, pdfkit |
| Testing | Vitest + Supertest (BE), Vitest + Testing Library (FE) |

---

## 3. Backend — MVC Structure

**Layer responsibilities**
- **Routes** — URL + HTTP verb → middleware chain (auth, RBAC, validation) → controller.
- **Controllers** — parse request, call service, shape the HTTP response. No business logic, no DB calls.
- **Services** — business rules (status transitions, overlap checks, badge allocation), transactions, emit events.
- **Models** — Prisma schema + thin repository functions for data access.
- **Views** — response serializers/DTOs (e.g. mask ID numbers) and email templates. The JSON API's "view" layer.

```
backend/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── app.ts                  # express app, global middleware
│   ├── server.ts               # bootstrap, start jobs
│   ├── config/                 # env.ts, db.ts (prisma client), mailer.ts
│   ├── routes/                 # index.ts + one file per module
│   │   ├── auth.routes.ts
│   │   ├── user.routes.ts
│   │   ├── visit.routes.ts
│   │   ├── guard.routes.ts
│   │   ├── badge.routes.ts
│   │   ├── room.routes.ts
│   │   ├── booking.routes.ts
│   │   ├── notification.routes.ts
│   │   └── report.routes.ts
│   ├── controllers/            # auth.controller.ts, visit.controller.ts, ...
│   ├── services/               # auth.service.ts, visit.service.ts, checkin.service.ts,
│   │                           # booking.service.ts, notification.service.ts, audit.service.ts ...
│   ├── models/                 # user.model.ts, visit.model.ts ... (repositories over Prisma)
│   ├── views/
│   │   ├── serializers/        # visit.view.ts (masks idNumber), booking.view.ts ...
│   │   └── emails/             # invite.hbs, arrival.hbs, booking-updated.hbs ...
│   ├── validators/             # Zod schemas per module
│   ├── middlewares/            # authenticate, authorize(roles), validate(schema),
│   │                           # rateLimiter, errorHandler, auditLogger
│   ├── jobs/                   # noShow.job.ts, overstay.job.ts, reminder.job.ts, retention.job.ts
│   ├── events/                 # eventBus.ts (EventEmitter) + listeners → notifications
│   ├── utils/                  # crypto.ts (AES-GCM), qr.ts, time.ts, ApiError.ts
│   └── types/
├── tests/
├── .env.example
└── package.json
```

**Request flow example — check-in**
```
POST /api/guard/visits/:id/check-in
 → authenticate → authorize('GUARD','ADMIN') → validate(checkInSchema)
 → guardController.checkIn
 → checkinService.checkIn()   [tx: assert status=EXPECTED & today, encrypt ID,
                                allocate badge, set CHECKED_IN, audit]
 → eventBus.emit('visitor.arrived') → notificationService (in-app SSE + email to host)
 → visitView.toGuardDTO(visit) → 200 JSON
```

**Conventions**
- Response envelope: `{ data, meta? }` on success; `{ error: { code, message, details? } }` on failure.
- Errors thrown as `ApiError(status, code, msg)` and handled by `errorHandler`.
- Every mutating service call writes an `AuditLog` row in the same transaction.

---

## 4. Data Model (Prisma, abridged)

```prisma
enum Role         { ADMIN HOST GUARD }
enum VisitStatus  { WALK_IN_PENDING EXPECTED CHECKED_IN CHECKED_OUT NO_SHOW CANCELLED }
enum BadgeStatus  { AVAILABLE ISSUED LOST }
enum BookingStatus{ CONFIRMED CANCELLED RELEASED }

model User {
  id String @id @default(uuid())
  name String; email String @unique; phone String?
  role Role; passwordHash String; isActive Boolean @default(true)
  createdAt DateTime @default(now()); updatedAt DateTime @updatedAt
}
model Visitor {
  id String @id @default(uuid())
  name String; phone String; email String?
  idType String?; idNumberEnc String?; photoUrl String?
  @@index([phone])
}
model Visit {
  id String @id @default(uuid())
  code String @unique            // short human visit ID, e.g. GK-7F3K2
  visitorId String; hostId String; purpose String
  scheduledStart DateTime @db.Timestamptz; scheduledEnd DateTime @db.Timestamptz
  status VisitStatus @default(EXPECTED)
  badgeId String?; checkInAt DateTime?; checkOutAt DateTime?
  interviewCompletedAt DateTime?
  qrToken String @unique; isWalkIn Boolean @default(false); approvedById String?
  bookingId String?
  @@index([scheduledStart, status])
}
model Badge   { id String @id @default(uuid()); number String @unique; status BadgeStatus @default(AVAILABLE) }
model Room    { id String @id @default(uuid()); name String @unique; floor String; capacity Int; amenities String[]; isActive Boolean @default(true) }
model Booking {
  id String @id @default(uuid())
  roomId String; organizerId String; title String
  start DateTime @db.Timestamptz; end DateTime @db.Timestamptz
  attendees String[]; visitId String?; status BookingStatus @default(CONFIRMED)
  @@index([roomId, start])
}
model Notification { id String @id @default(uuid()); userId String; type String; title String; body String; link String?; readAt DateTime?; createdAt DateTime @default(now()) }
model AuditLog     { id String @id @default(uuid()); actorId String?; action String; entity String; entityId String; diff Json?; ip String?; createdAt DateTime @default(now()) }
```

**Double-booking guard (FR-18)** — raw migration adds a Postgres exclusion constraint so overlaps are impossible even under concurrency:
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT no_overlap
  EXCLUDE USING gist ("roomId" WITH =, tstzrange("start","end",'[)') WITH &&)
  WHERE (status = 'CONFIRMED');
```
Violation → service maps to `409 ROOM_CONFLICT` (+ alternatives for extend).

---

## 5. REST API (by module)

All routes prefixed `/api`. Roles: A=Admin, H=Host, G=Guard.

| Module | Method & Path | Roles | FR |
|---|---|---|---|
| Auth | POST `/auth/login` · POST `/auth/refresh` · POST `/auth/logout` · GET `/auth/me` | public / any | AUTH-1,2 |
| Users | GET/POST `/users` · PATCH `/users/:id` · PATCH `/users/:id/deactivate` | A | AUTH-4 |
| Visits | POST `/visits` · GET `/visits?date&status&mine` · GET/PATCH `/visits/:id` · POST `/visits/:id/cancel` · POST `/visits/:id/complete` | H, A | FR-1,3,12 |
| Visits | POST `/visits/bulk` (CSV) | H, A | FR-4 |
| Visits | POST `/visits/:id/approve` · POST `/visits/:id/reject` | H (host of visit) | FR-9 |
| Guard | GET `/guard/visits/today?q=` · GET `/guard/visits/by-qr/:token` | G, A | FR-5 |
| Guard | POST `/guard/walk-ins` | G | FR-9 |
| Guard | POST `/guard/visits/:id/check-in` · POST `/guard/visits/:id/check-out` · POST `/guard/check-out` (by badge no.) | G, A | FR-7,10,11 |
| Badges | GET `/badges?status=` · POST `/badges` (range) · PATCH `/badges/:id` (mark LOST) | A (G read) | FR-14 |
| Rooms | GET `/rooms` · POST/PATCH/DELETE `/rooms/:id` | read: all, write: A | FR-15 |
| Bookings | GET `/bookings?date&roomId` · GET `/rooms/availability?start&end&capacity` | H, A | FR-16 |
| Bookings | POST `/bookings` · PATCH `/bookings/:id` · POST `/bookings/:id/extend {minutes}` · POST `/bookings/:id/cancel` · POST `/bookings/:id/release` | H (organizer), A | FR-17,20–22 |
| Notifications | GET `/notifications` · PATCH `/notifications/:id/read` · GET `/notifications/stream` (SSE) | any | FR-25 |
| Reports | GET `/reports/visitor-log?from&to&format=json|xlsx|pdf` · GET `/reports/room-utilization` · GET `/reports/dashboard` | A (H own) | FR-26,27 |
| Audit | GET `/audit-logs?entity&actor&from&to` | A | FR-28 |

---

## 6. Frontend — React + shadcn/ui

### 6.1 Structure (feature-based, mirrors backend modules)
```
frontend/
├── components.json             # shadcn config
├── src/
│   ├── main.tsx, App.tsx
│   ├── components/
│   │   ├── ui/                 # shadcn generated: button, input, card, table, dialog, sheet,
│   │   │                       # form, select, calendar, popover, badge, tabs, toast(sonner),
│   │   │                       # dropdown-menu, command, data-table, skeleton, alert-dialog
│   │   └── layout/             # AppShell (sidebar), GuardShell (tablet), RoleGuard, NotificationBell
│   ├── features/
│   │   ├── auth/               # LoginPage, useAuth, api.ts
│   │   ├── users/              # UsersPage (admin)
│   │   ├── visits/             # MyVisitsPage, VisitFormDialog, BulkUploadDialog, VisitDetail
│   │   ├── guard/              # GuardTodayPage, CheckInSheet, CheckOutDialog, WalkInDialog, QrScanner
│   │   ├── badges/             # BadgesPage
│   │   ├── rooms/              # RoomsAdminPage, RoomFormDialog
│   │   ├── bookings/           # RoomTimelinePage, BookingDialog, ExtendMenu, AlternativesDialog
│   │   ├── notifications/      # NotificationsPopover, useNotificationStream (SSE)
│   │   └── reports/            # DashboardPage, VisitorLogPage, UtilizationPage, AuditLogPage
│   ├── lib/                    # apiClient (fetch + refresh), queryClient, utils (cn), time.ts
│   ├── hooks/
│   └── routes.tsx
└── tailwind.config.ts
```
Each feature folder: `api.ts` (TanStack Query hooks), `schemas.ts` (Zod, shared shape with backend), `components/`, `pages/`.

### 6.2 Routes & role access
| Route | Page | Roles |
|---|---|---|
| `/login` | Login | public |
| `/` | Dashboard (role-aware cards) | all |
| `/visits` | My visits + "New visit" | H, A |
| `/guard` | Today's expected (tablet layout) | G, A |
| `/guard/checkout` | Check-out by badge | G |
| `/rooms` | Room timeline + book | H, A |
| `/admin/users`, `/admin/rooms`, `/admin/badges` | Management | A |
| `/reports`, `/reports/audit` | Reports, audit | A |

### 6.3 Key screens (shadcn components)
- **Guard Today** — `Input` search (autofocus) + QR button; list of `Card`s with visitor name, host, slot, status `Badge`; big `Button` "Check in". Tapping opens `Sheet` (CheckInSheet): ID type `Select`, ID number `Input`, auto-suggested badge number, "Confirm" → `toast`. Target: ≤ 4 taps (NFR-1).
- **Visit form** — `Dialog` + `Form` (RHF + Zod), `Calendar` in `Popover` for date, time-slot `Select`, optional "Book a room" toggle showing free rooms.
- **Room timeline** — rooms as rows, 15-min columns for selected day (custom grid with Tailwind), click empty slot → `BookingDialog`; own bookings show `DropdownMenu`: Extend 15/30/60, Edit, Release, Cancel (`AlertDialog`). Extend conflict → `AlternativesDialog`.
- **Reports** — shadcn `DataTable` (TanStack Table) with filters, export buttons.
- **Notifications** — `Popover` bell with unread count, fed by SSE.

### 6.4 UX / theming
- shadcn default theme with CSS variables; light/dark support.
- Guard layout: larger base font (18px), 48px min touch targets, no sidebar, bottom nav.
- All times from API in UTC ISO → displayed via `formatInTimeZone(Asia/Kolkata)` (NFR-6).
- ID numbers always arrive masked from API; UI never sees plaintext.

---

## 7. Key Flows

**Pre-registration → arrival**
```
Host: VisitFormDialog → POST /visits → Visit(EXPECTED, qrToken) → email invite
Guard: /guard search/scan → CheckInSheet → POST check-in
      → Visit CHECKED_IN, Badge ISSUED → SSE + email "Visitor arrived" to host
Host: "Interview completed" → flag on guard list
Guard: check-out by badge no. → Visit CHECKED_OUT, Badge AVAILABLE
```

**Walk-in (P2)**: Guard → POST /guard/walk-ins (WALK_IN_PENDING) → host notified → approve → EXPECTED → normal check-in.

**Extend booking**: POST /bookings/:id/extend → tx update end → exclusion constraint OK → 200; violated → 409 + `alternatives` (free rooms, capacity ≥ current).

## 8. Background Jobs
| Job | Schedule | Action |
|---|---|---|
| noShow | daily 23:59 local | EXPECTED visits of today → NO_SHOW |
| overstay (P2) | every 5 min | CHECKED_IN past slot end / office hours → alert host + guard |
| meetingReminder (P2) | every minute | bookings ending in 10 min → "Extend?" notification |
| autoRelease (P3) | every minute | no check-in X min after start → RELEASED |
| retention | daily 02:00 | purge/anonymize visitor ID data older than configured days (default 90) |

## 9. Security & Compliance
- JWT access token in memory, refresh token in httpOnly, SameSite=Strict cookie.
- `authorize(...roles)` on every route + ownership checks in services (host can only edit own visits/bookings).
- `idNumber` encrypted with AES-256-GCM (key from env / KMS); masked in serializers; never logged.
- Zod validation on body/query/params; helmet; CORS allow-list; rate limits (login 5/min/IP, API 100/min/user).
- Append-only AuditLog; retention job for DPDP; consent notice in invite email.

## 10. Environments & Config
`.env`: `DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET, ENCRYPTION_KEY, SMTP_*, APP_URL, OFFICE_TZ=Asia/Kolkata, OFFICE_HOURS=09:00-19:00, RETENTION_DAYS=90`.
Local dev: `docker compose up postgres`, `npm run dev` in `backend/` and `frontend/` (Vite proxy `/api` → `:4000`).

## 11. Delivery Plan
| Phase | Modules |
|---|---|
| MVP | M1 auth/RBAC, M2 create/reschedule/cancel + email invite, M3 expected list/check-in/out/badges, M4 rooms + booking + extend/update/cancel, M5 email + in-app arrival, M6 daily visitor log + audit |
| P2 | QR invites & scan, walk-in approval, overstay, exports, CSV upload, meeting reminders, utilization stats |
| P3 | SSO, calendar sync, SMS/WhatsApp, recurring bookings, auto-release, multi-location |
