/**
 * The monthly performance report of a sponsored teacher ("التقرير الدوري لمتابعة الأداء"), in the same order and with the same rules as the
 * foundation's saved form and the web app (edu-report). The form is written in Arabic only, as the foundation's form is.
 * Pure helpers: the screen keeps the answers in a plain object and asks these what to show, what to check and what to send.
 */
export const W = {
  title: 'التقرير الدوري لمتابعة الأداء', alerts: 'تنبيهات',
  note1: 'يتم تعبئة النموذج من قبل المكفول نفسه، وإن تعذر يقوم مُشرف المعلمين بالتعبئة بالتنسيق مع المكفول.',
  note2: 'يجب كتابة التقرير والأرقام بدقة تامة، وفي حال وجود ملاحظات، يرجى كتابتها في خانة (الملاحظات العامة).',
  req_mark: '* يشير إلى سؤال مطلوب', required: 'هذا السؤال مطلوب', choose: 'اختر',
  f_month: 'تقرير شهر', f_org: 'الدولة / اسم الهيئة', f_country: 'الدولة', f_teacher: 'اسم المعلم',
  f_spons: 'رقم الكفالة', f_spons_h: 'يرجى التأكد من رقم الكفالة بدقة عن طريق مُشرف المعلمين',
  f_kh: 'عدد الخطب التي تم إلقاؤها (خلال هذا الشهر)', f_kh_t: 'عناوين الخطب', f_kh_a: 'متوسط عدد الحضور للخطبة الواحدة',
  f_ls: 'عدد الدروس العلمية المستمرة التي تم إلقاؤها (خلال هذا الشهر) وليس خلال الأسبوع', f_ls_h: 'في حال عدم إلقاء درس يرجى كتابة رقم (0)',
  f_ls_t: 'عناوين الدروس العلمية', f_ls_a: 'متوسط عدد الحضور للدرس الواحد',
  f_lc: 'عدد المحاضرات العامة التي تم إلقاؤها (خلال هذا الشهر)', f_lc_h: 'في حال عدم إلقاء محاضرة يرجى كتابة رقم (0)',
  f_notes: 'ملاحظات عامة', f_photos: 'الصور',
  f_lc_t: 'مواضيع المحاضرات العامة', f_lc_a: 'متوسط عدد الحضور للمحاضرة الواحدة',
  f_quran: 'هل تقوم بتحفيظ القرآن الكريم؟', f_quran_n: 'عدد الطلاب المستمرين في حلقة تحفيظ القرآن الكريم', f_quran_h: 'في حال عدم وجود حلقة، يرجى كتابة رقم (0)',
  f_res: 'هل قمت بتأليف أو تحقيق بحث علمي؟ (خلال هذا الشهر)', f_res_t: 'عناوين الأبحاث',
  f_tr: 'هل قمت بترجمة مواد علمية؟ (خلال هذا الشهر)', f_tr_h: 'تشمل ترجمة الكتب والمقالات والمرئيات وغيرها', f_tr_t: 'عناوين المواد العلمية التي ترجمتها', f_tr_p: 'عدد صفحات الترجمة',
  f_soc: 'هل تنشر الأنشطة التعليمية التي تقوم بها عبر مواقع التواصل الاجتماعي', f_soc_n: 'عدد المستفيدين من أنشطة وسائل التواصل الاجتماعي',
  f_nm: 'عدد المسلمين الجدد (خلال هذا الشهر)', f_nm_h: 'في حال عدم وجود مهتدين جدد يوضع (0)',
  f_media: 'هل لك نشاط ثقافي عبر الإذاعة أو التلفاز؟', f_media_t: 'اذكر الأنشطة التي ألقيتها', f_other: 'أنشطة أخرى تقوم بها ولم يرد ذكرها',
  f_ack: 'أنا الموقع أدناه، أقر بأنني قدمت كافة المعلومات المطلوبة مني بشكل كامل وصحيح:', yes: 'نعم', no: 'لا',
  s1: 'الشهر والجهة', s2: 'الخطب', s3: 'الدروس العلمية', s4: 'المحاضرات العامة', s5: 'القرآن والأبحاث والترجمة', s6: 'التواصل والإعلام والمسلمون الجدد', s7: 'ملاحظات وإقرار', s8: 'الصور', s9: 'المراجعة والإرسال',
  next: 'التالي', back: 'السابق', save: 'حفظ مسودة', send: 'إرسال التقرير', fix: 'حفظ التصحيح', save_fix: 'حفظ التعديلات',
  st_none: 'لم يبدأ', st_draft: 'مسودة', st_sent: 'أُرسل', by_t: 'ملأه المعلم', by_s: 'ملأه المشرف',
  locked: 'تم إرسال هذا التقرير. اطلب من مشرف التعليم إن لزم تصحيح شيء.', fixnote: 'يمكنك تصحيح تقرير أُرسل. يُحفظ كل تصحيح مع التاريخ واسمك.',
  saved: 'تم الحفظ', sent_ok: 'تم إرسال التقرير', log: 'السجل', l_sent: 'أُرسل', l_fix: 'تم تصحيحه', l_rev: 'تمت مراجعته',
  loading: 'جارٍ التحميل…', offline: 'لا يوجد اتصال بالإنترنت. حاول مرة أخرى عند عودة الاتصال.',
  err_num: 'أدخل رقمًا فقط (0 إن لم يوجد).', err_num0: 'اكتب الرقم (0 إن لم يوجد).', ack_need: 'يجب الإقرار بـ «نعم» قبل الإرسال.', ph_need: 'أضف صورة واحدة على الأقل.', f_none_h: 'إن لم يوجد شيء فاكتب: لا يوجد',
  err_bad: 'تحقق من الإجابة وحاول مرة أخرى.', err_missing: 'يرجى الإجابة عن الأسئلة المطلوبة.', err_fail: 'تعذر الحفظ، حاول مرة أخرى.',
  ph_add: 'إضافة صور', ph_note: 'يمكن إضافة حتى 10 صور.', ph_n: '{n} من 10', ph_up: 'جارٍ رفع الصورة…', ph_full: 'وصلت إلى الحد الأقصى (10 صور).', ph_del: 'حذف الصورة', ph_bad: 'تعذر رفع الصورة. اختر صورة صالحة.',
  q_of: 'السؤال {n} من {m}', rv_ans: '{n} من {m} مُجاب', rv_all: 'عرض كل الإجابات', rv_less: 'إخفاء الإجابات', rv_edit: 'تعديل', rv_ph: 'الصور: {n}',
  reviewed: 'تمت المراجعة', mark_rev: 'تمت المراجعة', rev_by: 'راجعه {n} · {d}', review_ok: 'تم وضع علامة المراجعة', empty: '-', pct: '{n}% مكتمل',
} as const;
export type WKey = keyof typeof W;

/** The organisation's name on every report: chosen for you, never changed. */
export const ORG = 'الفلبين - مؤسسة الإنسانية الخيرية';
export const NUM = ['khutbah_count', 'khutbah_attendance', 'lesson_count', 'lesson_attendance', 'lecture_count', 'lecture_attendance', 'quran_students', 'translation_pages', 'social_beneficiaries', 'new_muslims'];
export const YN = ['quran_teaching', 'research_done', 'translation_done', 'social_done', 'media_activity', 'acknowledged'];
export const COUNTS = ['0', '1', '2', '3', '4', '5'];
export type Kind = 'month' | 'org' | 'country' | 'text' | 'count' | 'long' | 'num' | 'yn';
/** The questions: [label, kind, hint]. */
export const F: Record<string, [WKey, Kind, WKey?]> = {
  month: ['f_month', 'month'], org_name: ['f_org', 'org'], country: ['f_country', 'country'], teacher_name: ['f_teacher', 'text'],
  sponsorship_no: ['f_spons', 'text', 'f_spons_h'], khutbah_count: ['f_kh', 'count'], khutbah_titles: ['f_kh_t', 'long'], khutbah_attendance: ['f_kh_a', 'num'],
  lesson_count: ['f_ls', 'num', 'f_ls_h'], lesson_titles: ['f_ls_t', 'long'], lesson_attendance: ['f_ls_a', 'num'],
  lecture_count: ['f_lc', 'num', 'f_lc_h'], lecture_titles: ['f_lc_t', 'long'], lecture_attendance: ['f_lc_a', 'num'],
  quran_teaching: ['f_quran', 'yn'], quran_students: ['f_quran_n', 'num', 'f_quran_h'], research_done: ['f_res', 'yn'], research_titles: ['f_res_t', 'long'],
  translation_done: ['f_tr', 'yn', 'f_tr_h'], translation_titles: ['f_tr_t', 'long'], translation_pages: ['f_tr_p', 'num'],
  social_done: ['f_soc', 'yn'], social_beneficiaries: ['f_soc_n', 'num'], new_muslims: ['f_nm', 'num', 'f_nm_h'],
  media_activity: ['f_media', 'yn'], media_activities: ['f_media_t', 'long'], other_activities: ['f_other', 'long', 'f_none_h'],
  general_notes: ['f_notes', 'long', 'f_none_h'], acknowledged: ['f_ack', 'yn'],
};
export const ALL = ['month', 'org_name', 'country', 'teacher_name', 'sponsorship_no', 'khutbah_count', 'khutbah_titles', 'khutbah_attendance', 'lesson_count', 'lesson_titles', 'lesson_attendance',
  'lecture_count', 'lecture_titles', 'lecture_attendance', 'quran_teaching', 'quran_students', 'research_done', 'research_titles', 'translation_done', 'translation_titles', 'translation_pages',
  'social_done', 'social_beneficiaries', 'new_muslims', 'media_activity', 'media_activities', 'other_activities', 'general_notes', 'acknowledged'];
/** The form's parts, in its order; each question is a page of its own. */
export const SEC: [WKey, string[]][] = [
  ['s1', ['month', 'org_name', 'country', 'teacher_name', 'sponsorship_no']], ['s2', ['khutbah_count', 'khutbah_titles', 'khutbah_attendance']],
  ['s3', ['lesson_count', 'lesson_titles', 'lesson_attendance']], ['s4', ['lecture_count', 'lecture_titles', 'lecture_attendance']],
  ['s5', ['quran_teaching', 'quran_students', 'research_done', 'research_titles', 'translation_done', 'translation_titles', 'translation_pages']],
  ['s6', ['social_done', 'social_beneficiaries', 'new_muslims', 'media_activity', 'media_activities', 'other_activities']], ['s7', ['general_notes', 'acknowledged']],
];
/** A follow-up question is asked only when the question before it says there is something (the same rule as the server). */
export const ONLY: Record<string, [string, 'count' | 'yes']> = {
  khutbah_titles: ['khutbah_count', 'count'], khutbah_attendance: ['khutbah_count', 'count'], lesson_titles: ['lesson_count', 'count'], lesson_attendance: ['lesson_count', 'count'],
  lecture_titles: ['lecture_count', 'count'], lecture_attendance: ['lecture_count', 'count'], quran_students: ['quran_teaching', 'yes'], research_titles: ['research_done', 'yes'],
  translation_titles: ['translation_done', 'yes'], translation_pages: ['translation_done', 'yes'], social_beneficiaries: ['social_done', 'yes'], media_activities: ['media_activity', 'yes'],
};

export type Answers = Record<string, string | number | null | undefined>;
export interface Photo { id: number }
export interface LogLine { action: 'submitted' | 'reviewed' | 'fix' | string; by?: string; at?: string; changes?: Record<string, [unknown, unknown]> | null }
export interface Report {
  status: 'none' | 'draft' | 'submitted'; locked?: boolean; answers: Answers; photos?: Photo[]; log?: LogLine[];
  reviewed?: { by?: string; at?: string } | null; filled_by?: 'teacher' | 'supervisor' | null;
}
export interface Page { k: string; sec: WKey }

export const fmt = (s: string, o: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined ? String(o[k]) : m));
export const val = (v: Answers, k: string): string => (k === 'org_name' ? ORG : v[k] === null || v[k] === undefined ? '' : String(v[k]));
export function asked(v: Answers, k: string): boolean {
  const o = ONLY[k]; if (!o) return true;
  const x = val(v, o[0]);
  return o[1] === 'count' ? parseInt(x, 10) > 0 : x === W.yes;
}
/** The pages: one per question that is asked, then the photos and the check page. */
export function pages(v: Answers): Page[] {
  const out: Page[] = [];
  for (const [sec, keys] of SEC) for (const k of keys) if (asked(v, k)) out.push({ k, sec });
  out.push({ k: 'photos', sec: 's8' }, { k: 'review', sec: 's9' });
  return out;
}
export function monthNowKey(now = new Date()) { return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; }
/** 11/2026, as on the form. */
export const mlabel = (m: string) => { const [y, mo] = m.split('-'); return `${mo}/${y}`; };
/** The months of this year (MM/YYYY), the future ones shown but not chosen; the report's own month is kept in the list. */
export function monthOptions(cur: string | null, now = new Date()): { value: string; label: string; off: boolean }[] {
  const n = monthNowKey(now), y = n.slice(0, 4), out = [];
  for (let i = 1; i <= 12; i++) { const m = `${y}-${String(i).padStart(2, '0')}`; out.push({ value: m, label: mlabel(m), off: m > n }); }
  if (cur && !out.some((o) => o.value === cur)) out.unshift({ value: cur, label: mlabel(cur), off: false });
  return out;
}
export const statusTxt = (s?: string) => (s === 'submitted' ? W.st_sent : s === 'draft' ? W.st_draft : W.st_none);

/** The form's own checks, in Arabic, before anything is sent: [question, message]. Sending needs every asked question, «نعم» on the pledge and a photo. */
export function check(v: Answers, photos: number, submit: boolean): [string, string][] {
  const bad: [string, string][] = [];
  if (submit) {
    for (const k of ALL) { if (k === 'month' || !asked(v, k)) continue; if (val(v, k) === '') bad.push([k, NUM.includes(k) ? W.err_num0 : W.required]); }
    if (val(v, 'acknowledged') !== W.yes && !bad.some((b) => b[0] === 'acknowledged')) bad.push(['acknowledged', W.ack_need]);
    if (!photos) bad.push(['photos', W.ph_need]);
  }
  for (const k of NUM) { const x = val(v, k); if (x !== '' && !/^\d+$/.test(x)) bad.push([k, W.err_num]); }
  return bad;
}
/** What is sent: every question but the month, empty as null, numbers as numbers; sending adds submit. */
export function body(v: Answers, submit: boolean): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  for (const k of Object.keys(F)) {
    if (k === 'month') continue;
    const x = v[k];
    b[k] = x === null || x === undefined || x === '' ? null : NUM.includes(k) && /^\d+$/.test(String(x)) ? parseInt(String(x), 10) : x;
  }
  if (submit) b.submit = true;
  return b;
}
/** The review page: each part with how many of its questions are answered, and the photos. */
export function reviewRows(v: Answers, photos: number): { t: string; i: number; n: number; m: number; ph?: number }[] {
  const rows: { t: string; i: number; n: number; m: number; ph?: number }[] = [], by: Record<string, { t: string; i: number; n: number; m: number }> = {};
  pages(v).forEach((pg, i) => {
    if (pg.k === 'review') return;
    if (pg.k === 'photos') { rows.push({ t: W.f_photos, i, n: photos ? 1 : 0, m: 1, ph: photos }); return; }
    let r = by[pg.sec]; if (!r) { r = by[pg.sec] = { t: W[pg.sec], i, n: 0, m: 0 }; rows.push(r); }
    r.m++; if (val(v, pg.k) !== '') r.n++;
  });
  return rows;
}
/** The page of a question (for opening the first one with a problem). */
export function pageOf(v: Answers, k: string): number {
  const l = pages(v), i = l.findIndex((p) => p.k === k);
  return i >= 0 ? i : 0;
}
