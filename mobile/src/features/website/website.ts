export type Json = any;
export interface Content { texts: Record<string, { en?: string; ar?: string }>; numbers: Record<string, string | number | null>; singles: Record<string, string | null>; projects: Json[]; team: Json[]; news: Json[]; images: Record<string, number | null> }
export type ListName = 'projects' | 'team' | 'news';

/** The value at "texts.h_t1.en" (or "projects.2.title_en"), or undefined. */
export function getIn(obj: Json, path: string): Json {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
/** A copy of `obj` with the value at `path` set (arrays and objects on the way are copied, nothing is changed in place). */
export function setIn<T>(obj: T, path: string, value: Json): T {
  const keys = path.split('.');
  const go = (o: Json, i: number): Json => {
    const k = keys[i];
    const base = Array.isArray(o) ? o.slice() : { ...(o ?? {}) };
    base[k as never] = i === keys.length - 1 ? value : go(o?.[k], i + 1);
    return base;
  };
  return go(obj, 0) as T;
}
/** A new, empty item for a list, the way the web editor starts one. */
export function emptyItem(list: ListName, today = new Date()): Json {
  if (list === 'projects') return { visible: true, category: 'orphan', photo: null, title_en: '', title_ar: '' };
  if (list === 'team') return { visible: true, photo: null, name_en: '', name_ar: '' };
  return { visible: true, photo: null, title_en: '', title_ar: '', date: today.toISOString().slice(0, 10) };
}
/** Moves an item up (-1) or down (+1); nothing happens at the ends. */
export function moveItem<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = arr.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
export const removeItem = <T,>(arr: T[], i: number): T[] => arr.filter((_, x) => x !== i);
/** An item shows on the page unless it is switched off. */
export const isVisible = (it: Json) => it?.visible !== false;
/** The title shown for a list item, in the app's language. */
export function itemTitle(it: Json, lang: string): string {
  const pick = (a: string, b: string) => (lang === 'ar' && it?.[`${a}_ar`] ? it[`${a}_ar`] : it?.[`${a}_en`] || it?.[`${a}_ar`] || it?.[b] || '');
  return it?.name_en !== undefined || it?.name_ar !== undefined ? pick('name', 'name') : pick('title', 'title');
}
/** Server errors ("texts.h_t1.en": ["Too long"]) as path -> first message. */
export function errorMap(errors: Record<string, string[]> | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(errors ?? {}).map(([k, v]) => [k, v[0]]));
}
/** "images" comes back as [] when there are none. */
export const imageMap = (images: Json): Record<string, { url: string }> => (images && !Array.isArray(images) ? images : {});

/** Arabic names of the page's own fields (the server sends English labels). */
const AR_LABELS: Record<string, string> = {
  home: 'الصفحة الرئيسية', about: 'من نحن', facts: 'بيانات المؤسسة', president: 'الرئيس', contact: 'التواصل والتذييل', testimonial: 'شهادة',
  h_t1: 'العنوان، الجزء الأول', h_t2: 'العنوان، الجزء المميّز', h_sub: 'المقدمة تحت العنوان', a_lead: 'من نحن، مقدمة قصيرة', a_p: 'من نحن، قصتنا', a_mp: 'الرسالة', a_vp: 'الرؤية', a_valp: 'القيم',
  a_f1v: 'الصفة القانونية', a_f3v: 'الجهة المشرفة', a_f4v: 'التأسيس', a_f5v: 'المقر', ld_name: 'اسم الرئيس', ld_role: 'منصب الرئيس', ld_msg: 'كلمة الرئيس', c_adv: 'العنوان', c_hrv: 'ساعات العمل', ft_p: 'جملة التذييل', q: 'الشهادة', q_by: 'صاحب الشهادة',
  phone: 'الهاتف', whatsapp: 'واتساب', email: 'البريد الإلكتروني', license_no: 'رقم الترخيص', facebook: 'رابط فيسبوك', instagram: 'رابط إنستغرام', youtube: 'رابط يوتيوب',
  hero_orphans: 'أيتام مكفولون', hero_families: 'أسر وصلنا إليها', hero_partners: 'جهات كافلة شريكة', hero_years: 'سنوات من العمل', proj_done: 'مشاريع منجزة', proj_types: 'أنواع المشاريع', proj_communities: 'مجتمعات وصلنا إليها', proj_people: 'أشخاص مستفيدون',
};
export const fieldLabel = (key: string, fallback: string, lang: string) => (lang === 'ar' && AR_LABELS[key] ? AR_LABELS[key] : fallback);
