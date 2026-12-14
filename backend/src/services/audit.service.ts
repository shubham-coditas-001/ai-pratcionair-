import { Tx } from '../config/db';

const REDACT = new Set(['passwordHash', 'idNumber', 'idNumberEnc', 'qrToken', 'tokenHash']);

/** Shallow diff of changed fields, sensitive values redacted */
export function buildDiff(before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const diff: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of keys) {
    if (k === 'updatedAt' || k === 'createdAt') continue;
    const a = before?.[k];
    const b = after?.[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    diff[k] = REDACT.has(k) ? { from: a ? '[REDACTED]' : a, to: b ? '[REDACTED]' : b } : { from: a ?? null, to: b ?? null };
  }
  return diff;
}

export interface AuditCtx { actorId?: string | null; ip?: string | null }

export async function audit(
  tx: Tx,
  ctx: AuditCtx,
  action: string,
  entity: string,
  entityId: string,
  before: object | null,
  after: object | null,
) {
  await tx.auditLog.create({
    data: {
      actorId: ctx.actorId ?? null,
      ip: ctx.ip ?? null,
      action,
      entity,
      entityId,
      diff: buildDiff(before as Record<string, unknown> | null, after as Record<string, unknown> | null) as object,
    },
  });
}
