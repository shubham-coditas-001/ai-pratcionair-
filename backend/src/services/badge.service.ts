import { BadgeStatus } from '@prisma/client';
import { prisma } from '../config/db';
import { BadgeModel } from '../models/badge.model';
import { ApiError } from '../utils/ApiError';
import { audit, AuditCtx } from './audit.service';

export async function listBadges(status?: BadgeStatus) {
  const badges = await BadgeModel.list(status);
  return badges.map((b) => {
    const last = b.visits[0];
    return {
      id: b.id,
      number: b.number,
      status: b.status,
      // ISSUED but visitor checked out without returning it (FR-14)
      unreturned: b.status === 'ISSUED' && last?.status === 'CHECKED_OUT',
      holder: b.status === 'ISSUED' && last ? { visitId: last.id, visitorName: last.visitor.name, checkInAt: last.checkInAt, checkOutAt: last.checkOutAt } : null,
    };
  });
}

export async function createRange(ctx: AuditCtx, input: { prefix: string; from: number; to: number; pad: number }) {
  const numbers = Array.from({ length: input.to - input.from + 1 }, (_, i) => `${input.prefix}${String(input.from + i).padStart(input.pad, '0')}`);
  return prisma.$transaction(async (tx) => {
    const res = await tx.badge.createMany({ data: numbers.map((number) => ({ number })), skipDuplicates: true });
    await audit(tx, ctx, 'badge.create', 'Badge', `${numbers[0]}..${numbers.at(-1)}`, null, { created: res.count });
    return { created: res.count, skipped: numbers.length - res.count };
  });
}

/** Mark LOST, or AVAILABLE again (found / returned late) */
export async function setStatus(ctx: AuditCtx, id: string, status: 'AVAILABLE' | 'LOST') {
  const before = await BadgeModel.findById(id);
  if (!before) throw ApiError.notFound('Badge not found');
  if (status === 'AVAILABLE' && before.status === 'ISSUED') {
    const holding = await prisma.visit.count({ where: { badgeId: id, status: 'CHECKED_IN' } });
    if (holding) throw ApiError.conflict('BADGE_IN_USE', 'Visitor is still inside with this badge');
  }
  return prisma.$transaction(async (tx) => {
    const b = await BadgeModel.setStatus(id, status, tx);
    if (status === 'AVAILABLE') await tx.visit.updateMany({ where: { badgeId: id, badgeReturned: false }, data: { badgeReturned: true } });
    await audit(tx, ctx, 'badge.status', 'Badge', id, { status: before.status }, { status });
    return { id: b.id, number: b.number, status: b.status };
  });
}
