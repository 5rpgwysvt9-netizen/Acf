/** One CSV cell. Spreadsheet programs run text that starts with = + - @ as a formula, so a leading ' makes it plain text (as the PWA does). */
export function cell(v: unknown): string {
  let s = String(v === null || v === undefined ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export interface PayRow { ref: string | null; name_en: string; method: string; status: string; amount: number }

export function paymentsCsv(rows: PayRow[], currency = 'AED'): string {
  const out: unknown[][] = [['ref', 'name_en', 'method', 'status', `amount_${currency}`], ...rows.map((r) => [r.ref, r.name_en, r.method, r.status, r.amount])];
  return '﻿' + out.map((r) => r.map(cell).join(',')).join('\r\n');
}
