# M3 — Guard Desk (Entry, Exit, Badges): Test Cases

## Unit tests

### visitStatus state machine
| ID | Case | Expected | Req |
|---|---|---|---|
| GRD-U-01 | allowed: EXPECTED→CHECKED_IN, CHECKED_IN→CHECKED_OUT, EXPECTED→CANCELLED, EXPECTED→NO_SHOW, WALK_IN_PENDING→EXPECTED/CANCELLED | `canTransition` true | FR-6 |
| GRD-U-02 | disallowed: CHECKED_OUT→CHECKED_IN, CANCELLED→CHECKED_IN, EXPECTED→CHECKED_OUT, NO_SHOW→CHECKED_IN | false / throws 409 | FR-6 |

### checkin.service
| ID | Case | Expected | Req |
|---|---|---|---|
| GRD-U-03 | check-in EXPECTED visit scheduled today | CHECKED_IN, `checkInAt=now`, badge ISSUED, `visitor.arrived` emitted | FR-7, FR-8 |
| GRD-U-04 | visit scheduled tomorrow | 409 NOT_SCHEDULED_TODAY | FR-10 |
| GRD-U-05 | walk-in not yet approved | 409 NOT_APPROVED | FR-10 |
| GRD-U-06 | no badges available | 409 NO_BADGE_AVAILABLE, nothing changed | FR-7 |
| GRD-U-07 | requested badge already ISSUED | 409 BADGE_IN_USE | FR-7 |
| GRD-U-08 | auto-suggest badge | lowest-number AVAILABLE badge | NFR-1 |
| GRD-U-09 | ID number stored | `encrypt` called; plaintext not persisted | NFR-4 |
| GRD-U-10 | "today" boundary uses office TZ | 23:30 IST visit counts as today (UTC previous date) | NFR-6 |
| GRD-U-11 | check-out CHECKED_IN with badge returned | CHECKED_OUT, `checkOutAt`, badge AVAILABLE | FR-11 |
| GRD-U-12 | check-out with badge NOT returned | CHECKED_OUT, badge stays ISSUED, flagged unreturned | FR-14 |
| GRD-U-13 | check-out by badge number | resolves active visit for badge | FR-11 |
| GRD-U-14 | check-out unknown / AVAILABLE badge | 404 | FR-11 |

### walk-in, overstay, badges
| ID | Case | Expected | Req |
|---|---|---|---|
| GRD-U-15 | create walk-in | Visit WALK_IN_PENDING, `isWalkIn`, `walkin.approval_required` to host | FR-9 |
| GRD-U-16 | host approves | EXPECTED, `approvedBy` set | FR-9 |
| GRD-U-17 | other host approves | 403 | FR-9 |
| GRD-U-18 | overstay detector: past slot end / past office hours | returned in overstay list; not repeated within 30 min | FR-13 |
| GRD-U-19 | noShow job | today's EXPECTED → NO_SHOW; CHECKED_IN untouched | FR-6 |
| GRD-U-20 | create badge range B-011..B-020 | 10 badges; duplicates skipped/409 | BG-1 |
| GRD-U-21 | mark badge LOST | status LOST, excluded from suggestion | FR-14 |
| GRD-U-22 | mask helper | `ABCD1234XYZ` → `XXXXXXX4XYZ`-style, last 4 visible | NFR-4 |

## Integration tests
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| GRD-I-01 | Today list | seed visits today/tomorrow/cancelled; GET `/guard/visits/today` | only today non-cancelled, sorted by time | FR-5 |
| GRD-I-02 | Search | `?q=` name / phone / code | correct matches, case-insensitive | FR-5 |
| GRD-I-03 | QR lookup | GET `/guard/visits/by-qr/:token` | visit; bad token 404 | FR-5 |
| GRD-I-04 | Full check-in | POST check-in with ID + badge | 200; DB CHECKED_IN; badge ISSUED; host in-app notification + email; audit row | FR-7, FR-8 |
| GRD-I-05 | Concurrent check-in same badge | 2 parallel requests, different visits, same badge | one 200, one 409 | FR-7 |
| GRD-I-06 | Double check-in same visit | repeat | 409 INVALID_STATUS | FR-6 |
| GRD-I-07 | Future visit | check-in tomorrow's visit | 409 | FR-10 |
| GRD-I-08 | Walk-in flow | guard POST walk-in → check-in (409) → host approve → check-in | final 200 | FR-9, FR-10 |
| GRD-I-09 | Check-out by badge | POST `/guard/check-out {badgeNo, badgeReturned:true}` | CHECKED_OUT, badge AVAILABLE | FR-11 |
| GRD-I-10 | Unreturned badges | check-out with `badgeReturned:false`; GET `/badges?status=ISSUED&unreturned` | badge listed | FR-14 |
| GRD-I-11 | Interview completed | host POST `/visits/:id/complete`; guard list | item shows `interviewCompletedAt` | FR-12 |
| GRD-I-12 | Overstay job | freeze time past slot end, run job | notifications for host + guards | FR-13 |
| GRD-I-13 | RBAC | HOST calls check-in | 403 | NFR-3 |
| GRD-I-14 | Masking | GET visit after check-in | `idNumberMasked` only; DB column ciphertext | NFR-4 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| GRD-FE-01 | GuardTodayPage | search input autofocused; debounced filtering |
| GRD-FE-02 | CheckInSheet | badge prefilled with suggestion; confirm disabled until ID type chosen |
| GRD-FE-03 | 409 NO_BADGE_AVAILABLE | error toast shown, sheet stays open |
| GRD-FE-04 | CheckOutDialog | "badge returned" checkbox default checked |
| GRD-FE-05 | Touch targets | primary buttons have `min-h-12` class |
