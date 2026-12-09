/**
 * ACF, the floating assistant (UPDATE-152 to 156): ready-made questions, no typing, no AI service.
 * Questions: GET acf/questions?page={page}&lang={en|ar}; an answer: GET acf/answer/{key}?lang=…  The server decides who gets which question.
 * The name, picture and welcome text come from GET public/branding → data.acf (the System Admin sets them on the web).
 */

export interface AcfIntro {
  name?: string;
  hi_en?: string; hi_ar?: string;
  staff_en?: string; staff_ar?: string; public_en?: string; public_ar?: string;
  steps_staff_en?: string[]; steps_staff_ar?: string[]; steps_public_en?: string[]; steps_public_ar?: string[];
}
export interface AcfBrand { staff: boolean; avatar: string | null; intro: AcfIntro | null }

export interface AcfItem { key: string; icon?: string; text: string; count?: number | string | null }
export interface AcfGroup { group: string; label: string; here?: boolean; items: AcfItem[] }
export interface AcfList { groups: AcfGroup[] }
export interface AcfRow { av?: string; title: string; sub?: string; value?: string | number; tone?: string; ask?: string; url?: string }
export interface AcfAnswer {
  source?: string; at?: string; title: string;
  kpis?: { n: string | number; label: string }[];
  rows?: AcfRow[]; empty?: string;
  link?: { url: string; label: string };
  next?: { key: string; text: string }[];
}

const str = (v: unknown, max = 600) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 8) : undefined);

/** Only the known fields of branding.acf; a picture must be an http(s) or site address. */
export function cleanAcf(raw: unknown): AcfBrand | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const pic = str(r.avatar, 2000);
  const i = r.intro && typeof r.intro === 'object' ? (r.intro as Record<string, unknown>) : null;
  const intro: AcfIntro | null = i ? {
    name: str(i.name, 24),
    hi_en: str(i.hi_en), hi_ar: str(i.hi_ar), staff_en: str(i.staff_en), staff_ar: str(i.staff_ar), public_en: str(i.public_en), public_ar: str(i.public_ar),
    steps_staff_en: list(i.steps_staff_en), steps_staff_ar: list(i.steps_staff_ar), steps_public_en: list(i.steps_public_en), steps_public_ar: list(i.steps_public_ar),
  } : null;
  return { staff: r.staff === true, avatar: pic && /^(https?:\/\/|\/(?!\/))[^\s"'()<>]+$/i.test(pic) ? pic : null, intro };
}

/** The name everywhere (header, greeting, letters): the admin's name, or "ACF". Never the AI provider's name. */
export function acfName(intro: AcfIntro | null | undefined): string {
  return (intro?.name ?? '').trim().slice(0, 24) || 'ACF';
}
/** The letters on the face when there is no picture: the name if it is 4 characters or fewer, else its first 3 letters in capitals. */
export function acfLetters(name: string): string {
  return name.length <= 4 ? name : name.slice(0, 3).toUpperCase();
}

/** The built-in text, used only when the branding has not been loaded yet (offline first start). */
const BUILT_IN = {
  hi: ['Salam, I\'m {name}', 'السلام عليكم، أنا {name}'],
  staff: ['Your assistant in the Al Insania system. I answer from your own data, so there is nothing to type.', 'مساعدك في نظام إنسانيا. أجيب من بياناتك مباشرة، دون أي كتابة.'],
  steps: [
    ['Tap a question to see the answer at once.', 'Questions for the page you are on come first.', 'Drag me anywhere. Push me to the edge and I tuck away; tap the line to call me back.'],
    ['اضغط على سؤال لتظهر الإجابة فوراً.', 'أسئلة الصفحة التي أنت فيها تظهر أولاً.', 'اسحبني إلى أي مكان. ادفعني نحو الحافة فأختبئ، واضغط على الخط ليعود.'],
  ],
};
/** The welcome card's greeting ({name} replaced), message and numbered steps, in the app's language. */
export function welcomeText(intro: AcfIntro | null | undefined, lang: 'en' | 'ar', who: 'staff' | 'public' = 'staff'): { hi: string; msg: string; steps: string[] } {
  const k = lang === 'ar' ? 1 : 0;
  const i = (intro ?? {}) as Record<string, unknown>;
  const name = acfName(intro);
  const hi = (str(i[`hi_${lang}`]) ?? BUILT_IN.hi[k]).replace(/\{name\}/g, name);
  const msg = str(i[`${who}_${lang}`]) ?? BUILT_IN.staff[k];
  const steps = list(i[`steps_${who}_${lang}`]) ?? BUILT_IN.steps[k];
  return { hi, msg, steps };
}

/** The number on the button: the "today" question of the Home group. */
export function badgeCount(l: AcfList | null | undefined): number {
  const it = l?.groups?.find((g) => g.group === 'home')?.items.find((x) => x.key === 'today');
  const n = Number(it?.count ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** The web page name the server uses to put "On this page" questions first, from the app's section. */
const PAGE: Record<string, string> = { departments: 'orphans', photoupdates: 'photo-updates', users: 'accounts' };
export function pageFor(section: string): string { return PAGE[section] ?? section ?? 'dashboard'; }

// ---------- the button's place (UPDATE-154 / 155) ----------

export interface FabPos { side: 'left' | 'right'; y: number; tuck: 0 | 1 }
export interface Bounds { w: number; screenW: number; screenH: number; minY: number; maxY: number }

/** Where a drag may take the button: past the screen edge by up to 60 % of its width, between the top bar and the bottom bar. */
export function dragClamp(x: number, y: number, b: Bounds): { x: number; y: number } {
  const o = Math.round(b.w * 0.6);
  return { x: Math.max(-o, Math.min(b.screenW - b.w + o, x)), y: Math.max(b.minY, Math.min(b.maxY, y)) };
}
/** On release: the nearest side at the height it was let go; tucked when more than 20 % of its width is outside the screen. */
export function releasePos(x: number, y: number, b: Bounds): FabPos {
  const side = x + b.w / 2 < b.screenW / 2 ? 'left' : 'right';
  const tuck = x < -b.w * 0.2 || x + b.w > b.screenW + b.w * 0.2 ? 1 : 0;
  return { side, y: y / b.screenH, tuck };
}
/** The button's left and top for a saved place. Tucked, it sits mostly off screen (its hit area stays the full button). */
export function placeOf(p: FabPos | null, b: Bounds): { x: number; y: number } {
  if (!p) return { x: b.screenW - b.w - 12, y: b.maxY };   // first time: the end side, just above the bottom bar
  const x = p.tuck ? (p.side === 'left' ? -Math.round(b.w * 0.62) : b.screenW - Math.round(b.w * 0.38)) : (p.side === 'left' ? 12 : b.screenW - b.w - 12);
  return { x, y: Math.max(b.minY, Math.min(b.maxY, Math.round(p.y * b.screenH))) };
}
/** A saved place, checked (anything odd is ignored). */
export function cleanPos(v: unknown): FabPos | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  if ((p.side !== 'left' && p.side !== 'right') || typeof p.y !== 'number' || !Number.isFinite(p.y)) return null;
  return { side: p.side, y: Math.max(0, Math.min(1, p.y)), tuck: p.tuck ? 1 : 0 };
}

/** The small line pictures the server names for its questions (the web's ACF set). */
export const ACF_ICONS: Record<string, string> = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
  bank: '<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', check: '<path d="M20 6 9 17l-5-5"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  plane: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', tablet: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M12 18h.01"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>', activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  chart: '<path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3"/>', chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  back: '<path d="m15 18-6-6 6-6"/>', chev: '<path d="m9 18 6-6-6-6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
};
