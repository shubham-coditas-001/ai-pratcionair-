import { z } from 'zod';
import { idParam, isoDate, uuid, ymd } from './common';

const amenity = z.string().trim().min(1).max(40);

export const createRoomSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1).max(60),
      floor: z.string().trim().min(1).max(20),
      capacity: z.number().int().positive().max(500),
      amenities: z.array(amenity).max(20).default([]),
    })
    .strict(),
});

export const updateRoomSchema = z.object({
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      floor: z.string().trim().min(1).max(20).optional(),
      capacity: z.number().int().positive().max(500).optional(),
      amenities: z.array(amenity).max(20).optional(),
      isActive: z.boolean().optional(),
    })
    .strict(),
});

const attendees = z.array(z.string().email().toLowerCase()).max(50);

export const createBookingSchema = z.object({
  body: z
    .object({ roomId: uuid, title: z.string().trim().min(1).max(120), start: isoDate, end: isoDate, attendees: attendees.default([]), visitId: uuid.optional() })
    .strict(),
});

export const updateBookingSchema = z.object({
  params: idParam,
  body: z
    .object({ roomId: uuid.optional(), title: z.string().trim().min(1).max(120).optional(), start: isoDate.optional(), end: isoDate.optional(), attendees: attendees.optional() })
    .strict(),
});

export const extendSchema = z.object({
  params: idParam,
  body: z.object({ minutes: z.union([z.literal(15), z.literal(30), z.literal(60)]) }).strict(),
});

export const listBookingsSchema = z.object({
  query: z.object({ date: ymd.optional(), roomId: uuid.optional(), mine: z.enum(['true', 'false']).optional() }),
});

export const availabilitySchema = z.object({
  query: z.object({ start: isoDate, end: isoDate, capacity: z.coerce.number().int().positive().optional() }),
});
