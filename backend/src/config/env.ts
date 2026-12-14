import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), process.env.NODE_ENV === 'test' ? '.env.test' : '.env') });

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing env var ${name}`);
  return v;
}

const [openH, closeH] = (process.env.OFFICE_HOURS ?? '09:00-19:00').split('-');

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: req('JWT_SECRET', process.env.NODE_ENV === 'test' ? 'test-secret' : undefined),
  jwtRefreshSecret: req('JWT_REFRESH_SECRET', process.env.NODE_ENV === 'test' ? 'test-refresh' : undefined),
  encryptionKey: req('ENCRYPTION_KEY', process.env.NODE_ENV === 'test' ? Buffer.alloc(32, 7).toString('base64') : undefined),
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  officeTz: process.env.OFFICE_TZ ?? 'Asia/Kolkata',
  officeOpen: openH,
  officeClose: closeH,
  officeAddress: process.env.OFFICE_ADDRESS ?? 'Office',
  retentionDays: Number(process.env.RETENTION_DAYS ?? 90),
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
  },
  mailFrom: process.env.MAIL_FROM ?? 'GateKeeper <no-reply@gatekeeper.local>',
  accessTtl: '15m',
  refreshTtlDays: 7,
};
