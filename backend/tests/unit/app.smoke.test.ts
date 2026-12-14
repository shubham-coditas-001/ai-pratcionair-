import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp();

describe('app smoke (no DB needed)', () => {
  it('health endpoint', async () => {
    expect((await request(app).get('/api/health')).body).toEqual({ data: { ok: true } });
  });
  it('NFR-T-04 protected routes need a token', async () => {
    for (const url of ['/api/visits', '/api/guard/visits/today', '/api/users', '/api/reports/dashboard']) {
      expect((await request(app).get(url)).status).toBe(401);
    }
  });
  it('NFR-T-11 security headers present', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeTruthy();
  });
  it('unknown route -> 404 envelope', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(401); // auth runs before 404 for /api/*
    expect((await request(app).get('/elsewhere')).body.error.code).toBe('NOT_FOUND');
  });
  it('login body validation -> 400', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: 'bad' })).status).toBe(400);
  });
});
