import { Prisma, VisitStatus } from '@prisma/client';
import { parse as parseCsv } from 'csv-parse/sync';
import { fromZonedTime } from 'date-fns-tz';
import { prisma } from '../config/db';
import { env } from '../config/env';
import { VisitModel, VisitorModel } from '../models/visit.model';
import { ApiError } from '../utils/ApiError';
import { generateQrToken, generateVisitCode } from '../utils/codes';
import { officeDayRange } from '../utils/time';
import { audit, AuditCtx } from './audit.service';
import { assertTransition } from './visitStatus';
import { eventBus } from '../events/eventBus';
import { visitView } from '../views/serializers/visit.view';
import { csvRowSchema } from '../validators/visit.validator';
import * as bookingService from './booking.service';

type Ctx = AuditCtx & { actorId: string; role: 'ADMIN' | 'HOST' | 'GUARD' };

export interface CreateVisitInput {
  visitor: { name: string; phone: string; email?: string | null };
  purpose: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  hostId?: string;
  roomId?: string;
}

async function uniqueCode() {
  for (let i = 0; i < 5; i++) {
    const c = generateVisitCode();
    if (!(await VisitModel.codeExists(c))) return c;
  }
  throw new Error('Could not generate unique visit code');
}

function assertCanManage(ctx: Ctx, hostId: string) {
  if (ctx.role !== 'ADMIN' && ctx.actorId !== hostId) throw ApiError.forbidden('Only the host or an admin can change this visit');
}

export async function createVisit(ctx: Ctx, input: CreateVisitInput, opts: { notify?: boolean; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  if (input.scheduledEnd <= input.scheduledStart) throw ApiError.badRequest('scheduledEnd must be after scheduledStart');
  if (input.scheduledEnd < now) throw ApiError.badRequest('Visit cannot be in the past');
  const hostId = ctx.role === 'ADMIN' && input.hostId ? input.hostId : ctx.actorId;
  const code = await uniqueCode();

  const visit = await prisma.$transaction(async (tx) => {
    let visitor = await VisitorModel.findByPhoneOrEmail(input.visitor.phone, input.visitor.email, tx);
    if (visitor) {
      visitor = await VisitorModel.update(visitor.id, { name: input.visitor.name, email: input.visitor.email ?? visitor.email }, tx);
    } else {
      visitor = await VisitorModel.create({ name: input.visitor.name, phone: input.visitor.phone, email: input.visitor.email ?? null }, tx);
    }
    const v = await VisitModel.create(
      { code, visitorId: visitor.id, hostId, purpose: input.purpose, scheduledStart: input.scheduledStart, scheduledEnd: input.scheduledEnd, qrToken: generateQrToken() },
      tx,
    );
    if (input.roomId) {
      await bookingService.createBookingTx(tx, ctx, {
        roomId: input.roomId,
        title: `Interview: ${input.visitor.name}`,
        start: input.scheduledStart,
        end: input.scheduledEnd,
        attendees: [],
        visitId: v.id,
        organizerId: hostId,
      }, now);
    }
    await audit(tx, ctx, 'visit.create', 'Visit', v.id, null, { ...v, visitor: undefined, host: undefined });
    return VisitModel.findById(v.id, tx);
  });

  if (opts.notify !== false) eventBus.emitEvent('visit.created', { visitId: visit!.id });
  return visitView(visit!);
}

export async function listVisits(ctx: Ctx, q: { date?: string; status?: VisitStatus; mine?: string; q?: string }) {
  const where: Prisma.VisitWhereInput = {};
  if (ctx.role === 'HOST' || q.mine === 'true') where.hostId = ctx.actorId;
  if (q.date) {
    const r = officeDayRange(q.date);
    where.scheduledStart = { gte: r.start, lt: r.end };
  }
  if (q.status) where.status = q.status;
  if (q.q) where.OR = [{ code: { contains: q.q, mode: 'insensitive' } }, { visitor: { name: { contains: q.q, mode: 'insensitive' } } }, { visitor: { phone: { contains: q.q } } }];
  return (await VisitModel.findMany(where, { scheduledStart: q.date ? 'asc' : 'desc' })).map(visitView);
}

export async function getVisit(ctx: Ctx, id: string) {
  const v = await VisitModel.findById(id);
  if (!v) throw ApiError.notFound('Visit not found');
  if (ctx.role === 'HOST' && v.hostId !== ctx.actorId) throw ApiError.forbidden();
  return visitView(v);
}

export async function rescheduleVisit(ctx: Ctx, id: string, input: { purpose?: string; scheduledStart?: Date; scheduledEnd?: Date }, now = new Date()) {
  const before = await VisitModel.findById(id);
  if (!before) throw ApiError.notFound('Visit not found');
  assertCanManage(ctx, before.hostId);
  if (before.status !== 'EXPECTED' && before.status !== 'WALK_IN_PENDING')
    throw ApiError.conflict('INVALID_STATUS', 'Only expected visits can be changed');
  const start = input.scheduledStart ?? before.scheduledStart;
  const end = input.scheduledEnd ?? before.scheduledEnd;
  if (end <= start) throw ApiError.badRequest('scheduledEnd must be after scheduledStart');
  const timeChanged = start.getTime() !== before.scheduledStart.getTime() || end.getTime() !== before.scheduledEnd.getTime();
  if (timeChanged && end < now) throw ApiError.badRequest('Visit cannot be in the past');

  const after = await prisma.$transaction(async (tx) => {
    const v = await VisitModel.update(id, { purpose: input.purpose, scheduledStart: start, scheduledEnd: end }, tx);
    // keep linked room booking in sync
    if (timeChanged && before.bookings[0]) {
      await bookingService.updateBookingTx(tx, ctx, before.bookings[0].id, { start, end }, now, { skipOwnerCheck: true });
    }
    await audit(tx, ctx, 'visit.update', 'Visit', id, strip(before), strip(v));
    return VisitModel.findById(id, tx);
  });
  if (timeChanged) eventBus.emitEvent('visit.rescheduled', { visitId: id });
  return visitView(after!);
}

export async function cancelVisit(ctx: Ctx, id: string) {
  const before = await VisitModel.findById(id);
  if (!before) throw ApiError.notFound('Visit not found');
  assertCanManage(ctx, before.hostId);
  assertTransition(before.status, 'CANCELLED');
  const after = await prisma.$transaction(async (tx) => {
    const v = await VisitModel.update(id, { status: 'CANCELLED' }, tx);
    await tx.booking.updateMany({ where: { visitId: id, status: 'CONFIRMED' }, data: { status: 'CANCELLED' } });
    await audit(tx, ctx, 'visit.cancel', 'Visit', id, { status: before.status }, { status: 'CANCELLED' });
    return v;
  });
  if (!before.isWalkIn) eventBus.emitEvent('visit.cancelled', { visitId: id });
  return visitView(after);
}

/** FR-12 */
export async function markInterviewCompleted(ctx: Ctx, id: string) {
  const before = await VisitModel.findById(id);
  if (!before) throw ApiError.notFound('Visit not found');
  assertCanManage(ctx, before.hostId);
  if (before.status !== 'CHECKED_IN') throw ApiError.conflict('INVALID_STATUS', 'Visitor is not checked in');
  return prisma.$transaction(async (tx) => {
    const v = await VisitModel.update(id, { interviewCompletedAt: new Date() }, tx);
    await audit(tx, ctx, 'visit.complete', 'Visit', id, null, { interviewCompletedAt: v.interviewCompletedAt });
    return visitView(v);
  });
}

/** FR-9: host approves / rejects walk-in */
export async function decideWalkIn(ctx: Ctx, id: string, approve: boolean) {
  const before = await VisitModel.findById(id);
  if (!before) throw ApiError.notFound('Visit not found');
  assertCanManage(ctx, before.hostId);
  if (before.status !== 'WALK_IN_PENDING') throw ApiError.conflict('INVALID_STATUS', 'Visit is not awaiting approval');
  const to: VisitStatus = approve ? 'EXPECTED' : 'CANCELLED';
  const v = await prisma.$transaction(async (tx) => {
    const v = await VisitModel.update(id, { status: to, approvedById: approve ? ctx.actorId : null }, tx);
    await audit(tx, ctx, approve ? 'walkin.approve' : 'walkin.reject', 'Visit', id, { status: before.status }, { status: to });
    return v;
  });
  eventBus.emitEvent('walkin.decided', { visitId: id, approved: approve });
  return visitView(v);
}

/** FR-4: bulk CSV. Columns: name,phone,email,purpose,date(YYYY-MM-DD),start(HH:mm),end(HH:mm) */
export async function bulkCreate(ctx: Ctx, csv: string, now = new Date()) {
  let rows: Record<string, string>[];
  try {
    rows = parseCsv(csv, { columns: (h: string[]) => h.map((x) => x.trim().toLowerCase()), skip_empty_lines: true, trim: true, bom: true });
  } catch (e) {
    throw ApiError.badRequest(`Invalid CSV: ${(e as Error).message}`);
  }
  if (rows.length === 0) throw ApiError.badRequest('CSV has no rows');
  if (rows.length > 1000) throw new ApiError(413, 'TOO_LARGE', 'Maximum 1000 rows per upload');
  const required = ['name', 'phone', 'purpose', 'date', 'start', 'end'];
  const missing = required.filter((c) => !(c in rows[0]));
  if (missing.length) throw ApiError.badRequest(`Missing columns: ${missing.join(', ')}`);

  const errors: { row: number; message: string }[] = [];
  let created = 0;
  for (const [i, raw] of rows.entries()) {
    const rowNo = i + 2; // header is row 1
    const parsed = csvRowSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({ row: rowNo, message: parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') });
      continue;
    }
    const r = parsed.data;
    try {
      await createVisit(
        ctx,
        {
          visitor: { name: r.name, phone: r.phone, email: r.email ?? null },
          purpose: r.purpose,
          scheduledStart: fromZonedTime(`${r.date}T${r.start}:00`, env.officeTz),
          scheduledEnd: fromZonedTime(`${r.date}T${r.end}:00`, env.officeTz),
        },
        { now },
      );
      created++;
    } catch (e) {
      errors.push({ row: rowNo, message: (e as Error).message });
    }
  }
  return { created, failed: errors.length, errors };
}

function strip(v: object) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { visitor, host, badge, bookings, ...rest } = v as Record<string, unknown>;
  return rest;
}
