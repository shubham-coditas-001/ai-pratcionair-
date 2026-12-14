import { env } from '../../config/env';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const layout = (title: string, body: string) => `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#111">
<h2 style="margin:0 0 12px">${esc(title)}</h2>${body}
<p style="color:#666;font-size:12px;margin-top:24px">GateKeeper · ${esc(env.officeAddress)}<br/>
Your details are used only to manage your visit and are deleted after ${env.retentionDays} days.</p></body></html>`;

export const templates = {
  invite: (d: { name: string; code: string; when: string; purpose: string; host: string; qrUrl: string }) => ({
    subject: `Your visit to ${env.officeAddress} — ${d.when}`,
    html: layout(
      `Hi ${d.name}, you're expected!`,
      `<p><b>Purpose:</b> ${esc(d.purpose)}<br/><b>Reporting time:</b> ${esc(d.when)}<br/><b>Host:</b> ${esc(d.host)}<br/>
<b>Address:</b> ${esc(env.officeAddress)}</p>
<p>Show this Visit ID at the gate: <b style="font-size:20px">${esc(d.code)}</b></p>
<p><img alt="QR code" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(d.qrUrl)}"/></p>
<p>Please carry a government-issued photo ID.</p>`,
    ),
  }),
  rescheduled: (d: { name: string; code: string; when: string }) => ({
    subject: `Your visit has been rescheduled — ${d.when}`,
    html: layout(`Hi ${d.name}, your visit was rescheduled`, `<p>New reporting time: <b>${esc(d.when)}</b><br/>Visit ID: <b>${esc(d.code)}</b></p>`),
  }),
  cancelled: (d: { name: string; code: string }) => ({
    subject: `Your visit has been cancelled`,
    html: layout(`Hi ${d.name}, your visit was cancelled`, `<p>Visit ID <b>${esc(d.code)}</b> is no longer valid.</p>`),
  }),
  arrived: (d: { host: string; visitor: string; when: string }) => ({
    subject: `Your visitor ${d.visitor} has arrived`,
    html: layout(`Hi ${d.host}`, `<p>Your visitor <b>${esc(d.visitor)}</b> checked in at ${esc(d.when)}.</p>`),
  }),
  bookingChanged: (d: { title: string; room: string; when: string; change: string }) => ({
    subject: `Meeting ${d.change}: ${d.title}`,
    html: layout(`Meeting ${d.change}`, `<p><b>${esc(d.title)}</b><br/>Room: ${esc(d.room)}<br/>When: ${esc(d.when)}</p>`),
  }),
};
