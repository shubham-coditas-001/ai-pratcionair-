# M4 — Meeting Rooms & Bookings

## Scope
Room catalogue, availability timeline, booking, extend/update/cancel, reminders.

## Room management
- FR-15: Admin CRUD rooms: name, floor, capacity, amenities (TV, VC, whiteboard); deactivate room.

## Booking
- FR-16: Calendar / timeline view of all rooms per day.
- FR-17: Book: room, date, start/end, title, attendees, optional linked visit.
- FR-18: Server-side overlap check — reject if `[start,end)` overlaps any CONFIRMED booking in same room (DB constraint + transaction).
- FR-19 (P3): Recurring bookings (daily/weekly, until date).

## Extend / Update / Cancel
- FR-20: Extend by 15/30/60 min if free; otherwise return alternative free rooms (capacity ≥ current, same time window).
- FR-21: Update time, room, title, attendees; attendees notified.
- FR-22: Cancel, or release early (sets `end = now`), freeing room.
- FR-23 (P2): Reminder 10 min before end with "Extend?" action.
- FR-24 (P3): Auto-release if no check-in within X min of start.

## Rules
- Only organizer or admin can modify a booking.
- Booking granularity: 15 min. Cannot book in the past.

## Entities
**Room** — id, name, floor, capacity, amenities[], isActive
**Booking** — id, roomId, organizerId, title, start, end, attendees[], visitId?, status (CONFIRMED / CANCELLED / RELEASED), checkedInAt?

## Acceptance criteria
- Two concurrent requests for the same slot → exactly one succeeds, other gets 409.
- Extend when blocked returns 409 with `alternatives: Room[]`.
