import { z } from 'zod';
import { uuid, ymd } from './common';

export const visitorLogSchema = z.object({
  query: z.object({ from: ymd, to: ymd, hostId: uuid.optional(), format: z.enum(['json', 'xlsx', 'pdf']).default('json') }),
});
export const rangeSchema = z.object({ query: z.object({ from: ymd, to: ymd }) });
export const auditSchema = z.object({
  query: z.object({ entity: z.string().optional(), entityId: z.string().optional(), actorId: uuid.optional(), from: ymd.optional(), to: ymd.optional(), page: z.coerce.number().int().min(1).optional() }),
});
