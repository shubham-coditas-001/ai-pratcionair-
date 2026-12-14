import nodemailer from 'nodemailer';
import { env } from './env';

export const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

/** Captured mails (test / dev without SMTP) */
export const sentMails: { to: string; subject: string; html: string }[] = [];
