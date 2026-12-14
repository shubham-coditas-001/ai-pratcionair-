# M5 — Notifications

## Scope
Email and in-app notifications triggered by domain events; scheduled jobs.

## Events (FR-25)
| Event | Recipient | Channel | Phase |
|---|---|---|---|
| Invite sent / rescheduled / cancelled | Visitor | Email | MVP |
| Visitor arrived | Host | In-app + email | MVP |
| Walk-in approval required | Host | In-app | P2 |
| Booking updated / cancelled | Attendees | Email | MVP |
| Meeting reminder + "Extend?" | Organizer | In-app | P2 |
| Overstay alert | Host + Guard | In-app | P2 |

## Requirements
- NT-1: Notifications sent asynchronously (queue/job) — API response not blocked.
- NT-2: In-app notifications stored, with unread count and mark-as-read.
- NT-3: Real-time delivery to browser (Server-Sent Events or WebSocket).
- NT-4: Email templates per event; failures retried 3× and logged.
- NT-5 (P3): SMS / WhatsApp channel.

## Entities
**Notification** — id, userId, type, title, body, link, readAt, createdAt
