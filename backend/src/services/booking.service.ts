import { Prisma } from '@prisma/client';
import { prisma, Tx } from '../config/db';
import { BookingModel, RoomModel } from '../models/room.model';
import { ApiError } from '../utils/ApiError';
import { isQuarterHour, officeDayRange } from '../utils/time';
import { audit, AuditCtx } from './audit.service';
import { eventBus } from '../events/eventBus';
import { bookingView } from '../views/serializers/booking.view';
import { availableRooms } from './room.service';

type Ctx = AuditCtx & { actorId: string; role: 'ADMIN' | 'HOST' | 'GUARD' };

export interface BookingInput {
  roomId: string;
  title: string;
  start: Date;
  end: Date;
  attendees: string[];
  visitId?: string;
  organizerId?: string;
}

/** Postgres exclusion constraint violation -> 409 (FR-18, race-safe) */
export function isOverlapError(e: unknown) {
  const msg = (e as Error)?.message ?? '';
  return msg.includes('booking_no_overlap') || msg.includes('23P01') || msg.includes('conflicting key value violates exclusion constraint');
}

function validateTimes(start: Date, end: Date, now: Date) {
  if (end <= start) throw ApiError.badRequest('end must be after start');
  if (!isQuarterHour(start) || !isQuarterHour(end)) throw ApiError.badRequest('Times must be on 15-minute boundaries');
  if (start < new Date(now.getTime() - 15 * 60_000)) throw ApiError.badRequest('Cannot book in the past');
}

function assertOwner(ctx: Ctx, organizerId: string) {
  if (ctx.role !== 'ADMIN' && ctx.actorId !== organizerId) throw ApiError.forbidden('Only the organizer or an admin can change this booking');
}

async function guardRoom(tx: Tx, roomId: string, start: Date, end: Date, excludeId?: string) {
  const room = await RoomModel.findById(roomId, tx);
  if (!room) throw ApiError.notFound('Room not found');
  if (!room.isActive) throw ApiError.badRequest('Room is not available for booking');
  const clashes = await BookingModel.conflicts(roomId, start, end, excludeId, tx);
  if (clashes.length) throw ApiError.conflict('ROOM_CONFLICT', 'Room is already booked for that time');
  return room;
}

async function withOverlapGuard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isOverlapError(e)) throw ApiError.conflict('ROOM_CONFLICT', 'Room is already booked for that time');
    throw e;
  }
}

export async function createBookingTx(tx: Tx, ctx: Ctx, input: BookingInput, now = new Date()) {
  validateTimes(input.start, input.end, now);
  await guardRoom(tx, input.roomId, input.start, input.end);
  const b = await BookingModel.create(
    {
      roomId: input.roomId,
      title: input.title,
      start: input.start,
      end: input.end,
      attendees: input.attendees,
      visitId: input.visitId,
      organizerId: input.organizerId ?? ctx.actorId,
    },
    tx,
  );
  await audit(tx, ctx, 'booking.create', 'Booking', b.id, null, { roomId: b.roomId, title: b.title, start: b.start, end: b.end });
  return b;
}

export async function createBooking(ctx: Ctx, input: BookingInput, now = new Date()) {
  if (input.visitId) {
    const visit = await prisma.visit.findUnique({ where: { id: input.visitId } });
    if (!visit) throw ApiError.notFound('Visit not found');
    if (ctx.role !== 'ADMIN' && visit.hostId !== ctx.actorId) throw ApiError.forbidden('You can only link your own visits');
  }
  const b = await withOverlapGuard(() => prisma.$transaction((tx) => createBookingTx(tx, ctx, input, now)));
  return bookingView(b);
}

export async function listBookings(q: { date?: string; roomId?: string; mine?: string }, ctx: Ctx) {
  const where: Prisma.BookingWhereInput = { status: 'CONFIRMED' };
  const r = officeDayRange(q.date ?? new Date());
  where.start = { lt: r.end };
  where.end = { gt: r.start };
  if (q.roomId) where.roomId = q.roomId;
  if (q.mine === 'true') where.organizerId = ctx.actorId;
  return (await BookingModel.findMany(where)).map(bookingView);
}

export async function updateBookingTx(
  tx: Tx,
  ctx: Ctx,
  id: string,
  input: Partial<Omit<BookingInput, 'visitId' | 'organizerId'>>,
  now = new Date(),
  opts: { skipOwnerCheck?: boolean } = {},
) {
  const before = await BookingModel.findById(id, tx);
  if (!before) throw ApiError.notFound('Booking not found');
  if (!opts.skipOwnerCheck) assertOwner(ctx, before.organizerId);
  if (before.status !== 'CONFIRMED') throw ApiError.conflict('INVALID_STATUS', 'Booking is not active');
  const start = input.start ?? before.start;
  const end = input.end ?? before.end;
  const roomId = input.roomId ?? before.roomId;
  const timeOrRoomChanged = start.getTime() !== before.start.getTime() || end.getTime() !== before.end.getTime() || roomId !== before.roomId;
  if (timeOrRoomChanged) {
    if (end <= start) throw ApiError.badRequest('end must be after start');
    if (!isQuarterHour(start) || !isQuarterHour(end)) throw ApiError.badRequest('Times must be on 15-minute boundaries');
    if (end <= now) throw ApiError.badRequest('Cannot move a booking into the past');
    await guardRoom(tx, roomId, start, end, id);
  }
  const after = await BookingModel.update(id, { roomId, start, end, title: input.title, attendees: input.attendees }, tx);
  await audit(tx, ctx, 'booking.update', 'Booking', id, pick(before), pick(after));
  return after;
}

export async function updateBooking(ctx: Ctx, id: string, input: Partial<Omit<BookingInput, 'visitId' | 'organizerId'>>, now = new Date()) {
  const b = await withOverlapGuard(() => prisma.$transaction((tx) => updateBookingTx(tx, ctx, id, input, now)));
  eventBus.emitEvent('booking.updated', { bookingId: id, change: 'updated' });
  return bookingView(b);
}

/** FR-20: extend; on conflict return alternative free rooms */
export async function extendBooking(ctx: Ctx, id: string, minutes: 15 | 30 | 60, now = new Date()) {
  const b = await BookingModel.findById(id);
  if (!b) throw ApiError.notFound('Booking not found');
  assertOwner(ctx, b.organizerId);
  if (b.status !== 'CONFIRMED') throw ApiError.conflict('INVALID_STATUS', 'Booking is not active');
  if (b.end <= now) throw ApiError.conflict('INVALID_STATUS', 'Booking has already ended');
  const newEnd = new Date(b.end.getTime() + minutes * 60_000);
  try {
    const after = await withOverlapGuard(() => prisma.$transaction((tx) => updateBookingTx(tx, ctx, id, { end: newEnd }, now)));
    return bookingView(after);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'ROOM_CONFLICT') {
      const from = b.start > now ? b.start : now;
      const alternatives = await availableRooms(from, newEnd, b.room.capacity, b.roomId);
      throw ApiError.conflict('ROOM_CONFLICT', 'Room is booked right after this meeting', { alternatives });
    }
    throw e;
  }
}

export async function cancelBooking(ctx: Ctx, id: string) {
  const before = await BookingModel.findById(id);
  if (!before) throw ApiError.notFound('Booking not found');
  assertOwner(ctx, before.organizerId);
  if (before.status !== 'CONFIRMED') throw ApiError.conflict('INVALID_STATUS', 'Booking is not active');
  const after = await prisma.$transaction(async (tx) => {
    const b = await BookingModel.update(id, { status: 'CANCELLED' }, tx);
    await audit(tx, ctx, 'booking.cancel', 'Booking', id, { status: before.status }, { status: 'CANCELLED' });
    return b;
  });
  eventBus.emitEvent('booking.updated', { bookingId: id, change: 'cancelled' });
  return bookingView(after);
}

/** FR-22: release early - meeting in progress ends now (rounded up to next 15 min) */
export async function releaseBooking(ctx: Ctx, id: string, now = new Date()) {
  const before = await BookingModel.findById(id);
  if (!before) throw ApiError.notFound('Booking not found');
  assertOwner(ctx, before.organizerId);
  if (before.status !== 'CONFIRMED') throw ApiError.conflict('INVALID_STATUS', 'Booking is not active');
  if (before.start > now) throw ApiError.conflict('NOT_STARTED', 'Meeting has not started — cancel it instead');
  if (before.end <= now) throw ApiError.conflict('INVALID_STATUS', 'Booking has already ended');
  const q = 15 * 60_000;
  let end = new Date(Math.ceil(now.getTime() / q) * q);
  if (end > before.end) end = before.end;
  if (end <= before.start) end = new Date(before.start.getTime() + q);
  const after = await prisma.$transaction(async (tx) => {
    const b = await BookingModel.update(id, { status: 'RELEASED', end }, tx);
    await audit(tx, ctx, 'booking.release', 'Booking', id, { status: before.status, end: before.end }, { status: 'RELEASED', end });
    return b;
  });
  return bookingView(after);
}

const pick = (b: { roomId: string; title: string; start: Date; end: Date; attendees: string[] }) => ({
  roomId: b.roomId,
  title: b.title,
  start: b.start,
  end: b.end,
  attendees: b.attendees,
});
