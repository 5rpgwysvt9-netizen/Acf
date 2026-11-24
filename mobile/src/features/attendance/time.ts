/** "08:23" as "8:23 AM" (or Arabic digits/letters per locale). */
export function t12(hhmm: string | null | undefined, lang: string): string {
  if (!hhmm) return '-';
  const [h, m] = String(hhmm).split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(lang === 'ar' ? 'ar' : 'en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
}
/** "2026-11-24" as "Tue, 24 Nov". */
export function dayLabel(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
export function monthNow(now = new Date()): string { return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }
/** "2026-11" moved by n months. */
export function shiftMonth(m: string, n: number): string {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(m: string, lang: string): string {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { month: 'long', year: 'numeric' });
}
/** Money with the currency the server gives (PHP for payroll); hidden amounts show bullets. */
export function amount(n: number, currency: string, hidden: boolean): string {
  return hidden ? '••••' : `${currency || 'PHP'} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
/** Date and time on the server's clock: now + the offset the server told us. */
export function serverNow(offsetMs: number, tz: string | undefined, lang: string): { time: string; date: string } {
  const d = new Date(Date.now() + offsetMs);
  const loc = lang === 'ar' ? 'ar' : 'en-GB';
  try {
    return { time: d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true, timeZone: tz }), date: d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }) };
  } catch { return { time: d.toLocaleTimeString(loc), date: d.toLocaleDateString(loc) }; }
}
/** The text of a day's status. Attendance calls "pending" "Not yet" (the same key means "Pending" on the dashboard). */
export const dayStatusKey = (s: string) => (s === 'pending' ? 'at_st_pending' : `st_${s}`);
/** One CSV cell, always quoted; text starting with = + - @ is made plain text so a spreadsheet never runs it. */
export { cell as csvCell } from '../money/csv';
