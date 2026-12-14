# GateKeeper — Visitor & Meeting Room Management

Docs: [Requirements](REQUIREMENTS.md) · [Module requirements](docs/requirements/README.md) · [Design](DESIGN.md) · [Test cases](docs/test-cases/README.md)

| Part | Stack |
|---|---|
| `backend/` | Node + Express + TypeScript (MVC: routes → controllers → services → models, views = serializers/email templates), Prisma, PostgreSQL |
| `frontend/` | React + Vite + TypeScript, shadcn/ui (Radix) + Tailwind, TanStack Query, React Hook Form + Zod |

## Prerequisites
- Node 20+
- PostgreSQL 14+ (needs the `btree_gist` extension, bundled with Postgres — used to block double bookings)

## 1. Backend
```bash
cd backend
npm install
cp .env.example .env         # then set DATABASE_URL password and ENCRYPTION_KEY
createdb gatekeeper          # and: createdb gatekeeper_test (for integration tests)
npx prisma migrate deploy    # creates tables + overlap constraint
npm run db:seed              # demo users, rooms, badges
npm run dev                  # http://localhost:4000/api/health
```
`.env` was generated with random JWT secrets and an encryption key — only `DATABASE_URL`'s password needs filling in (also in `.env.test`).
Without `SMTP_HOST`, emails are logged to the console instead of being sent.

**Demo logins** (password `Password@123`): `admin@gatekeeper.local`, `host1@gatekeeper.local`, `host2@gatekeeper.local`, `guard@gatekeeper.local`

## 2. Frontend
```bash
cd frontend
npm install
npm run dev                  # http://localhost:5173 (proxies /api to :4000)
```

## Tests
```bash
cd backend
npm run test:unit            # no database needed
npx dotenv -e .env.test -- prisma migrate deploy   # once, on gatekeeper_test
npm run test:int             # integration tests against gatekeeper_test (truncated per test)

cd ../frontend
npm test
```
Test IDs in the code (e.g. `GRD-I-05`) map to [docs/test-cases](docs/test-cases/README.md).

## Background jobs (run inside the API process)
| Job | When | What |
|---|---|---|
| no-show | 23:59 office time | EXPECTED visits → NO_SHOW |
| overstay | every 5 min | alert host + guards (FR-13) |
| reminders | every minute | "meeting ends in 10 min — extend?" (FR-23) |
| retention | 02:00 | wipe visitor ID/photo data older than `RETENTION_DAYS` (NFR-4) |
