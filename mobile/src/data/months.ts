/** The last three months, newest first, as the PWA's months(): key "2026-11" and a label in the current language. */
export function lastMonths(now: Date, lang: string, count = 3): { k: string; label: string }[] {
  const out: { k: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const x = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ k: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, label: x.toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { month: 'long', year: 'numeric' }) });
  }
  return out;
}
