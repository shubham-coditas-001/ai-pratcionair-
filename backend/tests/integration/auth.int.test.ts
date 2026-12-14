import { app, as, clearTokens, prisma, request, resetDb, seed, PASSWORD } from '../helpers/db';

beforeEach(async () => {
  await resetDb();
  clearTokens();
  await seed();
});
afterAll(() => prisma.$disconnect());

const login = (email: string, password = PASSWORD) => request(app).post('/api/auth/login').send({ email, password });
const refreshCookie = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('gk_refresh='))!;

describe('M1 Auth & Users — integration', () => {
  it('AUTH-I-01 login sets access token and httpOnly refresh cookie', async () => {
    const res = await login('host1@test.local');
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(refreshCookie(res)).toMatch(/HttpOnly/i);
  });

  it('AUTH-I-02 invalid credentials -> 401 envelope', async () => {
    const res = await login('host1@test.local', 'wrong-pass');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect((await login('nobody@test.local')).status).toBe(401);
  });

  it('AUTH-I-03 /auth/me', async () => {
    const res = await as('guard@test.local').get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'guard@test.local', role: 'GUARD' });
  });

  it('AUTH-I-04 refresh rotates; old cookie reuse rejected', async () => {
    const cookie = refreshCookie(await login('host1@test.local'));
    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(r1.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTruthy();
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('AUTH-I-05 logout revokes refresh token', async () => {
    const cookie = refreshCookie(await login('host1@test.local'));
    expect((await request(app).post('/api/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('AUTH-I-06 admin creates a user who can log in; duplicate -> 409', async () => {
    const body = { name: 'New Host', email: 'new@test.local', role: 'HOST', password: 'Secret@123' };
    expect((await as('admin@test.local').post('/api/users', body)).status).toBe(201);
    expect((await login('new@test.local', 'Secret@123')).status).toBe(200);
    expect((await as('admin@test.local').post('/api/users', body)).status).toBe(409);
  });

  it('AUTH-I-07 non-admins cannot manage users', async () => {
    expect((await as('host1@test.local').get('/api/users')).status).toBe(403);
    expect((await as('guard@test.local').get('/api/users')).status).toBe(403);
    expect((await as('guard@test.local').get('/api/users/hosts')).status).toBe(200);
  });

  it('AUTH-I-08 deactivated user cannot log in or refresh', async () => {
    const cookie = refreshCookie(await login('host2@test.local'));
    const host2 = await prisma.user.findUniqueOrThrow({ where: { email: 'host2@test.local' } });
    expect((await as('admin@test.local').patch(`/api/users/${host2.id}`, { isActive: false })).status).toBe(200);
    const res = await login('host2@test.local');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('USER_INACTIVE');
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('AUTH-I-09 login rate limit after 5 failures', async () => {
    let last = 0;
    for (let i = 0; i < 6; i++)
      last = (await request(app).post('/api/auth/login').set('X-Forwarded-For', '10.9.9.9').send({ email: 'x@test.local', password: 'bad' })).status;
    expect(last).toBe(429);
  });

  it('AUTH-I-10 / NFR-T-04 RBAC matrix and 401 without token', async () => {
    const matrix: [string, string[]][] = [
      ['/api/users', ['ADMIN']],
      ['/api/visits', ['ADMIN', 'HOST']],
      ['/api/guard/visits/today', ['ADMIN', 'GUARD']],
      ['/api/badges', ['ADMIN', 'GUARD']],
      ['/api/bookings', ['ADMIN', 'HOST']],
      ['/api/rooms', ['ADMIN', 'HOST', 'GUARD']],
      ['/api/reports/audit-logs', ['ADMIN']],
      ['/api/notifications', ['ADMIN', 'HOST', 'GUARD']],
    ];
    const users = { ADMIN: 'admin@test.local', HOST: 'host1@test.local', GUARD: 'guard@test.local' };
    for (const [url, allowed] of matrix) {
      expect((await request(app).get(url)).status).toBe(401);
      for (const [role, email] of Object.entries(users)) {
        const status = (await as(email).get(url)).status;
        expect(status, `${role} ${url}`).toBe(allowed.includes(role) ? 200 : 403);
      }
    }
  });
});
