import { z } from 'zod';
import { idParam, isoDate, phone, uuid } from './common';

export const ID_TYPES = ['AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID', 'OTHER'] as const;

export const todaySchema = z.object({ query: z.object({ q: z.string().trim().max(100).optional() }) });

export const checkInSchema = z.object({
  params: idParam,
  body: z
    .object({
      idType: z.enum(ID_TYPES),
      idNumber: z.string().trim().min(4).max(30),
      badgeNumber: z.string().trim().min(1).max(20).optional(),
      photoUrl: z.string().url().optional(),
    })
    .strict(),
});

export const checkOutSchema = z.object({
  params: idParam,
  body: z.object({ badgeReturned: z.boolean().default(true) }).strict(),
});

export const checkOutByBadgeSchema = z.object({
  body: z.object({ badgeNumber: z.string().trim().min(1), badgeReturned: z.boolean().default(true) }).strict(),
});

export const walkInSchema = z.object({
  body: z
    .object({
      visitor: z.object({ name: z.string().trim().min(2).max(100), phone, email: z.string().email().optional().nullable() }),
      purpose: z.string().trim().min(2).max(200),
      hostId: uuid,
      scheduledEnd: isoDate.optional(),
    })
    .strict(),
});

export const qrSchema = z.object({ params: z.object({ token: z.string().min(10).max(100) }) });

export const createBadgesSchema = z.object({
  body: z
    .object({ prefix: z.string().trim().max(5).default('B-'), from: z.number().int().min(1), to: z.number().int().min(1), pad: z.number().int().min(1).max(6).default(3) })
    .strict()
    .refine((v) => v.to >= v.from && v.to - v.from < 500, { message: 'Range must be 1–500 badges' }),
});

export const updateBadgeSchema = z.object({
  params: idParam,
  body: z.object({ status: z.enum(['AVAILABLE', 'LOST']) }).strict(),
});

export const listBadgesSchema = z.object({ query: z.object({ status: z.enum(['AVAILABLE', 'ISSUED', 'LOST']).optional() }) });
