import bcrypt from 'bcryptjs';
import request from 'supertest';
import { prisma } from '../../src/config/db';
import { createApp } from '../../src/app';
import { sentMails } from '../../src/config/mailer';

export const app = createApp();
export const PASSWORD = 'Password@123';

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "AuditLog","Notification","Booking","Visit","Visitor","Badge","Room","RefreshToken","User" RESTART IDENTITY CASCADE',
  );
  sentMails.length = 0;
}

export async function seed() {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const mk = (name: string, email: string, role: 'ADMIN' | 'HOST' | 'GUARD') => prisma.user.create({ data: { name, email, role, passwordHash } });
  const admin = await mk('Admin', 'admin@test.local', 'ADMIN');
  const host1 = await mk('Host One', 'host1@test.local', 'HOST');
  const host2 = await mk('Host Two', 'host2@test.local', 'HOST');
  const guard = await mk('Guard', 'guard@test.local', 'GUARD');
  await prisma.badge.createMany({ data: Array.from({ length: 10 }, (_, i) => ({ number: `B-${String(i + 1).padStart(3, '0')}` })) });
  const everest = await prisma.room.create({ data: { name: 'Everest', floor: '3', capacity: 10, amenities: ['TV', 'VC'] } });
  const k2 = await prisma.room.create({ data: { name: 'K2', floor: '3', capacity: 4, amenities: [] } });
  return { admin, host1, host2, guard, everest, k2 };
}

const tokens = new Map<string, string>();
export async function tokenFor(email: string) {
  if (!tokens.has(email)) {
    const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
    if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
    tokens.set(email, res.body.data.accessToken);
  }
  return tokens.get(email)!;
}
export const clearTokens = () => tokens.clear();

export const as = (email: string) => ({
  get: async (url: string) => request(app).get(url).set('Authorization', `Bearer ${await tokenFor(email)}`),
  post: async (url: string, body?: object) => request(app).post(url).set('Authorization', `Bearer ${await tokenFor(email)}`).send(body ?? {}),
  patch: async (url: string, body?: object) => request(app).patch(url).set('Authorization', `Bearer ${await tokenFor(email)}`).send(body ?? {}),
  delete: async (url: string) => request(app).delete(url).set('Authorization', `Bearer ${await tokenFor(email)}`),
});

/** Next quarter-hour boundary after now + offset minutes */
export function slot(offsetMin: number, durationMin = 60) {
  const q = 15 * 60_000;
  const start = new Date(Math.ceil((Date.now() + offsetMin * 60_000) / q) * q);
  return { start, end: new Date(start.getTime() + durationMin * 60_000) };
}

/** Wait for async event listeners to finish */
export const flush = () => new Promise((r) => setTimeout(r, 150));

export { prisma, sentMails, request };
