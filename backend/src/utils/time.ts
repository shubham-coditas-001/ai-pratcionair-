import { fromZonedTime, toZonedTime, formatInTimeZone } from 'date-fns-tz';
import { env } from '../config/env';

/** UTC [start, end) range for the office-local calendar day containing `at` (or the given YYYY-MM-DD) */
export function officeDayRange(at: Date | string = new Date(), tz = env.officeTz): { start: Date; end: Date } {
  const ymd = typeof at === 'string' ? at : formatInTimeZone(at, tz, 'yyyy-MM-dd');
  const start = fromZonedTime(`${ymd}T00:00:00`, tz);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  return { start, end };
}

export function isSameOfficeDay(a: Date, b: Date, tz = env.officeTz) {
  return formatInTimeZone(a, tz, 'yyyy-MM-dd') === formatInTimeZone(b, tz, 'yyyy-MM-dd');
}

export const formatLocal = (d: Date, fmt = 'dd MMM yyyy, hh:mm a', tz = env.officeTz) => formatInTimeZone(d, tz, fmt);

/** Office closing time (UTC) for the office day containing `at` */
export function officeCloseAt(at: Date, tz = env.officeTz): Date {
  const ymd = formatInTimeZone(at, tz, 'yyyy-MM-dd');
  return fromZonedTime(`${ymd}T${env.officeClose}:00`, tz);
}

export function officeOpenAt(at: Date, tz = env.officeTz): Date {
  const ymd = formatInTimeZone(at, tz, 'yyyy-MM-dd');
  return fromZonedTime(`${ymd}T${env.officeOpen}:00`, tz);
}

export const isQuarterHour = (d: Date) => d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0 && d.getUTCMinutes() % 15 === 0;

/** Half-open interval overlap */
export const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) => aStart < bEnd && bStart < aEnd;

export { toZonedTime };
