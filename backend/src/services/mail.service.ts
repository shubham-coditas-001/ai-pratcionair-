import { transporter, sentMails } from '../config/mailer';
import { env } from '../config/env';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fire-and-forget email with 3 retries (NT-4). Never throws. */
export async function sendMail(to: string, mail: { subject: string; html: string }, retries = 3): Promise<boolean> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await transporter.sendMail({ from: env.mailFrom, to, subject: mail.subject, html: mail.html });
      sentMails.push({ to, ...mail });
      if (!env.smtp.host && !env.isTest) console.log(`[mail] -> ${to}: ${mail.subject}`);
      return true;
    } catch (e) {
      if (attempt === retries) {
        console.error(`[mail] failed after ${retries} attempts to ${to}:`, (e as Error).message);
        return false;
      }
      await sleep(env.isTest ? 1 : 500 * 2 ** attempt);
    }
  }
  return false;
}
