import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'

export const OFFICE_TZ = 'Asia/Kolkata'

/** All API timestamps are UTC ISO; display in office time zone (NFR-6) */
export const fmtTime = (iso: string | null | undefined) => (iso ? formatInTimeZone(iso, OFFICE_TZ, 'hh:mm a') : '—')
export const fmtDate = (iso: string | Date) => formatInTimeZone(iso, OFFICE_TZ, 'EEE, dd MMM yyyy')
export const fmtDateTime = (iso: string | null | undefined) => (iso ? formatInTimeZone(iso, OFFICE_TZ, 'dd MMM, hh:mm a') : '—')
export const todayYmd = () => formatInTimeZone(new Date(), OFFICE_TZ, 'yyyy-MM-dd')
export const ymdOf = (iso: string | Date) => formatInTimeZone(iso, OFFICE_TZ, 'yyyy-MM-dd')
export const hmOf = (iso: string | Date) => formatInTimeZone(iso, OFFICE_TZ, 'HH:mm')
/** "2026-12-14" + "10:30" (office local) -> Date (UTC instant) */
export const toUtc = (ymd: string, hm: string) => fromZonedTime(`${ymd}T${hm}:00`, OFFICE_TZ)
export const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 15-minute slots between office hours, "HH:mm" */
export function timeSlots(from = '08:00', to = '21:00') {
  const out: string[] = []
  let [h, m] = from.split(':').map(Number)
  const [eh, em] = to.split(':').map(Number)
  while (h < eh || (h === eh && m <= em)) {
    out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    m += 15
    if (m === 60) { h++; m = 0 }
  }
  return out
}

/** Next quarter hour from now in office time, "HH:mm" */
export function nextQuarter() {
  const q = 15 * 60_000
  return hmOf(new Date(Math.ceil(Date.now() / q) * q))
}
