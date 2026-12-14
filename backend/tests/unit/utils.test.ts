import { encrypt, decrypt, maskId } from '../../src/utils/crypto';
import { generateQrToken, generateVisitCode } from '../../src/utils/codes';
import { officeDayRange, isSameOfficeDay, overlaps, isQuarterHour } from '../../src/utils/time';
import { canTransition, assertTransition } from '../../src/services/visitStatus';
import { buildDiff } from '../../src/services/audit.service';
import { isOverlapError } from '../../src/services/booking.service';
import { templates } from '../../src/views/emails/templates';

describe('crypto (NFR-T-05)', () => {
  it('round-trips and uses a fresh IV each call', () => {
    const a = encrypt('ABCD1234');
    const b = encrypt('ABCD1234');
    expect(a).not.toBe(b);
    expect(a).not.toContain('ABCD1234');
    expect(decrypt(a)).toBe('ABCD1234');
  });
  it('throws on tampered ciphertext', () => {
    const [iv, tag, ct] = encrypt('secret').split('.');
    const bad = Buffer.from(ct, 'base64');
    bad[0] ^= 1;
    expect(() => decrypt([iv, tag, bad.toString('base64')].join('.'))).toThrow();
  });
  it('GRD-U-22 masks all but last 4', () => {
    expect(maskId('ABCD1234XYZ')).toBe('XXXXXXX4XYZ');
    expect(maskId('1234')).toBe('XXXX1234');
    expect(maskId(null)).toBeNull();
  });
});

describe('codes (VIS-U-12/13)', () => {
  it('visit code format, no ambiguous characters', () => {
    for (let i = 0; i < 200; i++) expect(generateVisitCode()).toMatch(/^GK-[A-HJ-NP-Z2-9]{5}$/);
  });
  it('qr tokens are url-safe and unique', () => {
    const set = new Set(Array.from({ length: 10000 }, generateQrToken));
    expect(set.size).toBe(10000);
    for (const t of [...set].slice(0, 50)) expect(t).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });
});

describe('time (NFR-T-12, GRD-U-10)', () => {
  it('office day range for Asia/Kolkata', () => {
    const r = officeDayRange('2026-12-14', 'Asia/Kolkata');
    expect(r.start.toISOString()).toBe('2026-12-13T18:30:00.000Z');
    expect(r.end.toISOString()).toBe('2026-12-14T18:30:00.000Z');
  });
  it('23:30 IST counts as same office day as 10:00 IST although UTC dates differ', () => {
    const late = new Date('2026-12-14T18:00:00Z'); // 23:30 IST
    const morning = new Date('2026-12-14T04:30:00Z'); // 10:00 IST
    const early = new Date('2026-12-13T19:00:00Z'); // 00:30 IST on 14th
    expect(isSameOfficeDay(late, morning, 'Asia/Kolkata')).toBe(true);
    expect(isSameOfficeDay(early, morning, 'Asia/Kolkata')).toBe(true);
    expect(isSameOfficeDay(new Date('2026-12-14T18:31:00Z'), morning, 'Asia/Kolkata')).toBe(false);
  });
  it('BKG-U-04/05 half-open overlap', () => {
    const t = (h: number) => new Date(Date.UTC(2026, 0, 1, h));
    expect(overlaps(t(10), t(11), t(11), t(12))).toBe(false);
    expect(overlaps(t(10), t(12), t(11), t(13))).toBe(true);
    expect(overlaps(t(10), t(14), t(11), t(12))).toBe(true);
    expect(overlaps(t(10), t(11), t(10), t(11))).toBe(true);
  });
  it('quarter-hour check', () => {
    expect(isQuarterHour(new Date('2026-12-14T04:45:00Z'))).toBe(true);
    expect(isQuarterHour(new Date('2026-12-14T04:50:00Z'))).toBe(false);
  });
});

describe('visit status machine (GRD-U-01/02)', () => {
  it.each([
    ['EXPECTED', 'CHECKED_IN'], ['CHECKED_IN', 'CHECKED_OUT'], ['EXPECTED', 'CANCELLED'], ['EXPECTED', 'NO_SHOW'],
    ['WALK_IN_PENDING', 'EXPECTED'], ['WALK_IN_PENDING', 'CANCELLED'],
  ] as const)('%s -> %s allowed', (a, b) => expect(canTransition(a, b)).toBe(true));
  it.each([
    ['CHECKED_OUT', 'CHECKED_IN'], ['CANCELLED', 'CHECKED_IN'], ['EXPECTED', 'CHECKED_OUT'], ['NO_SHOW', 'CHECKED_IN'], ['WALK_IN_PENDING', 'CHECKED_IN'],
  ] as const)('%s -> %s rejected with 409', (a, b) => {
    expect(canTransition(a, b)).toBe(false);
    expect(() => assertTransition(a, b)).toThrowError(expect.objectContaining({ status: 409, code: 'INVALID_STATUS' }));
  });
});

describe('audit diff (RPT-U-09)', () => {
  it('only changed fields, sensitive redacted, timestamps ignored', () => {
    const d = buildDiff(
      { name: 'a', status: 'EXPECTED', passwordHash: 'x', updatedAt: 1 },
      { name: 'a', status: 'CHECKED_IN', passwordHash: 'y', updatedAt: 2 },
    );
    expect(d).toEqual({ status: { from: 'EXPECTED', to: 'CHECKED_IN' }, passwordHash: { from: '[REDACTED]', to: '[REDACTED]' } });
  });
});

describe('booking overlap error mapping', () => {
  it('detects exclusion constraint violations', () => {
    expect(isOverlapError(new Error('violates exclusion constraint "booking_no_overlap"'))).toBe(true);
    expect(isOverlapError(new Error('other'))).toBe(false);
  });
});

describe('email templates (NTF-U-08/13)', () => {
  it('fills placeholders and escapes HTML', () => {
    const m = templates.invite({ name: '<b>Eve</b>', code: 'GK-ABCDE', when: '14 Dec 2026, 10:00 AM', purpose: 'Round 1', host: 'Host', qrUrl: 'tok' });
    expect(m.html).toContain('GK-ABCDE');
    expect(m.html).toContain('&lt;b&gt;Eve&lt;/b&gt;');
    expect(m.html).not.toMatch(/\{\{|undefined/);
  });
});
