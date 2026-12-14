import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { VisitModel, VisitorModel } from '../models/visit.model';
import { BadgeModel } from '../models/badge.model';
import { ApiError } from '../utils/ApiError';
import { encrypt } from '../utils/crypto';
import { generateQrToken, generateVisitCode } from '../utils/codes';
import { isSameOfficeDay, officeCloseAt, officeDayRange } from '../utils/time';
import { audit, AuditCtx } from './audit.service';
import { assertTransition } from './visitStatus';
import { eventBus } from '../events/eventBus';
import { visitView } from '../views/serializers/visit.view';

type Ctx = AuditCtx & { actorId: string };

/** FR-5: today's list (expected, pending walk-ins, inside, done), searchable */
export async function todayVisits(q: string | undefined, now = new Date()) {
  const { start, end } = officeDayRange(now);
  const where: Prisma.VisitWhereInput = {
    OR: [{ scheduledStart: { gte: start, lt: end } }, { status: 'CHECKED_IN' }],
    status: { not: 'CANCELLED' },
  };
  if (q) {
    const term = q.trim();
    where.AND = [
      {
        OR: [
          { code: { contains: term, mode: 'insensitive' } },
          { visitor: { name: { contains: term, mode: 'insensitive' } } },
          { visitor: { phone: { contains: term.replace(/\s/g, '') } } },
        ],
      },
    ];
  }
  const order: Record<string, number> = { WALK_IN_PENDING: 0, EXPECTED: 1, CHECKED_IN: 2, CHECKED_OUT: 3, NO_SHOW: 4 };
  const visits = await VisitModel.findMany(where);
  return visits
    .sort((a, b) => order[a.status] - order[b.status] || a.scheduledStart.getTime() - b.scheduledStart.getTime())
    .map(visitView);
}

export async function byQr(token: string) {
  const v = await VisitModel.findByQr(token);
  if (!v) throw ApiError.notFound('Invalid QR code');
  return visitView(v);
}

export async function suggestBadge() {
  const b = await BadgeModel.firstAvailable();
  return b ? { id: b.id, number: b.number } : null;
}

/** FR-7, FR-8, FR-10 */
export async function checkIn(
  ctx: Ctx,
  id: string,
  input: { idType: string; idNumber: string; badgeNumber?: string; photoUrl?: string },
  now = new Date(),
) {
  const visit = await VisitModel.findById(id);
  if (!visit) throw ApiError.notFound('Visit not found');
  if (visit.status === 'WALK_IN_PENDING') throw ApiError.conflict('NOT_APPROVED', 'Walk-in is waiting for host approval');
  assertTransition(visit.status, 'CHECKED_IN');
  if (!isSameOfficeDay(visit.scheduledStart, now)) throw ApiError.conflict('NOT_SCHEDULED_TODAY', 'This visit is not scheduled for today');

  const after = await prisma.$transaction(async (tx) => {
    const badge = input.badgeNumber ? await BadgeModel.findByNumber(input.badgeNumber, tx) : await BadgeModel.firstAvailable(tx);
    if (!badge) throw input.badgeNumber ? ApiError.notFound('Badge not found') : ApiError.conflict('NO_BADGE_AVAILABLE', 'No badges available');
    if (!(await BadgeModel.claim(badge.id, tx))) throw ApiError.conflict('BADGE_IN_USE', `Badge ${badge.number} is not available`);

    const idNumber = input.idNumber.replace(/\s/g, '');
    await VisitorModel.update(
      visit.visitorId,
      { idType: input.idType, idNumberEnc: encrypt(idNumber), idLast4: idNumber.slice(-4), ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}) },
      tx,
    );
    // conditional update guards against a concurrent double check-in
    const res = await tx.visit.updateMany({ where: { id, status: 'EXPECTED' }, data: { status: 'CHECKED_IN', checkInAt: now, badgeId: badge.id } });
    if (res.count !== 1) throw ApiError.conflict('INVALID_STATUS', 'Visit was already checked in');
    await audit(tx, ctx, 'visit.checkin', 'Visit', id, { status: visit.status }, { status: 'CHECKED_IN', badge: badge.number, checkInAt: now });
    return VisitModel.findById(id, tx);
  });

  eventBus.emitEvent('visitor.arrived', { visitId: id });
  return visitView(after!);
}

/** FR-11, FR-14 */
export async function checkOut(ctx: Ctx, id: string, badgeReturned: boolean, now = new Date()) {
  const visit = await VisitModel.findById(id);
  if (!visit) throw ApiError.notFound('Visit not found');
  assertTransition(visit.status, 'CHECKED_OUT');
  const after = await prisma.$transaction(async (tx) => {
    const res = await tx.visit.updateMany({ where: { id, status: 'CHECKED_IN' }, data: { status: 'CHECKED_OUT', checkOutAt: now, badgeReturned } });
    if (res.count !== 1) throw ApiError.conflict('INVALID_STATUS', 'Visitor already checked out');
    if (visit.badgeId && badgeReturned) await BadgeModel.setStatus(visit.badgeId, 'AVAILABLE', tx);
    await audit(tx, ctx, 'visit.checkout', 'Visit', id, { status: visit.status }, { status: 'CHECKED_OUT', badgeReturned, checkOutAt: now });
    return VisitModel.findById(id, tx);
  });
  return visitView(after!);
}

export async function checkOutByBadge(ctx: Ctx, badgeNumber: string, badgeReturned: boolean, now = new Date()) {
  const badge = await BadgeModel.findByNumber(badgeNumber);
  if (!badge) throw ApiError.notFound(`Badge ${badgeNumber} not found`);
  const visit = await prisma.visit.findFirst({ where: { badgeId: badge.id, status: 'CHECKED_IN' } });
  if (!visit) throw ApiError.notFound(`No visitor is currently holding badge ${badgeNumber}`);
  return checkOut(ctx, visit.id, badgeReturned, now);
}

/** FR-9: guard registers a walk-in -> host must approve */
export async function createWalkIn(
  ctx: Ctx,
  input: { visitor: { name: string; phone: string; email?: string | null }; purpose: string; hostId: string; scheduledEnd?: Date },
  now = new Date(),
) {
  const host = await prisma.user.findUnique({ where: { id: input.hostId } });
  if (!host || !host.isActive || host.role === 'GUARD') throw ApiError.badRequest('Host not found');
  const end = input.scheduledEnd && input.scheduledEnd > now ? input.scheduledEnd : new Date(Math.min(now.getTime() + 2 * 3600_000, Math.max(officeCloseAt(now).getTime(), now.getTime() + 30 * 60_000)));
  const v = await prisma.$transaction(async (tx) => {
    let visitor = await VisitorModel.findByPhoneOrEmail(input.visitor.phone, input.visitor.email, tx);
    if (!visitor) visitor = await VisitorModel.create({ name: input.visitor.name, phone: input.visitor.phone, email: input.visitor.email ?? null }, tx);
    const created = await VisitModel.create(
      {
        code: generateVisitCode(),
        visitorId: visitor.id,
        hostId: host.id,
        purpose: input.purpose,
        scheduledStart: now,
        scheduledEnd: end,
        status: 'WALK_IN_PENDING',
        isWalkIn: true,
        qrToken: generateQrToken(),
      },
      tx,
    );
    await audit(tx, ctx, 'walkin.create', 'Visit', created.id, null, { status: 'WALK_IN_PENDING', hostId: host.id });
    return created;
  });
  eventBus.emitEvent('walkin.approval_required', { visitId: v.id });
  return visitView(v);
}

/** FR-13: CHECKED_IN past slot end (+grace) or past office close; alert once per 30 min */
export async function findOverstays(now = new Date(), graceMin = 15) {
  const inside = await prisma.visit.findMany({ where: { status: 'CHECKED_IN' } });
  return inside.filter((v) => {
    const late = now.getTime() > v.scheduledEnd.getTime() + graceMin * 60_000 || now > officeCloseAt(v.checkInAt ?? v.scheduledStart);
    const recentlyAlerted = v.overstayAlertedAt && now.getTime() - v.overstayAlertedAt.getTime() < 30 * 60_000;
    return late && !recentlyAlerted;
  });
}

export async function overstayList(now = new Date()) {
  const inside = await VisitModel.findMany({ status: 'CHECKED_IN' });
  return inside
    .filter((v) => now.getTime() > v.scheduledEnd.getTime() + 15 * 60_000 || now > officeCloseAt(v.checkInAt ?? v.scheduledStart))
    .map(visitView);
}
