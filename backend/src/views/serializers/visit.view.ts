import { VisitFull } from '../../models/visit.model';

/** Never expose plaintext ID or encrypted blob (NFR-4) */
export const visitView = (v: VisitFull) => ({
  id: v.id,
  code: v.code,
  purpose: v.purpose,
  status: v.status,
  scheduledStart: v.scheduledStart,
  scheduledEnd: v.scheduledEnd,
  checkInAt: v.checkInAt,
  checkOutAt: v.checkOutAt,
  interviewCompletedAt: v.interviewCompletedAt,
  isWalkIn: v.isWalkIn,
  badgeReturned: v.badgeReturned,
  badge: v.badge ? { id: v.badge.id, number: v.badge.number, status: v.badge.status } : null,
  host: v.host,
  visitor: {
    id: v.visitor.id,
    name: v.visitor.name,
    phone: v.visitor.phone,
    email: v.visitor.email,
    idType: v.visitor.idType,
    idNumberMasked: v.visitor.idLast4 ? `XXXX${v.visitor.idLast4}` : null,
    photoUrl: v.visitor.photoUrl,
  },
  booking: v.bookings[0]
    ? { id: v.bookings[0].id, roomId: v.bookings[0].roomId, roomName: v.bookings[0].room.name, start: v.bookings[0].start, end: v.bookings[0].end }
    : null,
  createdAt: v.createdAt,
});

export type VisitDTO = ReturnType<typeof visitView>;
