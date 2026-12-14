import { z } from 'zod';

export const uuid = z.string().uuid();
export const idParam = z.object({ id: uuid });
export const phone = z.string().trim().regex(/^\+?[0-9 -]{8,15}$/, 'Invalid phone number');
export const isoDate = z.coerce.date();
export const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const roleEnum = z.enum(['ADMIN', 'HOST', 'GUARD']);
