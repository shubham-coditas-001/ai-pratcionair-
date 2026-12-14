import crypto from 'crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export function generateVisitCode(): string {
  const bytes = crypto.randomBytes(5);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `GK-${s}`;
}

export const generateQrToken = () => crypto.randomBytes(24).toString('base64url');
export const generateToken = () => crypto.randomBytes(32).toString('base64url');
