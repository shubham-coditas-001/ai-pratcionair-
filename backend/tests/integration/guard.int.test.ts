import { as, clearTokens, flush, prisma, resetDb, seed, sentMails, slot } from '../helpers/db';
import { runNoShow, runOverstay } from '../../src/jobs';

let s: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  await resetDb();
  clearTokens();
  s = await seed();
});
afterAll(() => prisma.$disconnect());

let seq = 0;
/** A visit scheduled for "now", so it is always on today's office date */
async function makeVisit(name = 'Eve Candidate', phone = '9876543210') {
  seq++;
  const start = new Date();
  return prisma.visit.create({
    data: {
      code: `GK-T${String(seq).padStart(4, '0')}`,
      qrToken: `qr-token-${seq}-${Date.now()}`,
      purpose: 'Round 1',
      scheduledStart: start,
      scheduledEnd: new Date(start.getTime() + 3600_000),
      host: { connect: { id: s.host1.id } },
      visitor: { create: { name, phone, email: 'eve@example.com' } },
    },
  });
}
const checkIn = (id: string, body: object = { idType: 'PAN', idNumber: 'ABCDE1234F' }) =>
  as('guard@test.local').post(`/api/guard/visits/${id}/check-in`, body);

describe('M3 Guard desk — integration', () => {
  it('GRD-I-01/02 today list and search', async () => {
    await makeVisit('Alice', '9000000001');
    await makeVisit('Bob', '9000000002');
    const later = slot(3 * 24 * 60);
    await prisma.visit.create({
      data: { code: 'GK-TMRW1', qrToken: 'tomorrow-token-xyz', purpose: 'x', scheduledStart: later.start, scheduledEnd: later.end, host: { connect: { id: s.host1.id } }, visitor: { create: { name: 'Later', phone: '9000000003' } } },
    });
    const all = (await as('guard@test.local').get('/api/guard/visits/today')).body.data;
    expect(all.map((v: { visitor: { name: string } }) => v.visitor.name).sort()).toEqual(['Alice', 'Bob']);
    expect((await as('guard@test.local').get('/api/guard/visits/today?q=ali')).body.data).toHaveLength(1);
    expect((await as('guard@test.local').get('/api/guard/visits/today?q=9000000002')).body.data[0].visitor.name).toBe('Bob');
  });

  it('GRD-I-03 QR lookup', async () => {
    const v = await makeVisit();
    expect((await as('guard@test.local').get(`/api/guard/visits/by-qr/${v.qrToken}`)).body.data.id).toBe(v.id);
    expect((await as('guard@test.local').get('/api/guard/visits/by-qr/not-a-real-token')).status).toBe(404);
  });

  it('GRD-I-04/14 check-in issues badge, masks + encrypts ID, notifies host, audits', async () => {
    const v = await makeVisit();
    const res = await checkIn(v.id);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CHECKED_IN', badge: { number: 'B-001', status: 'ISSUED' } });
    expect(res.body.data.visitor.idNumberMasked).toBe('XXXX234F');
    expect(JSON.stringify(res.body)).not.toContain('ABCDE1234F');
    const visitor = await prisma.visitor.findUniqueOrThrow({ where: { id: v.visitorId } });
    expect(visitor.idNumberEnc).toBeTruthy();
    expect(visitor.idNumberEnc).not.toContain('ABCDE1234F');
    await flush();
    expect(await prisma.notification.count({ where: { userId: s.host1.id, type: 'VISITOR_ARRIVED' } })).toBe(1);
    expect(sentMails.some((m) => m.to === 'host1@test.local' && /arrived/.test(m.subject))).toBe(true);
    expect(await prisma.auditLog.count({ where: { entityId: v.id, action: 'visit.checkin' } })).toBe(1);
  });

  it('GRD-I-05 concurrent check-ins asking for the same badge: one wins', async () => {
    const a = await makeVisit('A', '9000000011');
    const b = await makeVisit('B', '9000000012');
    const body = { idType: 'PAN', idNumber: 'AAAAA1111A', badgeNumber: 'B-005' };
    const [r1, r2] = await Promise.all([checkIn(a.id, body), checkIn(b.id, body)]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
  });

  it('GRD-I-06 double check-in -> 409', async () => {
    const v = await makeVisit();
    await checkIn(v.id);
    expect((await checkIn(v.id)).status).toBe(409);
  });

  it('GRD-I-07 visit not scheduled today -> 409', async () => {
    const { start, end } = slot(3 * 24 * 60);
    const v = await prisma.visit.create({
      data: { code: 'GK-FUTR1', qrToken: 'future-token-123456', purpose: 'x', scheduledStart: start, scheduledEnd: end, host: { connect: { id: s.host1.id } }, visitor: { create: { name: 'F', phone: '9000000099' } } },
    });
    const res = await checkIn(v.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_SCHEDULED_TODAY');
  });

  it('GRD-I-08 walk-in needs host approval before badge', async () => {
    const w = await as('guard@test.local').post('/api/guard/walk-ins', { visitor: { name: 'Walker', phone: '9111111111' }, purpose: 'Drop-in interview', hostId: s.host1.id });
    expect(w.status).toBe(201);
    expect(w.body.data.status).toBe('WALK_IN_PENDING');
    expect((await checkIn(w.body.data.id)).body.error.code).toBe('NOT_APPROVED');
    expect((await as('host2@test.local').post(`/api/visits/${w.body.data.id}/approve`)).status).toBe(403);
    expect((await as('host1@test.local').post(`/api/visits/${w.body.data.id}/approve`)).body.data.status).toBe('EXPECTED');
    expect((await checkIn(w.body.data.id)).status).toBe(200);
  });

  it('GRD-I-09/10 check-out by badge; unreturned badge stays ISSUED', async () => {
    const a = await makeVisit('A', '9000000021');
    const b = await makeVisit('B', '9000000022');
    await checkIn(a.id);
    await checkIn(b.id);
    const r1 = await as('guard@test.local').post('/api/guard/check-out', { badgeNumber: 'B-001', badgeReturned: true });
    expect(r1.body.data.status).toBe('CHECKED_OUT');
    expect((await prisma.badge.findUniqueOrThrow({ where: { number: 'B-001' } })).status).toBe('AVAILABLE');
    await as('guard@test.local').post(`/api/guard/visits/${b.id}/check-out`, { badgeReturned: false });
    const badges = (await as('admin@test.local').get('/api/badges?status=ISSUED')).body.data;
    expect(badges).toHaveLength(1);
    expect(badges[0]).toMatchObject({ number: 'B-002', unreturned: true });
  });

  it('GRD-I-11 interview completed flag', async () => {
    const v = await makeVisit();
    await checkIn(v.id);
    expect((await as('host1@test.local').post(`/api/visits/${v.id}/complete`)).status).toBe(200);
    expect((await as('guard@test.local').get('/api/guard/visits/today')).body.data[0].interviewCompletedAt).toBeTruthy();
  });

  it('GRD-I-12 overstay job alerts host and guard once', async () => {
    const v = await makeVisit();
    await checkIn(v.id);
    const later = new Date(v.scheduledEnd.getTime() + 20 * 60_000);
    expect(await runOverstay(later)).toBe(1);
    expect(await runOverstay(new Date(later.getTime() + 60_000))).toBe(0);
    await flush();
    expect(await prisma.notification.count({ where: { type: 'OVERSTAY' } })).toBe(2);
  });

  it('GRD-I-13 host cannot check visitors in', async () => {
    const v = await makeVisit();
    expect((await as('host1@test.local').post(`/api/guard/visits/${v.id}/check-in`, { idType: 'PAN', idNumber: 'ABCDE1234F' })).status).toBe(403);
  });

  it('GRD-U-06 no badges available -> 409, visit unchanged', async () => {
    await prisma.badge.updateMany({ data: { status: 'LOST' } });
    const v = await makeVisit();
    expect((await checkIn(v.id)).body.error.code).toBe('NO_BADGE_AVAILABLE');
    expect((await prisma.visit.findUniqueOrThrow({ where: { id: v.id } })).status).toBe('EXPECTED');
  });

  it('GRD-U-19 no-show job only touches EXPECTED', async () => {
    const a = await makeVisit('A', '9000000031');
    const b = await makeVisit('B', '9000000032');
    await checkIn(b.id);
    await runNoShow(new Date(a.scheduledEnd.getTime() + 60_000));
    expect((await prisma.visit.findUniqueOrThrow({ where: { id: a.id } })).status).toBe('NO_SHOW');
    expect((await prisma.visit.findUniqueOrThrow({ where: { id: b.id } })).status).toBe('CHECKED_IN');
  });
});
