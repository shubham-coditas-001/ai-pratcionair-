import jwt from 'jsonwebtoken';
import { authenticate } from '../../src/middlewares/authenticate';
import { authorize } from '../../src/middlewares/authorize';
import { validate } from '../../src/middlewares/validate';
import { env } from '../../src/config/env';
import { createVisitSchema } from '../../src/validators/visit.validator';
import { createUserSchema } from '../../src/validators/auth.validator';
import { csvRowSchema } from '../../src/validators/visit.validator';
import { ApiError } from '../../src/utils/ApiError';

const run = (mw: (req: any, res: any, next: any) => void, req: any) => {
  let err: unknown = 'not-called';
  mw(req, {}, (e?: unknown) => (err = e));
  return err;
};

describe('authenticate (AUTH-U-10..12)', () => {
  it('401 without header', () => {
    expect(run(authenticate, { headers: {}, query: {} })).toMatchObject({ status: 401 });
  });
  it('401 TOKEN_EXPIRED for expired token', () => {
    const t = jwt.sign({ sub: 'u', role: 'HOST' }, env.jwtSecret, { expiresIn: -10 });
    expect(run(authenticate, { headers: { authorization: `Bearer ${t}` }, query: {} })).toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' });
  });
  it('401 for token signed with another secret', () => {
    const t = jwt.sign({ sub: 'u', role: 'HOST' }, 'wrong');
    expect(run(authenticate, { headers: { authorization: `Bearer ${t}` }, query: {} })).toMatchObject({ status: 401 });
  });
  it('sets req.user for a valid token', () => {
    const t = jwt.sign({ sub: 'u1', role: 'GUARD', name: 'G', email: 'g@x' }, env.jwtSecret);
    const req: any = { headers: { authorization: `Bearer ${t}` }, query: {} };
    expect(run(authenticate, req)).toBeUndefined();
    expect(req.user).toEqual({ id: 'u1', role: 'GUARD', name: 'G', email: 'g@x' });
  });
});

describe('authorize (AUTH-U-13/14)', () => {
  it('403 for wrong role', () => expect(run(authorize('ADMIN'), { user: { role: 'HOST' } })).toMatchObject({ status: 403 }));
  it('passes for allowed role', () => expect(run(authorize('GUARD', 'ADMIN'), { user: { role: 'ADMIN' } })).toBeUndefined());
});

describe('validators', () => {
  const visitBody = {
    visitor: { name: 'Eve Candidate', phone: '+919876543210', email: 'eve@example.com' },
    purpose: 'Round 1 - Backend',
    scheduledStart: '2026-12-15T04:30:00Z',
    scheduledEnd: '2026-12-15T05:30:00Z',
  };
  it('VIS-U-14 accepts a valid visit', () => {
    const req: any = { body: visitBody, query: {}, params: {} };
    expect(run(validate(createVisitSchema), req)).toBeUndefined();
    expect(req.body.scheduledStart).toBeInstanceOf(Date);
  });
  it.each([
    ['bad phone', { visitor: { ...visitBody.visitor, phone: 'abc' } }],
    ['bad email', { visitor: { ...visitBody.visitor, email: 'nope' } }],
    ['missing purpose', { purpose: undefined }],
    ['end before start', { scheduledEnd: '2026-12-15T04:00:00Z' }],
    ['unknown field', { hack: true }],
  ])('VIS-U-03/14 rejects %s', (_n, patch) => {
    const err = run(validate(createVisitSchema), { body: { ...visitBody, ...patch }, query: {}, params: {} });
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400 });
  });
  it('AUTH-U-16 user schema rejects invalid role/email', () => {
    expect(createUserSchema.safeParse({ body: { name: 'X Y', email: 'bad', role: 'ADMIN', password: 'longenough' } }).success).toBe(false);
    expect(createUserSchema.safeParse({ body: { name: 'X Y', email: 'a@b.co', role: 'ROOT', password: 'longenough' } }).success).toBe(false);
    expect(createUserSchema.safeParse({ body: { name: 'X Y', email: 'a@b.co', role: 'HOST', password: 'longenough' } }).success).toBe(true);
  });
  it('VIS-U-15 csv row schema', () => {
    expect(csvRowSchema.safeParse({ name: 'Eve', phone: '9876543210', email: '', purpose: 'R1', date: '2026-12-15', start: '10:00', end: '11:00' }).success).toBe(true);
    expect(csvRowSchema.safeParse({ name: 'Eve', phone: '98', purpose: 'R1', date: '15/12/2026', start: '10', end: '11:00' }).success).toBe(false);
  });
});
