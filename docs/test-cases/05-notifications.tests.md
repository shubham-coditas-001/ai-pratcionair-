# M5 — Notifications: Test Cases

## Unit tests
| ID | Case | Expected | Req |
|---|---|---|---|
| NTF-U-01 | `visit.created` listener | invite email queued to visitor with code, address, time (local TZ) | FR-2, FR-25 |
| NTF-U-02 | `visit.rescheduled` / `visit.cancelled` | correct template to visitor | FR-3 |
| NTF-U-03 | `visitor.arrived` | in-app Notification for host + email; text "Your visitor X has arrived" | FR-8 |
| NTF-U-04 | `walkin.approval_required` | in-app to host with approve link | FR-9 |
| NTF-U-05 | `booking.updated` | email to each attendee, not organizer duplicate | FR-21 |
| NTF-U-06 | meeting reminder | in-app with "Extend?" action link | FR-23 |
| NTF-U-07 | overstay | in-app to host and all active guards | FR-13 |
| NTF-U-08 | template rendering | all placeholders filled; no `{{` left; HTML escaped | NT-4 |
| NTF-U-09 | mailer failure | retried 3× with backoff, then logged as failed; no throw to caller | NT-4 |
| NTF-U-10 | mark as read | `readAt` set; only owner may mark | NT-2 |
| NTF-U-11 | unread count | counts `readAt IS NULL` for user | NT-2 |
| NTF-U-12 | SSE hub | publish to user X reaches only X's connections; disconnect cleans up | NT-3 |
| NTF-U-13 | email never contains ID number | template data excludes `idNumber` | NFR-4 |

## Integration tests
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| NTF-I-01 | Arrival end-to-end | host opens SSE `/notifications/stream`; guard checks in visitor | host stream receives event < 2 s; Notification row exists | FR-8, NT-3 |
| NTF-I-02 | Async | mailer stub delays 3 s; create visit | API responds < 500 ms; email sent later | NT-1 |
| NTF-I-03 | List & read | GET `/notifications`, PATCH `/:id/read` | unread → read; count decrements | NT-2 |
| NTF-I-04 | Ownership | host2 PATCH host1's notification | 404/403 | NFR-3 |
| NTF-I-05 | SSE auth | connect without token | 401 | NFR-3 |
| NTF-I-06 | Invite content | create visit; inspect captured mail | to, subject, code, address, reporting time | FR-2 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| NTF-FE-01 | NotificationBell | badge shows unread count; hidden when 0 |
| NTF-FE-02 | useNotificationStream | new event prepends item + toast; reconnects on error |
| NTF-FE-03 | Click notification | marks read and navigates to `link` |
