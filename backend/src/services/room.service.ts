import { prisma } from '../config/db';
import { RoomModel, BookingModel } from '../models/room.model';
import { ApiError } from '../utils/ApiError';
import { audit, AuditCtx } from './audit.service';
import { roomView } from '../views/serializers/booking.view';

export const listRooms = async (includeInactive = false) => (await RoomModel.list(includeInactive)).map(roomView);

export async function createRoom(ctx: AuditCtx, input: { name: string; floor: string; capacity: number; amenities: string[] }) {
  return prisma.$transaction(async (tx) => {
    const r = await RoomModel.create(input, tx);
    await audit(tx, ctx, 'room.create', 'Room', r.id, null, r);
    return roomView(r);
  });
}

export async function updateRoom(ctx: AuditCtx, id: string, input: Partial<{ name: string; floor: string; capacity: number; amenities: string[]; isActive: boolean }>) {
  const before = await RoomModel.findById(id);
  if (!before) throw ApiError.notFound('Room not found');
  return prisma.$transaction(async (tx) => {
    const r = await RoomModel.update(id, input, tx);
    await audit(tx, ctx, 'room.update', 'Room', id, before, r);
    return roomView(r);
  });
}

/** Soft delete; reports future confirmed bookings that need attention */
export async function deactivateRoom(ctx: AuditCtx, id: string) {
  const room = await updateRoom(ctx, id, { isActive: false });
  const future = await BookingModel.findMany({ roomId: id, status: 'CONFIRMED', end: { gt: new Date() } });
  return { room, futureBookings: future.length };
}

/** Active rooms free for [start,end) with capacity >= n */
export async function availableRooms(start: Date, end: Date, capacity = 1, excludeRoomId?: string) {
  if (end <= start) throw ApiError.badRequest('end must be after start');
  const rooms = await prisma.room.findMany({
    where: {
      isActive: true,
      capacity: { gte: capacity },
      ...(excludeRoomId ? { id: { not: excludeRoomId } } : {}),
      bookings: { none: { status: 'CONFIRMED', start: { lt: end }, end: { gt: start } } },
    },
    orderBy: [{ capacity: 'asc' }, { name: 'asc' }],
  });
  return rooms.map(roomView);
}
