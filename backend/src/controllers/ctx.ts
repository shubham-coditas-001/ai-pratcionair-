import { Request } from 'express';
import { AuditCtx } from '../services/audit.service';

export const ctxOf = (req: Request): AuditCtx & { role: 'ADMIN' | 'HOST' | 'GUARD'; actorId: string } => ({
  actorId: req.user!.id,
  role: req.user!.role,
  ip: req.ip ?? null,
});
