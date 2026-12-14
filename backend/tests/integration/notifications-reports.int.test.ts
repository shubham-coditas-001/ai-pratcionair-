import http from 'http';
import { AddressInfo } from 'net';
import { fromZonedTime } from 'date-fns-tz';
import { app, as, clearTokens, flush, prisma, request, resetDb, seed, tokenFor } from '../helpers/db';
import { runRetention } from '../../src/jobs';

let s: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  await resetDb();
  clearTokens();
  s = await seed();
});
afterAll(() => prisma.$disconnect());

let seq = 0;
async function todayVisit(name = 'Eve', phone = '9876543210') {
  seq++;
  return prisma.visit.create({
    data: {
      code: `GK-N${String(seq).padStart(4, '0')}`,
      qrToken: `qr-n-${seq}-${Date.now()}`,
      purpose: 'Round 1',
      scheduledStart: new Date(),
      scheduledEnd: new Date(Date.now() + 3600_000),
      host: { connect: { id: s.host1.id } },
      visitor: { create: { name, phone } },
    },
  });
}
const checkIn = (id: string) => as('guard@test.local').post(`/api/guard/visits/${id}/check-in`, { idType: 'PAN', idNumber: 'ABCDE1234F' });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

describe('M5 Notifications — integration', () => {
  it('NTF-I-01 SSE stream receives arrival event', async () => {
    const server = http.createServer(app).listen(0);
    const port = (server.address() as AddressInfo).port;
    const token = await tokenFor('host1@test.local');
    let ready!: () => void;
    const isReady = new Promise<void>((r) => (ready = r));
    const received = new Promise<string>((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/api/notifications/stream?access_token=${token}`, (res) => {
        let buf = '';
        res.on('data', (c) => {
          buf += c.toString();
          if (buf.includes('event: ready')) ready();
          if (buf.includes('event: notification')) {
            resolve(buf);
            req.destroy();
          }
        });
      });
      req.on('error', () => undefined);
      setTimeout(() => reject(new Error('timeout waiting for SSE')), 5000);
    });
    await isReady;
    await checkIn((await todayVisit()).id);
    expect(await received).toContain('has arrived');
    server.close();
  });

  it('NTF-I-03/04 list, mark read, ownership', async () => {
    await checkIn((await todayVisit()).id);
    await flush();
    const list = (await as('host1@test.local').get('/api/notifications')).body.data;
    expect(list.unread).toBe(1);
    const id = list.items[0].id;
    expect((await as('host2@test.local').patch(`/api/notifications/${id}/read`)).status).toBe(404);
    expect((await as('host1@test.local').patch(`/api/notifications/${id}/read`)).body.data.readAt).toBeTruthy();
    expect((await as('host1@test.local').get('/api/notifications')).body.data.unread).toBe(0);
  });

  it('NTF-I-05 stream requires auth', async () => {
    expect((await request(app).get('/api/notifications/stream')).status).toBe(401);
  });
});

describe('M6 Reports & audit — integration', () => {
  it('RPT-I-01/04/09 visitor log JSON, host scope, masked IDs', async () => {
    await checkIn((await todayVisit()).id);
    const res = await as('admin@test.local').get(`/api/reports/visitor-log?from=${today()}&to=${today()}`);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ status: 'CHECKED_IN', badge: 'B-001', idNumber: 'XXXX234F' });
    expect((await as('host2@test.local').get(`/api/reports/visitor-log?from=${today()}&to=${today()}`)).body.data).toHaveLength(0);
  });

  it('RPT-I-02/03 xlsx and pdf exports', async () => {
    await todayVisit();
    const x = await as('admin@test.local').get(`/api/reports/visitor-log?from=${today()}&to=${today()}&format=xlsx`);
    expect(x.status).toBe(200);
    expect(x.headers['content-type']).toContain('spreadsheetml');
    const p = await as('admin@test.local').get(`/api/reports/visitor-log?from=${today()}&to=${today()}&format=pdf`);
    expect(p.headers['content-type']).toContain('application/pdf');
  });

  it('RPT-I-05 guard cannot access reports', async () => {
    expect((await as('guard@test.local').get(`/api/reports/visitor-log?from=${today()}&to=${today()}`)).status).toBe(403);
  });

  it('RPT-I-06 utilization: 4h of 10h office day = 40%', async () => {
    const d = today();
    await prisma.booking.create({
      data: { roomId: s.k2.id, organizerId: s.host1.id, title: 'x', start: fromZonedTime(`${d}T10:00:00`, 'Asia/Kolkata'), end: fromZonedTime(`${d}T14:00:00`, 'Asia/Kolkata'), attendees: [] },
    });
    const res = await as('admin@test.local').get(`/api/reports/room-utilization?from=${d}&to=${d}`);
    expect(res.body.data.rooms.find((r: { room: string }) => r.room === 'K2').utilization).toBe(40);
  });

  it('RPT-I-07/08 audit trail readable, not mutable', async () => {
    const v = await todayVisit();
    await checkIn(v.id);
    const res = await as('admin@test.local').get(`/api/reports/audit-logs?entity=Visit&entityId=${v.id}`);
    expect(res.body.data.items[0]).toMatchObject({ action: 'visit.checkin', actorName: 'Guard' });
    expect((await as('admin@test.local').delete(`/api/reports/audit-logs/${res.body.data.items[0].id}`)).status).toBe(404);
  });

  it('RP-4 dashboard counts', async () => {
    const v = await todayVisit();
    await todayVisit('Bob', '9000000002');
    await checkIn(v.id);
    expect((await as('admin@test.local').get('/api/reports/dashboard')).body.data).toMatchObject({ expected: 1, checkedIn: 1 });
  });

  it('NFR-T-07 retention wipes ID data older than window', async () => {
    const at = (days: number) => new Date(Date.now() - days * 86400_000);
    const old = await prisma.visit.create({
      data: { code: 'GK-OLD01', qrToken: 'old-token-1234567', purpose: 'x', scheduledStart: at(91), scheduledEnd: at(91), host: { connect: { id: s.host1.id } }, visitor: { create: { name: 'Old', phone: '9000000077', idNumberEnc: 'enc', idLast4: '1234', idType: 'PAN' } } },
    });
    const recent = await prisma.visit.create({
      data: { code: 'GK-NEW01', qrToken: 'new-token-1234567', purpose: 'x', scheduledStart: at(89), scheduledEnd: at(89), host: { connect: { id: s.host1.id } }, visitor: { create: { name: 'New', phone: '9000000078', idNumberEnc: 'enc', idLast4: '5678', idType: 'PAN' } } },
    });
    expect(await runRetention(new Date(), 90)).toBe(1);
    expect((await prisma.visitor.findUniqueOrThrow({ where: { id: old.visitorId } })).idNumberEnc).toBeNull();
    expect((await prisma.visitor.findUniqueOrThrow({ where: { id: recent.visitorId } })).idNumberEnc).toBe('enc');
  });

  it('NFR-T-09 malformed JSON -> 400 not 500', async () => {
    const res = await request(app)
      .post('/api/visits')
      .set('Authorization', `Bearer ${await tokenFor('host1@test.local')}`)
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
  });
});
