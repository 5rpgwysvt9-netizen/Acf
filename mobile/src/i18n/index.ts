import { I18nManager } from 'react-native';
import en from './en.json';
import ar from './ar.json';
import { getBrand } from '../ui/brand';

export type Lang = 'en' | 'ar';
const dict: Record<Lang, Record<string, string>> = { en, ar };

let lang: Lang = 'en';
const listeners = new Set<() => void>();

export function getLang(): Lang { return lang; }
export function isRTL() { return lang === 'ar'; }
export function onLangChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** t('c_waiting', {n: 3}). Falls back to English, then to the key (never crashes on a missing string). */
export function t(key: string, vars?: Record<string, string | number>): string {
  if (key === 'brand') { const b = getBrand(); const n = lang === 'ar' ? b?.name_ar : b?.name_en; if (n) return n; }   // the foundation's name from Branding
  let s = dict[lang][key] ?? dict.en[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Sets the language in memory. Returns true when the layout direction changed, so the app must reload to mirror. */
export function setLang(l: Lang): boolean {
  lang = l;
  const rtl = l === 'ar';
  const changed = I18nManager.isRTL !== rtl;
  I18nManager.allowRTL(true);
  I18nManager.swapLeftAndRightInRTL(true);
  I18nManager.forceRTL(rtl);
  listeners.forEach((f) => f());
  return changed;
}

export const locale = () => (lang === 'ar' ? 'ar' : 'en-GB');
/** The foundation's currency from Branding (AED until the server says otherwise). */
export const currency = () => getBrand()?.currency ?? 'AED';
/** Money: the foundation's currency and Western digits, as in the web app. Hidden amounts show bullets. */
export function money(n: number, hidden = false) { return hidden ? `${currency()} ••••` : `${currency()} ${Math.round(n).toLocaleString('en-US')}`; }
const DATEF: Record<string, Intl.DateTimeFormatOptions> = { short: { day: 'numeric', month: 'short', year: 'numeric' }, long: { day: 'numeric', month: 'long', year: 'numeric' }, numeric: { day: '2-digit', month: '2-digit', year: 'numeric' } };
/** A date in the foundation's date format (Branding: short 3 Nov 2026, long 3 November 2026, numeric 03/11/2026), as the web's dateOnly(). */
export function dateOnly(x: string | number | Date): string {
  const d = x instanceof Date ? x : new Date(typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? `${x}T12:00:00` : x);
  return isNaN(d.getTime()) ? String(x) : d.toLocaleDateString(locale(), DATEF[getBrand()?.date_format ?? 'short'] ?? DATEF.short);
}
/** Names: Arabic name when the language is Arabic. */
export function personName(c: { name_ar?: string | null; name_en?: string | null }) { return lang === 'ar' && c.name_ar ? c.name_ar : c.name_en || ''; }
