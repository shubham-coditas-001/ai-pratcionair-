import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { officeDayRange, formatLocal, officeOpenAt, officeCloseAt } from '../utils/time';
import { overstayList } from './guard.service';

type Ctx = { actorId: string; role: 'ADMIN' | 'HOST' | 'GUARD' };

export interface LogRow {
  code: string; visitor: string; phone: string; host: string; purpose: string; status: string;
  scheduled: string; checkIn: string; checkOut: string; badge: string; idType: string; idNumber: string;
}

/** FR-26 */
export async function visitorLog(ctx: Ctx, from: string, to: string, hostId?: string): Promise<LogRow[]> {
  const where: Prisma.VisitWhereInput = { scheduledStart: { gte: officeDayRange(from).start, lt: officeDayRange(to).end } };
  if (ctx.role === 'HOST') where.hostId = ctx.actorId;
  else if (hostId) where.hostId = hostId;
  const visits = await prisma.visit.findMany({ where, include: { visitor: true, host: true, badge: true }, orderBy: { scheduledStart: 'asc' } });
  return visits.map((v) => ({
    code: v.code,
    visitor: v.visitor.name,
    phone: v.visitor.phone,
    host: v.host.name,
    purpose: v.purpose,
    status: v.status,
    scheduled: formatLocal(v.scheduledStart),
    checkIn: v.checkInAt ? formatLocal(v.checkInAt, 'hh:mm a') : '',
    checkOut: v.checkOutAt ? formatLocal(v.checkOutAt, 'hh:mm a') : '',
    badge: v.badge?.number ?? '',
    idType: v.visitor.idType ?? '',
    idNumber: v.visitor.idLast4 ? `XXXX${v.visitor.idLast4}` : '',
  }));
}

const COLS: [keyof LogRow, string, number][] = [
  ['code', 'Visit ID', 12], ['visitor', 'Visitor', 22], ['phone', 'Phone', 15], ['host', 'Host', 18], ['purpose', 'Purpose', 24],
  ['status', 'Status', 13], ['scheduled', 'Scheduled', 22], ['checkIn', 'In', 10], ['checkOut', 'Out', 10], ['badge', 'Badge', 8],
  ['idType', 'ID type', 14], ['idNumber', 'ID no.', 12],
];

export async function toXlsx(rows: LogRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Visitor log');
  ws.columns = COLS.map(([key, header, width]) => ({ key, header, width }));
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function toPdf(rows: LogRow[], title: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 30 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(14).text(title).moveDown(0.5);
    const cols = COLS.filter(([k]) => !['phone', 'idType', 'purpose'].includes(k));
    const widths = cols.map(([, , w]) => w * 4.4);
    const line = (vals: string[], bold = false) => {
      const y = doc.y;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      let x = doc.page.margins.left;
      vals.forEach((v, i) => { doc.text(v, x, y, { width: widths[i] - 4, ellipsis: true, lineBreak: false }); x += widths[i]; });
      doc.moveDown(0.8);
      if (doc.y > doc.page.height - 40) doc.addPage();
    };
    line(cols.map(([, h]) => h), true);
    rows.forEach((r) => line(cols.map(([k]) => r[k])));
    if (!rows.length) doc.text('No visits in this period.');
    doc.end();
  });
}

/** FR-27: booked minutes / office minutes per room over [from,to] */
export async function roomUtilization(from: string, to: string) {
  const start = officeDayRange(from).start;
  const end = officeDayRange(to).end;
  const days = Math.round((end.getTime() - start.getTime()) / 86400_000);
  const officeMinPerDay = (officeCloseAt(start).getTime() - officeOpenAt(start).getTime()) / 60_000;
  const rooms = await prisma.room.findMany({
    where: { isActive: true },
    include: { bookings: { where: { status: { in: ['CONFIRMED', 'RELEASED'] }, start: { lt: end }, end: { gt: start } } } },
    orderBy: { name: 'asc' },
  });
  return rooms.map((r) => {
    const minutes = r.bookings.reduce((sum, b) => {
      const s = Math.max(b.start.getTime(), start.getTime());
      const e = Math.min(b.end.getTime(), end.getTime());
      return sum + Math.max(0, e - s) / 60_000;
    }, 0);
    const available = officeMinPerDay * days;
    return { roomId: r.id, room: r.name, bookedMinutes: minutes, availableMinutes: available, utilization: available ? Math.round((minutes / available) * 1000) / 10 : 0, bookings: r.bookings.length };
  });
}

export async function noShowStats(from: string, to: string) {
  const start = officeDayRange(from).start;
  const end = officeDayRange(to).end;
  const grouped = await prisma.visit.groupBy({ by: ['status'], where: { scheduledStart: { gte: start, lt: end }, status: { not: 'CANCELLED' } }, _count: true });
  const total = grouped.reduce((s, g) => s + g._count, 0);
  const noShow = grouped.find((g) => g.status === 'NO_SHOW')?._count ?? 0;
  return { total, noShow, rate: total ? Math.round((noShow / total) * 1000) / 10 : 0 };
}

/** RP-4 */
export async function dashboard(ctx: Ctx, now = new Date()) {
  const { start, end } = officeDayRange(now);
  const scope: Prisma.VisitWhereInput = ctx.role === 'HOST' ? { hostId: ctx.actorId } : {};
  const today = { ...scope, scheduledStart: { gte: start, lt: end } };
  const [expected, checkedIn, checkedOut, pendingWalkIns, roomsInUse, overstays, myBookings] = await Promise.all([
    prisma.visit.count({ where: { ...today, status: 'EXPECTED' } }),
    prisma.visit.count({ where: { ...scope, status: 'CHECKED_IN' } }),
    prisma.visit.count({ where: { ...today, status: 'CHECKED_OUT' } }),
    prisma.visit.count({ where: { ...scope, status: 'WALK_IN_PENDING' } }),
    prisma.booking.count({ where: { status: 'CONFIRMED', start: { lte: now }, end: { gt: now } } }),
    overstayList(now).then((l) => (ctx.role === 'HOST' ? l.filter((v) => v.host.id === ctx.actorId) : l).length),
    prisma.booking.count({ where: { organizerId: ctx.actorId, status: 'CONFIRMED', start: { gte: start, lt: end } } }),
  ]);
  return { expected, checkedIn, checkedOut, pendingWalkIns, roomsInUse, overstays, myBookingsToday: myBookings };
}

export async function auditLogs(q: { entity?: string; entityId?: string; actorId?: string; from?: string; to?: string; page?: number }) {
  const where: Prisma.AuditLogWhereInput = {};
  if (q.entity) where.entity = q.entity;
  if (q.entityId) where.entityId = q.entityId;
  if (q.actorId) where.actorId = q.actorId;
  if (q.from || q.to) where.createdAt = { ...(q.from ? { gte: officeDayRange(q.from).start } : {}), ...(q.to ? { lt: officeDayRange(q.to).end } : {}) };
  const page = q.page ?? 1;
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'asc' }, skip: (page - 1) * 50, take: 50 }),
    prisma.auditLog.count({ where }),
  ]);
  const actorIds = [...new Set(items.map((i) => i.actorId).filter(Boolean))] as string[];
  const actors = new Map((await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  return { items: items.map((i) => ({ ...i, actorName: i.actorId ? actors.get(i.actorId) ?? null : 'system' })), total, page, pageSize: 50 };
}
