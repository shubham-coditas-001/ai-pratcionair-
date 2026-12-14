export type Role = 'ADMIN' | 'HOST' | 'GUARD'
export type VisitStatus = 'WALK_IN_PENDING' | 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'NO_SHOW' | 'CANCELLED'

export interface User { id: string; name: string; email: string; phone?: string | null; role: Role; isActive: boolean; createdAt: string }
export interface UserRef { id: string; name: string; email: string }

export interface Visit {
  id: string
  code: string
  purpose: string
  status: VisitStatus
  scheduledStart: string
  scheduledEnd: string
  checkInAt: string | null
  checkOutAt: string | null
  interviewCompletedAt: string | null
  isWalkIn: boolean
  badgeReturned: boolean | null
  badge: { id: string; number: string; status: string } | null
  host: UserRef
  visitor: { id: string; name: string; phone: string; email: string | null; idType: string | null; idNumberMasked: string | null; photoUrl: string | null }
  booking: { id: string; roomId: string; roomName: string; start: string; end: string } | null
}

export interface Room { id: string; name: string; floor: string; capacity: number; amenities: string[]; isActive: boolean }
export interface Booking {
  id: string
  title: string
  start: string
  end: string
  status: 'CONFIRMED' | 'CANCELLED' | 'RELEASED'
  attendees: string[]
  room: { id: string; name: string; floor: string; capacity: number }
  organizer: UserRef
  visit: { id: string; code: string; visitorName: string } | null
}
export interface Badge { id: string; number: string; status: 'AVAILABLE' | 'ISSUED' | 'LOST'; unreturned: boolean; holder: { visitId: string; visitorName: string; checkInAt: string | null; checkOutAt: string | null } | null }
export interface Notification { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }
export interface Dashboard { expected: number; checkedIn: number; checkedOut: number; pendingWalkIns: number; roomsInUse: number; overstays: number; myBookingsToday: number }
export interface LogRow { code: string; visitor: string; phone: string; host: string; purpose: string; status: string; scheduled: string; checkIn: string; checkOut: string; badge: string; idType: string; idNumber: string }
export interface AuditItem { id: string; actorId: string | null; actorName: string | null; action: string; entity: string; entityId: string; diff: Record<string, { from: unknown; to: unknown }> | null; createdAt: string }
