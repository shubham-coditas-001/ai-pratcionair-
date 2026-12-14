import { Room } from '@prisma/client';
import { BookingFull } from '../../models/room.model';

export const roomView = (r: Room) => ({ id: r.id, name: r.name, floor: r.floor, capacity: r.capacity, amenities: r.amenities, isActive: r.isActive });

export const bookingView = (b: BookingFull) => ({
  id: b.id,
  title: b.title,
  start: b.start,
  end: b.end,
  status: b.status,
  attendees: b.attendees,
  room: { id: b.room.id, name: b.room.name, floor: b.room.floor, capacity: b.room.capacity },
  organizer: b.organizer,
  visit: b.visit ? { id: b.visit.id, code: b.visit.code, visitorName: b.visit.visitor.name } : null,
});
