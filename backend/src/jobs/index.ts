import cron from 'node-cron';
import { prisma } from '../config/db';
import { env } from '../config/env';
import { eventBus } from '../events/eventBus';
import { findOverstays } from '../services/guard.service';
import { officeDayRange } from '../utils/time';

/** FR-6: run at 23:59 office time - visits of today (or earlier) still EXPECTED / pending become NO_SHOW */
export async function runNoShow(now = new Date()) {
  const { end } = officeDayRange(now);
  const res = await prisma.visit.updateMany({
    where: { status: { in: ["EXPECTED", "WALK_IN_PENDING"] }, scheduledStart: { lt: end }, scheduledEnd: { lte: now } },
    data: { status: "NO_SHOW" },
  });
  return res.count;
}

/** FR-13 */
export async function runOverstay(now = new Date()) {
  const list = await findOverstays(now);
  for (const v of list) {
    await prisma.visit.update({ where: { id: v.id }, data: { overstayAlertedAt: now } });
    eventBus.emitEvent('visit.overstay', { visitId: v.id });
  }
  return list.length;
}

/** FR-23: remind organizer 10 min before end (once) */
export async function runMeetingReminders(now = new Date()) {
  const soon = new Date(now.getTime() + 10 * 60_000);
  const due = await prisma.booking.findMany({ where: { status: 'CONFIRMED', remindedAt: null, end: { gt: now, lte: soon }, start: { lte: now } } });
  for (const b of due) {
    await prisma.booking.update({ where: { id: b.id }, data: { remindedAt: now } });
    eventBus.emitEvent('booking.reminder', { bookingId: b.id });
  }
  return due.length;
}

/** NFR-4: wipe ID/photo data of visitors with no visit in the retention window */
export async function runRetention(now = new Date(), days = env.retentionDays) {
  const cutoff = new Date(now.getTime() - days * 86400_000);
  const res = await prisma.visitor.updateMany({
    where: { OR: [{ idNumberEnc: { not: null } }, { photoUrl: { not: null } }], visits: { none: { scheduledStart: { gte: cutoff } } } },
    data: { idNumberEnc: null, idLast4: null, idType: null, photoUrl: null },
  });
  return res.count;
}

export function startJobs() {
  const tz = env.officeTz;
  const safe = (name: string, fn: () => Promise<number>) => async () => {
    try {
      const n = await fn();
      if (n) console.log(`[job ${name}] affected ${n}`);
    } catch (e) {
      console.error(`[job ${name}]`, e);
    }
  };
  cron.schedule('59 23 * * *', safe('noShow', () => runNoShow()), { timezone: tz });
  cron.schedule('*/5 * * * *', safe('overstay', () => runOverstay()), { timezone: tz });
  cron.schedule('* * * * *', safe('reminders', () => runMeetingReminders()), { timezone: tz });
  cron.schedule('0 2 * * *', safe('retention', () => runRetention()), { timezone: tz });
  console.log('[jobs] scheduled');
}
