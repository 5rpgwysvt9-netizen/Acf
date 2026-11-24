export type EduType = 'text' | 'long' | 'date' | 'tel' | 'email' | 'sel';
export interface EduField { k: string; key: string; t: EduType; sel?: string; dyn?: 'institutions' | 'curricula'; dir?: 'rtl' | 'ltr'; edit?: boolean }
const f = (k: string, key: string, t: EduType = 'text', x: Partial<EduField> = {}): EduField => ({ k, key, t, ...x });

/** The Education field lists (port of edu-kit.js): the same lists draw the profile rows and the add form. `key` is the text key of the label. */
export const SCHEMA: Record<'teacher' | 'assign' | 'institution' | 'curriculum', EduField[]> = {
  teacher: [
    f('name_en', 'f_name_en'), f('name_ar', 'f_name_ar', 'text', { dir: 'rtl' }), f('gender', 'f_gender', 'sel', { sel: 'gender' }), f('phone', 'f_phone', 'tel'), f('email', 'f_email', 'email', { dir: 'ltr' }), f('city', 'f_city'),
    f('qualification', 'f_qual'), f('specialization', 'f_spec'), f('hired_on', 'f_hired', 'date'), f('status', 'f_status', 'sel', { sel: 'tstatus', edit: true }), f('notes', 'f_notes', 'long'),
  ],
  assign: [f('institution_id', 'f_inst', 'sel', { dyn: 'institutions' }), f('curriculum_id', 'f_curr', 'sel', { dyn: 'curricula' })],
  institution: [
    f('kind', 'f_kind', 'sel', { sel: 'kind' }), f('partnership', 'f_part', 'sel', { sel: 'part' }), f('name_en', 'f_name_en'), f('name_ar', 'f_name_ar', 'text', { dir: 'rtl' }), f('city', 'f_city'), f('address', 'f_addr'),
    f('contact_name', 'f_contact'), f('phone', 'f_phone', 'tel'), f('since', 'f_since', 'date'), f('status', 'f_status', 'sel', { sel: 'istatus', edit: true }), f('notes', 'f_notes', 'long'),
  ],
  curriculum: [f('title_en', 'f_title_en'), f('title_ar', 'f_title_ar', 'text', { dir: 'rtl' }), f('source', 'f_source'), f('level', 'f_level'), f('description', 'f_desc', 'long'), f('status', 'f_status', 'sel', { sel: 'cstatus', edit: true })],
};

/** Choices for the select fields: [value, text key]. */
export const SEL: Record<string, [string, string][]> = {
  gender: [['m', 'f_male'], ['f', 'f_female']],
  tstatus: [['active', 's_active'], ['inactive', 's_inactive']],
  istatus: [['active', 's_active'], ['ended', 's_ended']],
  cstatus: [['active', 's_active'], ['archived', 's_archived']],
  kind: [['madrasa', 'f_madrasa'], ['markaz', 'f_markaz']],
  part: [['own', 'f_own'], ['partner', 'f_partner']],
};

/** What the add form asks, step by step, for each kind. */
export const NEW_STEPS: Record<'teacher' | 'institution' | 'curriculum', [string, string[]][]> = {
  teacher: [['nw_s_basic', ['name_en', 'name_ar', 'gender', 'phone', 'email']], ['nw_s_work', ['city', 'qualification', 'specialization', 'hired_on']], ['nw_s_assign', ['institution_id', 'curriculum_id']]],
  institution: [['nw_s_place', ['kind', 'partnership', 'name_en', 'name_ar']], ['nw_s_contact', ['city', 'address', 'contact_name', 'phone', 'since']]],
  curriculum: [['nw_s_basic', ['title_en', 'title_ar', 'source', 'level', 'description']]],
};

export const fieldOf = (list: EduField[], k: string) => list.find((x) => x.k === k);

export interface Dyn { institutions: { id: number; name_en: string; name_ar?: string | null }[]; curricula: { id: number; name_en: string; name_ar?: string | null }[] }

/** Options of one field as [value, label]; `label(key)` turns a text key into text. */
export function optionsOf(d: EduField, dyn: Dyn, label: (key: string) => string, none: string, lang: string): [string, string][] {
  if (d.dyn) return [['', none], ...dyn[d.dyn].map((x): [string, string] => [String(x.id), lang === 'ar' && x.name_ar ? x.name_ar : x.name_en])];
  return (SEL[d.sel ?? ''] ?? []).map(([v, k]) => [v, label(k)]);
}

/** What a field is sent as: empty becomes null; ids become numbers. */
export function readValue(d: EduField, raw: string): string | number | null {
  const v = raw.trim();
  if (v === '') return null;
  return d.t === 'sel' && d.dyn ? parseInt(v, 10) : v;
}

/** The body of the add form for a teacher/institution/curriculum, plus contract and units. Returns an error key when the name is missing. */
export function newBody(kind: 'teacher' | 'institution' | 'curriculum', values: Record<string, string>, extra: { start?: string; months?: string; salary?: string; units?: string }, canSalary: boolean, today: string): { body: Record<string, unknown> } | { error: string } {
  const all = [...SCHEMA[kind], ...(kind === 'teacher' ? SCHEMA.assign : [])];
  const body: Record<string, unknown> = {};
  for (const d of all) { const v = readValue(d, values[d.k] ?? ''); if (v !== null && NEW_STEPS[kind].some(([, ks]) => ks.includes(d.k))) body[d.k] = v; }
  if (!body.name_en && !body.title_en) return { error: kind === 'curriculum' ? 'title_en' : 'name_en' };
  if (kind === 'teacher') {
    const s = (extra.start ?? '').trim(); const m = parseInt(extra.months ?? '', 10); const sl = (extra.salary ?? '').trim();
    if (s || (canSalary && sl !== '')) {
      body.start_date = s || today;
      if (m) body.months = m;
      if (canSalary && sl !== '') body.monthly_salary = Number(sl);
    }
  }
  if (kind === 'curriculum') { const u = (extra.units ?? '').split('\n').map((x) => x.trim()).filter(Boolean); if (u.length) body.units = u; }
  return { body };
}
