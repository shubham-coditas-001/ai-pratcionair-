# Cross-cutting Non-Functional Requirements

| ID | Requirement | How addressed (see DESIGN.md) |
|---|---|---|
| NFR-1 | Guard check-in < 30 s | Single-screen check-in flow, auto-suggest badge, indexed search |
| NFR-2 | Responsive, works on low-cost Android tablet | shadcn/ui + Tailwind responsive layouts, guard layout with big touch targets, minimal JS on guard routes |
| NFR-3 | RBAC on every endpoint | `authenticate` + `authorize(roles)` middleware on all routes |
| NFR-4 | ID masked in UI, encrypted at rest, retention (e.g. 90 d), DPDP compliance | AES-256-GCM field encryption, masked serializers, nightly purge job, consent text on invite |
| NFR-5 | Validation + rate limiting | Zod schemas per route, `express-rate-limit`, helmet |
| NFR-6 | UTC storage, local display | `timestamptz` columns, `date-fns-tz` on frontend |
