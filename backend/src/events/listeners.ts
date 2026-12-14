import { prisma } from '../config/db';
import { env } from '../config/env';
import { eventBus } from './eventBus';
import { notify } from '../services/notification.service';
import { sendMail } from '../services/mail.service';
import { templates } from '../views/emails/templates';
import { formatLocal } from '../utils/time';

const loadVisit = (id: string) => prisma.visit.findUnique({ where: { id }, include: { visitor: true, host: true } });

let registered = false;
export function registerListeners() {
  if (registered) return;
  registered = true;

  eventBus.onEvent('visit.created', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (!v?.visitor.email || v.isWalkIn) return;
    await sendMail(
      v.visitor.email,
      templates.invite({ name: v.visitor.name, code: v.code, when: formatLocal(v.scheduledStart), purpose: v.purpose, host: v.host.name, qrUrl: v.qrToken }),
    );
  });

  eventBus.onEvent('visit.rescheduled', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (v?.visitor.email) await sendMail(v.visitor.email, templates.rescheduled({ name: v.visitor.name, code: v.code, when: formatLocal(v.scheduledStart) }));
  });

  eventBus.onEvent('visit.cancelled', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (v?.visitor.email) await sendMail(v.visitor.email, templates.cancelled({ name: v.visitor.name, code: v.code }));
  });

  eventBus.onEvent('visitor.arrived', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (!v) return;
    await notify(v.hostId, { type: 'VISITOR_ARRIVED', title: 'Visitor arrived', body: `Your visitor ${v.visitor.name} has arrived.`, link: `/visits?focus=${v.id}` });
    await sendMail(v.host.email, templates.arrived({ host: v.host.name, visitor: v.visitor.name, when: formatLocal(v.checkInAt ?? new Date(), 'hh:mm a') }));
  });

  eventBus.onEvent('walkin.approval_required', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (!v) return;
    await notify(v.hostId, { type: 'WALKIN_APPROVAL', title: 'Walk-in approval needed', body: `${v.visitor.name} is at the gate (${v.purpose}). Approve entry?`, link: `/visits?focus=${v.id}` });
  });

  eventBus.onEvent('walkin.decided', async ({ visitId, approved }) => {
    const v = await loadVisit(visitId);
    if (!v) return;
    const guards = await prisma.user.findMany({ where: { role: 'GUARD', isActive: true } });
    await Promise.all(
      guards.map((g) => notify(g.id, { type: 'WALKIN_DECIDED', title: approved ? 'Walk-in approved' : 'Walk-in rejected', body: `${v.visitor.name} — ${approved ? 'issue a badge' : 'entry not allowed'}.`, link: '/guard' })),
    );
  });

  eventBus.onEvent('visit.overstay', async ({ visitId }) => {
    const v = await loadVisit(visitId);
    if (!v) return;
    const guards = await prisma.user.findMany({ where: { role: 'GUARD', isActive: true } });
    const msg = { type: 'OVERSTAY', title: 'Visitor overstay', body: `${v.visitor.name} is still inside past the scheduled time.`, link: '/guard' };
    await Promise.all([notify(v.hostId, { ...msg, link: `/visits?focus=${v.id}` }), ...guards.map((g) => notify(g.id, msg))]);
  });

  eventBus.onEvent('booking.updated', async ({ bookingId, change }) => {
    const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: { room: true, organizer: true } });
    if (!b) return;
    const mail = templates.bookingChanged({ title: b.title, room: b.room.name, when: `${formatLocal(b.start)} – ${formatLocal(b.end, 'hh:mm a')}`, change });
    const recipients = b.attendees.filter((a) => a !== b.organizer.email);
    await Promise.all(recipients.map((a) => sendMail(a, mail)));
  });

  eventBus.onEvent('booking.reminder', async ({ bookingId }) => {
    const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: { room: true } });
    if (!b) return;
    await notify(b.organizerId, { type: 'MEETING_ENDING', title: 'Meeting ends in 10 minutes', body: `"${b.title}" in ${b.room.name}. Extend?`, link: `/rooms?booking=${b.id}&extend=1` });
  });

  if (!env.isTest) console.log('[events] listeners registered');
}
