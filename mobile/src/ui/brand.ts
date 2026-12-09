import { cleanAcf, type AcfBrand } from '../features/acf/acf';
import { getA11y, onA11yChange } from './a11y';
import { onDesignChange, isBeta } from './design';
import { color, radius, skin } from './theme';

/**
 * The branding the System Admin sets on the web (Settings → Branding and settings), from GET public/branding (no sign-in), the same
 * data the web's boot.js applies to every page. The last copy is kept on this phone and applied before the first screen is drawn;
 * the newest is fetched at start, when the connection returns and when the app comes back to the front.
 */
export interface Brand {
  name_en?: string; name_ar?: string; app_name?: string;
  accent?: string; bar?: string;
  /** text and icons on accent buttons: auto (black or white, whichever reads better), dark (#121212) or light (#ffffff) */
  ink?: 'auto' | 'dark' | 'light';
  languages?: ('en' | 'ar')[]; default_lang?: 'en' | 'ar';
  currency?: string; date_format?: 'short' | 'long' | 'numeric';
  logo?: string | null;
  /** card style: border (outlined, default) or white (white cards with a soft shadow on a light grey page) */
  cards?: 'border' | 'white';
  /** ACF, the floating assistant: on/off for staff, its picture, name and welcome text (UPDATE-152 to 155) */
  acf?: AcfBrand | null;
}


export const DEFAULT_ACCENT = '#9acd32';
const BASE = { lime: color.lime, lime2: color.lime2, accentSoft: color.accentSoft, brand: color.brand, onAccent: color.onAccent };

const HEX = /^#[0-9a-f]{6}$/i;
function rgb(h: string): [number, number, number] | null {
  if (!HEX.test(h)) return null;
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
/** The colour moved towards another by a share (0..1), as the web's mix(). */
export function mix(h: string, to: string, a: number): string {
  const c = rgb(h), t = rgb(to);
  if (!c || !t) return h;
  return `#${c.map((x, i) => Math.round(x + (t[i] - x) * a).toString(16).padStart(2, '0')).join('')}`;
}
/** Relative luminance (WCAG). */
export function lum(h: string): number {
  const c = rgb(h); if (!c) return 1;
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
/** The web's inkFor(): black or white text on the accent. Automatic: white below a luminance of 0.179, else #121212. */
export function inkFor(h: string, mode?: Brand['ink']): string {
  if (mode === 'dark') return '#121212';
  if (mode === 'light') return '#ffffff';
  return rgb(h) && lum(h) < 0.179 ? '#ffffff' : '#121212';
}
/** A darker shade of the accent for small text and ticks on white (links, check marks, Cancel), dark enough to read (4.5 : 1). */
export function textTint(h: string): string {
  let a = 0.42, c = mix(h, '#000000', a);
  while (lum(c) > 0.183 && a < 0.95) { a += 0.06; c = mix(h, '#000000', a); }
  return c;
}

/** Only known fields with sane values are taken; anything else falls back to the built-in look. */
export function cleanBrand(raw: unknown): Brand | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const str = (k: string, max = 150) => (typeof r[k] === 'string' && (r[k] as string).trim() ? (r[k] as string).trim().slice(0, max) : undefined);
  const langs = Array.isArray(r.languages) ? (r.languages as unknown[]).filter((x): x is 'en' | 'ar' => x === 'en' || x === 'ar') : [];
  const logo = str('logo', 2000);
  return {
    name_en: str('name_en'), name_ar: str('name_ar'), app_name: str('app_name', 60),
    accent: typeof r.accent === 'string' && HEX.test(r.accent) ? r.accent.toLowerCase() : undefined,
    bar: typeof r.bar === 'string' && HEX.test(r.bar) ? r.bar.toLowerCase() : undefined,
    ink: r.ink === 'dark' || r.ink === 'light' ? r.ink : 'auto',
    languages: langs.length ? langs : undefined,
    default_lang: r.default_lang === 'ar' || r.default_lang === 'en' ? r.default_lang : undefined,
    currency: typeof r.currency === 'string' && /^[A-Z]{3}$/.test(r.currency) ? r.currency : undefined,
    date_format: r.date_format === 'long' || r.date_format === 'numeric' || r.date_format === 'short' ? r.date_format : undefined,
    cards: r.cards === 'white' ? 'white' : 'border',
    logo: logo && /^(https?:\/\/|\/(?!\/))/i.test(logo) ? logo : null,
    acf: cleanAcf(r.acf),
  };
}

let current: Brand | null = null;
onA11yChange(() => { paintCards(); });
onDesignChange(() => { applyBrand(current); });
const CLASSIC_TOKENS = { ink: color.ink, text: color.text, muted: color.muted, line: color.line, cardLine: color.cardLine, fill: color.fill, bg: color.bg };
const BETA_TOKENS = { ink: '#1C1C1E', text: '#3A3A3C', muted: '#8E8E93', line: 'rgba(17,24,39,0.07)', cardLine: 'rgba(17,24,39,0.07)', fill: '#F1F3F2', bg: '#F6F8F7' };
const CLASSIC_RADIUS = { lg: radius.lg, md: radius.md, sm: radius.sm };
const listeners = new Set<() => void>();
export const getBrand = () => current;
/** ACF's branding (null until the branding has been loaded once). */
export function brandAcf(): AcfBrand | null { return current?.acf ?? null; }
export function onBrandChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

/** Puts the branding on the app's colours. The accent is used exactly as chosen (never darkened); only the small text tint is a darker shade. */
export function applyBrand(b: Brand | null) {
  current = b;
  const acc = b?.accent && b.accent !== DEFAULT_ACCENT ? b.accent : null;
  if (acc) {
    color.lime = acc;
    color.lime2 = mix(acc, '#ffffff', 0.45);
    color.accentSoft = mix(acc, '#ffffff', 0.82);
    color.brand = textTint(acc);
  } else {
    color.lime = BASE.lime; color.lime2 = BASE.lime2; color.accentSoft = BASE.accentSoft; color.brand = BASE.brand;
  }
  color.onAccent = inkFor(color.lime, b?.ink);
  paintDesign();
  paintCards();
  listeners.forEach((f) => f());
}

/** The Beta design (UPDATE-139): its own greys, page colour and corner sizes, and the soft tint of the accent at 13 % (`mix(accent, white, .87)`). Classic puts everything back. */
export function paintDesign() {
  const beta = isBeta();
  skin.beta = beta;
  Object.assign(color, beta ? BETA_TOKENS : CLASSIC_TOKENS);
  Object.assign(radius, beta ? { lg: 22, md: 22, sm: 16 } : CLASSIC_RADIUS);
  if (beta) color.accentSoft = mix(color.lime, '#ffffff', 0.87);
}

/** The card style: white cards on a light grey page, unless high contrast is on (then the outlines stay). */
export function paintCards() {
  skin.white = !isBeta() && current?.cards === 'white';
  skin.outlines = getA11y().contrast;
  color.bg = isBeta() ? BETA_TOKENS.bg : skin.white && !skin.outlines ? '#f4f4f5' : '#ffffff';
}

/** The languages that are switched on (both when the System Admin has not chosen). */
export const brandLanguages = (): ('en' | 'ar')[] => current?.languages ?? ['en', 'ar'];
/** The person's own choice when it is switched on, else the foundation's default, else the first one on (the web's pickLang). */
export function pickLang(mine: 'en' | 'ar' | null | undefined): 'en' | 'ar' {
  const on = brandLanguages();
  if (mine && on.includes(mine)) return mine;
  if (current?.default_lang && on.includes(current.default_lang)) return current.default_lang;
  return on[0];
}
/** The logo picture: the System Admin's upload (a full address), else null for the built-in one. */
export function brandLogo(apiBase: string): string | null {
  const l = current?.logo; if (!l) return null;
  if (/^https?:\/\//i.test(l)) return l;
  try { return new URL(l, apiBase).href; } catch { return null; }
}
