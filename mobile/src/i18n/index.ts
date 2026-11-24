import { I18nManager } from 'react-native';
import en from './en.json';
import ar from './ar.json';

export type Lang = 'en' | 'ar';
const dict: Record<Lang, Record<string, string>> = { en, ar };

let lang: Lang = 'en';
const listeners = new Set<() => void>();

export function getLang(): Lang { return lang; }
export function isRTL() { return lang === 'ar'; }
export function onLangChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** t('c_waiting', {n: 3}). Falls back to English, then to the key (never crashes on a missing string). */
export function t(key: string, vars?: Record<string, string | number>): string {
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
/** Money: Western digits as in the web app. Hidden amounts show bullets. */
export function money(n: number, hidden = false) { return hidden ? 'AED ••••' : `AED ${Math.round(n).toLocaleString('en-US')}`; }
/** Names: Arabic name when the language is Arabic. */
export function personName(c: { name_ar?: string | null; name_en?: string | null }) { return lang === 'ar' && c.name_ar ? c.name_ar : c.name_en || ''; }
