import { formatInTimeZone } from 'date-fns-tz';
import { as, clearTokens, flush, prisma, resetDb, seed, sentMails, slot } from '../helpers/db';

let s: Awaited<ReturnType<typeof seed>>;
beforeEach(async () => {
  await resetDb();
  clearTokens();
  s = await seed();
});
afterAll(() => prisma.$disconnect());

const book = (email: string, roomId: string, start: Date, end: Date, extra: object = {}) =>
  as(email).post('/api/bookings', { roomId, title: 'Sync', start, end, ...extra });
const mins = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);

describe('M4 Rooms & bookings — integration', () => {
  it('BKG-I-01 admin room CRUD; host cannot; duplicate name 409', async () => {
    const r = await as('admin@test.local').post('/api/rooms', { name: 'Nanda', floor: '4', capacity: 6, amenities: ['TV'] });
    expect(r.status).toBe(201);
    expect((await as('admin@test.local').patch(`/api/rooms/${r.body.data.id}`, { capacity: 8 })).body.data.capacity).toBe(8);
    expect((await as('admin@test.local').delete(`/api/rooms/${r.body.data.id}`)).body.data.room.isActive).toBe(false);
    expect((await as('host1@test.local').post('/api/rooms', { name: 'X', floor: '1', capacity: 2 })).status).toBe(403);
    expect((await as('admin@test.local').post('/api/rooms', { name: 'Everest', floor: '1', capacity: 2 })).status).toBe(409);
  });

  it('BKG-I-03/04/06 book, overlap rejected, adjacent allowed', async () => {
    const { start, end } = slot(24 * 60);
    expect((await book('host1@test.local', s.everest.id, start, end)).status).toBe(201);
    const overlap = await book('host2@test.local', s.everest.id, mins(start, 30), mins(end, 30));
    expect(overlap.status).toBe(409);
    expect(overlap.body.error.code).toBe('ROOM_CONFLICT');
    expect((await book('host2@test.local', s.everest.id, end, mins(end, 60))).status).toBe(201);
  });

  it('BKG-I-05 concurrency: 10 parallel requests -> exactly one 201', async () => {
    const { start, end } = slot(2 * 24 * 60);
    const results = await Promise.all(Array.from({ length: 10 }, () => book('host1@test.local', s.k2.id, start, end)));
    const codes = results.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(9);
  });

  it('BKG-U-09 rejects non-15-minute times and past bookings', async () => {
    const { start } = slot(24 * 60);
    expect((await book('host1@test.local', s.k2.id, mins(start, 7), mins(start, 67))).status).toBe(400);
    const past = slot(-24 * 60);
    expect((await book('host1@test.local', s.k2.id, past.start, past.end)).status).toBe(400);
  });

  it('BKG-I-02 timeline for a day', async () => {
    const { start, end } = slot(24 * 60);
    await book('host1@test.local', s.everest.id, start, end);
    const day = formatInTimeZone(start, 'Asia/Kolkata', 'yyyy-MM-dd');
    const res = await as('host2@test.local').get(`/api/bookings?date=${day}`);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].room.name).toBe('Everest');
  });

  it('BKG-I-07/08 extend ok, then blocked with alternatives; invalid minutes 400', async () => {
    const { start, end } = slot(24 * 60);
    const b = (await book('host1@test.local', s.k2.id, start, end)).body.data;
    const ok = await as('host1@test.local').post(`/api/bookings/${b.id}/extend`, { minutes: 30 });
    expect(new Date(ok.body.data.end).getTime()).toBe(mins(end, 30).getTime());
    await book('host2@test.local', s.k2.id, mins(end, 30), mins(end, 90));
    const blocked = await as('host1@test.local').post(`/api/bookings/${b.id}/extend`, { minutes: 15 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details.alternatives.map((r: { name: string }) => r.name)).toContain('Everest');
    expect((await as('host1@test.local').post(`/api/bookings/${b.id}/extend`, { minutes: 20 })).status).toBe(400);
  });

  it('BKG-I-09 update attendees emails them', async () => {
    const { start, end } = slot(24 * 60);
    const b = (await book('host1@test.local', s.everest.id, start, end)).body.data;
    const res = await as('host1@test.local').patch(`/api/bookings/${b.id}`, { attendees: ['a@example.com', 'b@example.com'], title: 'Panel' });
    expect(res.body.data.title).toBe('Panel');
    await flush();
    expect(sentMails.filter((m) => /Meeting updated/.test(m.subject)).map((m) => m.to).sort()).toEqual(['a@example.com', 'b@example.com']);
  });

  it('BKG-I-10 cancel frees the room', async () => {
    const { start, end } = slot(24 * 60);
    const b = (await book('host1@test.local', s.everest.id, start, end)).body.data;
    expect((await as('host1@test.local').post(`/api/bookings/${b.id}/cancel`)).body.data.status).toBe('CANCELLED');
    expect((await book('host2@test.local', s.everest.id, start, end)).status).toBe(201);
  });

  it('BKG-I-11 release early frees remaining time; future booking -> NOT_STARTED', async () => {
    const q = 15 * 60_000;
    const st = new Date(Math.floor(Date.now() / q) * q - q);
    const en = mins(st, 180);
    const b = await prisma.booking.create({ data: { roomId: s.k2.id, organizerId: s.host1.id, title: 'Live', start: st, end: en, attendees: [] } });
    const res = await as('host1@test.local').post(`/api/bookings/${b.id}/release`);
    expect(res.body.data.status).toBe('RELEASED');
    expect((await book('host2@test.local', s.k2.id, new Date(res.body.data.end), en)).status).toBe(201);
    const f = slot(24 * 60);
    const future = (await book('host1@test.local', s.everest.id, f.start, f.end)).body.data;
    expect((await as('host1@test.local').post(`/api/bookings/${future.id}/release`)).body.error.code).toBe('NOT_STARTED');
  });

  it('BKG-I-13 another host cannot modify; admin can', async () => {
    const { start, end } = slot(24 * 60);
    const b = (await book('host1@test.local', s.everest.id, start, end)).body.data;
    expect((await as('host2@test.local').patch(`/api/bookings/${b.id}`, { title: 'Mine' })).status).toBe(403);
    expect((await as('admin@test.local').patch(`/api/bookings/${b.id}`, { title: 'Admin edit' })).status).toBe(200);
  });

  it('BKG-U-20 availability filters by capacity and conflicts', async () => {
    const { start, end } = slot(24 * 60);
    await book('host1@test.local', s.everest.id, start, end);
    const res = await as('host1@test.local').get(`/api/rooms/availability?start=${start.toISOString()}&end=${end.toISOString()}&capacity=2`);
    expect(res.body.data.map((r: { name: string }) => r.name)).toEqual(['K2']);
  });

  it('BKG-I-14 timestamps are ISO UTC', async () => {
    const { start, end } = slot(24 * 60);
    expect((await book('host1@test.local', s.everest.id, start, end)).body.data.start).toMatch(/Z$/);
  });
});
