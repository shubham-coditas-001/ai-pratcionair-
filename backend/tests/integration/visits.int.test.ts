import { app, as, clearTokens, flush, prisma, request, resetDb, seed, sentMails, slot, tokenFor } from '../helpers/db';

let s: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  await resetDb();
  clearTokens();
  s = await seed();
});
afterAll(() => prisma.$disconnect());

const visitBody = (offsetMin = 120, extra: object = {}) => {
  const { start, end } = slot(offsetMin);
  return {
    visitor: { name: 'Eve Candidate', phone: '9876543210', email: 'eve@example.com' },
    purpose: 'Round 1 - Backend',
    scheduledStart: start,
    scheduledEnd: end,
    ...extra,
  };
};

describe('M2 Visitor pre-registration — integration', () => {
  it('VIS-I-01 creates visit and sends invite with code', async () => {
    const res = await as('host1@test.local').post('/api/visits', visitBody());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'EXPECTED', host: { id: s.host1.id } });
    expect(res.body.data.code).toMatch(/^GK-/);
    await flush();
    expect(sentMails.find((m) => m.to === 'eve@example.com')?.html).toContain(res.body.data.code);
  });

  it('VIS-I-02 create with room links a booking; busy room rolls back the visit', async () => {
    const body = visitBody(120, { roomId: s.everest.id });
    const res = await as('host1@test.local').post('/api/visits', body);
    expect(res.status).toBe(201);
    expect(res.body.data.booking.roomName).toBe('Everest');
    const clash = await as('host2@test.local').post('/api/visits', { ...body, visitor: { name: 'Bob', phone: '9999999999' } });
    expect(clash.status).toBe(409);
    expect(await prisma.visit.count()).toBe(1);
  });

  it('VIS-I-03 guard cannot create visits', async () => {
    expect((await as('guard@test.local').post('/api/visits', visitBody())).status).toBe(403);
  });

  it('VIS-U-02 reuses existing visitor by phone', async () => {
    await as('host1@test.local').post('/api/visits', visitBody(120));
    await as('host1@test.local').post('/api/visits', visitBody(300));
    expect(await prisma.visitor.count()).toBe(1);
  });

  it('VIS-I-04 host sees only own visits', async () => {
    await as('host1@test.local').post('/api/visits', visitBody());
    await as('host2@test.local').post('/api/visits', { ...visitBody(), visitor: { name: 'Other', phone: '9000000000' } });
    expect((await as('host1@test.local').get('/api/visits')).body.data).toHaveLength(1);
    expect((await as('admin@test.local').get('/api/visits')).body.data).toHaveLength(2);
  });

  it('VIS-I-05 reschedule sends email; other host forbidden', async () => {
    const v = (await as('host1@test.local').post('/api/visits', visitBody())).body.data;
    const { start, end } = slot(24 * 60);
    expect((await as('host2@test.local').patch(`/api/visits/${v.id}`, { scheduledStart: start, scheduledEnd: end })).status).toBe(403);
    const res = await as('host1@test.local').patch(`/api/visits/${v.id}`, { scheduledStart: start, scheduledEnd: end });
    expect(res.status).toBe(200);
    expect(new Date(res.body.data.scheduledStart).getTime()).toBe(start.getTime());
    await flush();
    expect(sentMails.some((m) => /rescheduled/i.test(m.subject))).toBe(true);
  });

  it('VIS-I-06/07 cancel (and linked booking), then cancel again -> 409', async () => {
    const v = (await as('host1@test.local').post('/api/visits', visitBody(120, { roomId: s.k2.id }))).body.data;
    expect((await as('host1@test.local').post(`/api/visits/${v.id}/cancel`)).body.data.status).toBe('CANCELLED');
    expect((await prisma.booking.findFirstOrThrow({ where: { visitId: v.id } })).status).toBe('CANCELLED');
    expect((await as('host1@test.local').post(`/api/visits/${v.id}/cancel`)).status).toBe(409);
    await flush();
    expect(sentMails.some((m) => /cancelled/i.test(m.subject))).toBe(true);
  });

  it('VIS-U-04 rejects visits in the past', async () => {
    const res = await as('host1@test.local').post('/api/visits', {
      ...visitBody(),
      scheduledStart: new Date(Date.now() - 3 * 3600_000),
      scheduledEnd: new Date(Date.now() - 2 * 3600_000),
    });
    expect(res.status).toBe(400);
  });

  it('VIS-I-08 bulk CSV creates valid rows and reports bad ones', async () => {
    const tomorrow = new Date(Date.now() + 86400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const csv = [
      'name,phone,email,purpose,date,start,end',
      `Ann,9000000001,ann@example.com,R1,${tomorrow},10:00,11:00`,
      `Ben,9000000002,,R1,${tomorrow},11:00,12:00`,
      `Bad,12,,R1,${tomorrow},11:00,12:00`,
      `Cat,9000000003,,R1,not-a-date,11:00,12:00`,
    ].join('\n');
    const res = await request(app)
      .post('/api/visits/bulk')
      .set('Authorization', `Bearer ${await tokenFor('host1@test.local')}`)
      .attach('file', Buffer.from(csv), 'drive.csv');
    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(2);
    expect(res.body.data.errors.map((e: { row: number }) => e.row)).toEqual([4, 5]);
  });

  it('VIS-I-09 audit rows for create/update/cancel', async () => {
    const v = (await as('host1@test.local').post('/api/visits', visitBody())).body.data;
    await as('host1@test.local').patch(`/api/visits/${v.id}`, { purpose: 'Round 2' });
    await as('host1@test.local').post(`/api/visits/${v.id}/cancel`);
    const logs = await prisma.auditLog.findMany({ where: { entityId: v.id }, orderBy: { createdAt: 'asc' } });
    expect(logs.map((l) => l.action)).toEqual(['visit.create', 'visit.update', 'visit.cancel']);
    expect(logs.every((l) => l.actorId === s.host1.id)).toBe(true);
  });
});
