# M2 — Visitor Pre-Registration: Test Cases

## Unit tests

### visit.service
| ID | Case | Expected | Req |
|---|---|---|---|
| VIS-U-01 | create visit valid | Visit `EXPECTED`, unique `code`, random `qrToken`, `visit.created` event | FR-1 |
| VIS-U-02 | existing visitor (same phone) | reuses Visitor, no duplicate | VR-5 |
| VIS-U-03 | `scheduledEnd <= scheduledStart` | 400 VALIDATION | FR-1 |
| VIS-U-04 | date in the past | 400 VALIDATION | FR-1 |
| VIS-U-05 | with room booking & room free | booking created & linked in same tx | FR-1 |
| VIS-U-06 | with room booking & room busy | 409 ROOM_CONFLICT, visit NOT created (rollback) | FR-1 |
| VIS-U-07 | reschedule `EXPECTED` visit | times updated, `visit.rescheduled` emitted | FR-3 |
| VIS-U-08 | reschedule `CHECKED_IN` visit | 409 INVALID_STATUS | FR-3 |
| VIS-U-09 | cancel `EXPECTED` | status `CANCELLED`, linked booking cancelled, event emitted | FR-3 |
| VIS-U-10 | host edits another host's visit | 403 FORBIDDEN; admin allowed | FR-3 |
| VIS-U-11 | mark interview completed when `CHECKED_IN` | `interviewCompletedAt` set | FR-12 |

### utils / validators
| ID | Case | Expected | Req |
|---|---|---|---|
| VIS-U-12 | `generateVisitCode` | format `GK-XXXXX`, no ambiguous chars, retries on collision | FR-2 |
| VIS-U-13 | `generateQrToken` | ≥ 128-bit, URL-safe, unique across 10k calls | FR-2 |
| VIS-U-14 | createVisitSchema | rejects bad phone, bad email, missing purpose | FR-1 |
| VIS-U-15 | CSV parser: valid file | returns rows mapped to DTOs | FR-4 |
| VIS-U-16 | CSV parser: bad header / invalid rows | per-row errors with row numbers; valid rows kept | FR-4 |
| VIS-U-17 | CSV > 1000 rows / > 2 MB | 413 rejected | FR-4 |

## Integration tests
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| VIS-I-01 | Create visit & invite | POST `/api/visits` as host | 201; DB row EXPECTED; invite email sent to visitor with code + address + time | FR-1, FR-2 |
| VIS-I-02 | Create with room | include `room` | 201; Booking row linked with `visitId` | FR-1 |
| VIS-I-03 | Guard cannot create | POST as GUARD | 403 | NFR-3 |
| VIS-I-04 | List my visits | GET `/api/visits?mine=true&date=` | only own visits for that date | VR-6 |
| VIS-I-05 | Reschedule | PATCH `/api/visits/:id` | 200; "rescheduled" email sent | FR-3 |
| VIS-I-06 | Cancel | POST `/visits/:id/cancel` | 200 CANCELLED; cancel email; disappears from guard today list | FR-3 |
| VIS-I-07 | Cancel twice | repeat | 409 INVALID_STATUS | FR-3 |
| VIS-I-08 | Bulk CSV | POST `/visits/bulk` 10 rows (2 bad) | 207/200 with `{created:8, errors:[{row,msg}]}`; 8 invites | FR-4 |
| VIS-I-09 | Audit | after create/update/cancel | AuditLog rows with actor + diff | FR-28 |
| VIS-I-10 | ID not exposed | GET visit | `idNumber` absent/masked | NFR-4 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| VIS-FE-01 | VisitFormDialog validation | required fields, end > start errors |
| VIS-FE-02 | "Book a room" toggle | loads free rooms for selected slot |
| VIS-FE-03 | Submit success | toast + list invalidated/refreshed |
| VIS-FE-04 | BulkUploadDialog | shows per-row error table from response |
