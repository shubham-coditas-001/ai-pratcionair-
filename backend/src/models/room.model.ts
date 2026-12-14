import { Prisma } from '@prisma/client';
import { prisma, Tx } from '../config/db';

export const RoomModel = {
  list: (includeInactive = false) => prisma.room.findMany({ where: includeInactive ? {} : { isActive: true }, orderBy: [{ floor: 'asc' }, { name: 'asc' }] }),
  findById: (id: string, db: Tx = prisma) => db.room.findUnique({ where: { id } }),
  create: (data: Prisma.RoomCreateInput, db: Tx = prisma) => db.room.create({ data }),
  update: (id: string, data: Prisma.RoomUpdateInput, db: Tx = prisma) => db.room.update({ where: { id }, data }),
};

export const bookingInclude = {
  room: true,
  organizer: { select: { id: true, name: true, email: true } },
  visit: { select: { id: true, code: true, visitor: { select: { name: true } } } },
} satisfies Prisma.BookingInclude;
export type BookingFull = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export const BookingModel = {
  findById: (id: string, db: Tx = prisma) => db.booking.findUnique({ where: { id }, include: bookingInclude }),
  findMany: (where: Prisma.BookingWhereInput) => prisma.booking.findMany({ where, include: bookingInclude, orderBy: { start: 'asc' } }),
  create: (data: Prisma.BookingUncheckedCreateInput, db: Tx = prisma) => db.booking.create({ data, include: bookingInclude }),
  update: (id: string, data: Prisma.BookingUncheckedUpdateInput, db: Tx = prisma) => db.booking.update({ where: { id }, data, include: bookingInclude }),
  /** Confirmed bookings overlapping [start,end) in a room (half-open) */
  conflicts: (roomId: string, start: Date, end: Date, excludeId?: string, db: Tx = prisma) =>
    db.booking.findMany({
      where: { roomId, status: 'CONFIRMED', start: { lt: end }, end: { gt: start }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    }),
};
