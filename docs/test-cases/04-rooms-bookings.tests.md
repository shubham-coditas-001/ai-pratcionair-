# M4 — Rooms & Bookings: Test Cases

## Unit tests

### room.service
| ID | Case | Expected | Req |
|---|---|---|---|
| BKG-U-01 | create room valid | saved with amenities | FR-15 |
| BKG-U-02 | duplicate name / capacity ≤ 0 | 409 / 400 | FR-15 |
| BKG-U-03 | deactivate room with future bookings | room inactive; future bookings returned in warning (or blocked — per config) | FR-15 |

### booking.service
| ID | Case | Expected | Req |
|---|---|---|---|
| BKG-U-04 | `overlaps(a,b)` helper: touching edges 10:00–11:00 vs 11:00–12:00 | false (half-open) | FR-18 |
| BKG-U-05 | `overlaps` partial / containing / identical | true | FR-18 |
| BKG-U-06 | book free slot | CONFIRMED | FR-17 |
| BKG-U-07 | book overlapping slot | 409 ROOM_CONFLICT | FR-18 |
| BKG-U-08 | overlap with CANCELLED/RELEASED booking | allowed | FR-18 |
| BKG-U-09 | start not on 15-min boundary / in past / end ≤ start | 400 | FR-17 |
| BKG-U-10 | inactive room | 400 ROOM_INACTIVE | FR-15 |
| BKG-U-11 | extend 30 min, room free | end += 30 | FR-20 |
| BKG-U-12 | extend invalid minutes (20) | 400 | FR-20 |
| BKG-U-13 | extend blocked | 409 + alternatives: free, active, capacity ≥ current, excluding current room | FR-20 |
| BKG-U-14 | update title/attendees | saved; `booking.updated` emitted with attendees | FR-21 |
| BKG-U-15 | update move to busy room | 409 | FR-21 |
| BKG-U-16 | cancel | CANCELLED, event emitted | FR-22 |
| BKG-U-17 | release early (in progress) | RELEASED, `end=now` rounded | FR-22 |
| BKG-U-18 | release not-started booking | 409 (use cancel) | FR-22 |
| BKG-U-19 | non-organizer host edits | 403; admin allowed | rules |
| BKG-U-20 | availability(start,end,capacity) | returns only free rooms with capacity ≥ n | FR-16 |
| BKG-U-21 | reminder job selects bookings ending in 10 min, once | notify organizer once | FR-23 |
| BKG-U-22 | recurring expansion weekly until date (P3) | correct occurrences, conflicts reported | FR-19 |
| BKG-U-23 | auto-release no check-in after X min (P3) | RELEASED | FR-24 |

## Integration tests
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| BKG-I-01 | Admin room CRUD | POST/PATCH/DELETE `/rooms` | 201/200/204; host POST → 403 | FR-15 |
| BKG-I-02 | Day timeline | seed bookings; GET `/bookings?date=` | all rooms' bookings for that local day | FR-16 |
| BKG-I-03 | Book | POST `/bookings` | 201 | FR-17 |
| BKG-I-04 | Overlap rejected | second overlapping POST | 409 ROOM_CONFLICT | FR-18 |
| BKG-I-05 | **Concurrency** | 10 parallel POSTs same room/slot | exactly 1 × 201, 9 × 409 (exclusion constraint) | FR-18 |
| BKG-I-06 | Adjacent bookings | 10–11 and 11–12 | both 201 | FR-18 |
| BKG-I-07 | Extend ok | POST `/bookings/:id/extend {30}` | 200 new end | FR-20 |
| BKG-I-08 | Extend blocked | next slot booked | 409 with `alternatives[]` non-empty | FR-20 |
| BKG-I-09 | Update attendees | PATCH | 200; emails to attendees | FR-21 |
| BKG-I-10 | Cancel frees room | cancel then rebook same slot | 201 | FR-22 |
| BKG-I-11 | Release early | freeze mid-meeting, POST release, rebook rest | 201 | FR-22 |
| BKG-I-12 | Linked visit | book with `visitId`; cancel visit | booking cancelled | FR-17 |
| BKG-I-13 | Other host modifies | PATCH as host2 | 403 | rules |
| BKG-I-14 | Timezone | booking 10:00 IST stored as 04:30Z; returned ISO UTC | correct | NFR-6 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| BKG-FE-01 | RoomTimeline renders bookings in correct 15-min columns | positions match |
| BKG-FE-02 | Click empty slot | BookingDialog prefilled with room + time |
| BKG-FE-03 | Extend menu 409 | AlternativesDialog lists rooms; choosing one calls PATCH move |
| BKG-FE-04 | Cancel uses AlertDialog confirm | no request on dismiss |
