import { z } from 'zod';
import { idParam, isoDate, phone, uuid, ymd } from './common';

const visitorInput = z.object({
  name: z.string().trim().min(2).max(100),
  phone,
  email: z.string().email().toLowerCase().optional().nullable(),
});

const slot = z.object({ scheduledStart: isoDate, scheduledEnd: isoDate });
const endAfterStart = (v: { scheduledStart?: Date; scheduledEnd?: Date }) =>
  !v.scheduledStart || !v.scheduledEnd || v.scheduledEnd > v.scheduledStart;

export const createVisitSchema = z.object({
  body: z
    .object({
      visitor: visitorInput,
      purpose: z.string().trim().min(2).max(200),
      hostId: uuid.optional(),
      roomId: uuid.optional(),
    })
    .merge(slot)
    .strict()
    .refine(endAfterStart, { message: 'scheduledEnd must be after scheduledStart', path: ['scheduledEnd'] }),
});

export const updateVisitSchema = z.object({
  params: idParam,
  body: z
    .object({ purpose: z.string().trim().min(2).max(200).optional() })
    .merge(slot.partial())
    .strict()
    .refine(endAfterStart, { message: 'scheduledEnd must be after scheduledStart', path: ['scheduledEnd'] }),
});

export const listVisitsSchema = z.object({
  query: z.object({
    date: ymd.optional(),
    status: z.enum(['WALK_IN_PENDING', 'EXPECTED', 'CHECKED_IN', 'CHECKED_OUT', 'NO_SHOW', 'CANCELLED']).optional(),
    mine: z.enum(['true', 'false']).optional(),
    q: z.string().optional(),
  }),
});

export const csvRowSchema = z.object({
  name: z.string().trim().min(2),
  phone,
  email: z.string().email().toLowerCase().optional().or(z.literal('').transform(() => undefined)),
  purpose: z.string().trim().min(2),
  date: ymd,
  start: z.string().regex(/^\d{2}:\d{2}$/, 'HH:mm'),
  end: z.string().regex(/^\d{2}:\d{2}$/, 'HH:mm'),
});

export { idParam };
