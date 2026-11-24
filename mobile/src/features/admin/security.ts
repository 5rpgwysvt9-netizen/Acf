/** 'PH' as the flag emoji; nothing for an unknown country. */
export function flag(c?: string | null): string {
  return c && /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65, 0x1f1e6 + c.charCodeAt(1) - 65) : '';
}
/** A readable country name in the app's language. */
export function countryName(c: string | null | undefined, lang: string, unknown: string): string {
  if (!c) return unknown;
  try { return new (Intl as any).DisplayNames([lang === 'ar' ? 'ar' : 'en'], { type: 'region' }).of(c) || c; } catch { return c; }
}
/** "iPhone · Safari" from a user agent string. */
export function device(ua?: string | null): string {
  const u = ua ?? '';
  const os = /iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : '';
  const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : /curl|python|bot|spider|crawl/i.test(u) ? u.split(/[/ ]/)[0] : '';
  return (os && br ? `${os} · ${br}` : os || br || u.slice(0, 60)) || '?';
}
/** 1_234_567 as "1.2M", 12_000 as "12K". */
export function num(n: number | null | undefined, lang = 'en'): string {
  const v = Number(n) || 0;
  return v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M` : v >= 1e4 ? `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K` : v.toLocaleString(lang === 'ar' ? 'ar' : 'en');
}
export interface Slot { t: string; requests: number; blocked?: number; threats?: number }
/** The chart's columns: every third hour (or every day) is named, the others are blank. Hourly for today, daily for 7 and 30 days. */
export function chartBars(series: Slot[], daily: boolean, lang: string): [string, number][] {
  const n = series.length;
  return series.map((s, i) => {
    const d = new Date(s.t);
    const label = !daily ? (i % 3 === 0 ? String(d.getHours()).padStart(2, '0') : '') : n <= 7 ? d.toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { weekday: 'short' }) : i % 5 === 0 || i === n - 1 ? `${d.getDate()}/${d.getMonth() + 1}` : '';
    return [label, s.requests] as [string, number];
  });
}
/** A valid IPv4 or IPv6 text (the server decides, this only stops obvious typing mistakes). */
export function looksLikeIp(s: string): boolean {
  const v = s.trim();
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(v) ? v.split('.').every((x) => Number(x) <= 255) : /^[0-9a-fA-F:]{2,39}$/.test(v) && v.includes(':');
}
/** Body of POST system/traffic/blocks. `days` null = until unblocked; `confirm` after the "this address is in use" warning. */
export function blockBody(ip: string, reason: string, days: string, confirm: boolean): Record<string, unknown> {
  return { ip: ip.trim(), reason: reason.trim() || null, days: days ? Number(days) : null, ...(confirm ? { confirm: true } : {}) };
}
