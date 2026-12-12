import raw from './schema.json';
import { t } from '../../i18n';

export type FieldType = 'text' | 'long' | 'date' | 'num' | 'dec' | 'tel' | 'sel';
export interface Field { k: string; en: string; ar: string; t: FieldType; req?: number; staff?: number; dir?: 'ltr' | 'rtl'; max?: number; o?: [string, string, string][] }
export interface Group { id: string; en: string; ar: string; staff?: number; note?: { en: string; ar: string }; fields: Field[] }

/** Every piece of information kept about an orphan (copied from the PWA's orphan-schema.js; keys match the backend's orphan_fields.php). */
export const GROUPS = raw.groups as Group[];
export const STATUSES = raw.status as [string, string, string][];

export type Values = Record<string, string>;

export const fieldLabel = (f: Field | Group, lang: string) => (lang === 'ar' ? f.ar : f.en);
export const optionLabel = (o: [string, string, string], lang: string) => (lang === 'ar' ? o[2] : o[1]);

/** Details from the server (numbers, nulls) to the strings the form edits. */
export function valuesFrom(details: Record<string, unknown> | undefined): Values {
  const out: Values = {};
  for (const g of GROUPS) for (const f of g.fields) {
    const v = details?.[f.k];
    out[f.k] = v === null || v === undefined ? '' : String(v);
  }
  return out;
}

export type BodyResult = { body: Record<string, unknown> } | { error: { field: string; message: string } };

/**
 * The request body for POST children (create) or PATCH children/{id} (edit). Port of readBody in the PWA's orphan.js:
 * guardian_* fields go under `guardian`, bank_* under `bank` (all three or none), empty fields are left out on create and sent as null on edit.
 */
export function buildBody(values: Values, edit: boolean, status?: string): BodyResult {
  const v = (k: string) => (values[k] ?? '').trim();
  if (!v('child_first_en') && !v('child_first_ar')) return { error: { field: 'child_first_en', message: t('required') } };
  const body: Record<string, unknown> = {};
  const guardian: Record<string, unknown> = {};
  const bank: Record<string, unknown> = {};
  for (const g of GROUPS) for (const f of g.fields) {
    const raw = v(f.k);
    const val = raw === '' ? null : f.t === 'num' ? parseInt(raw, 10) : f.t === 'dec' ? Number(raw) : raw;
    if (f.k.startsWith('guardian_')) { if (val !== null) guardian[f.k.slice(9)] = val; continue; }
    if (f.k.startsWith('bank_')) { if (val !== null) bank[f.k === 'bank_name' ? 'bank_name' : f.k.slice(5)] = val; continue; }
    if (edit) body[f.k] = val; else if (val !== null) body[f.k] = val;
  }
  if (edit && status) body.status = status;
  if (Object.keys(guardian).length) body.guardian = guardian;
  const filled = ['holder', 'bank_name', 'last4'].filter((k) => bank[k]).length;
  if (filled && filled < 3) return { error: { field: 'bank_holder', message: t('bank_all_or_none') } };
  if (filled === 3) body.bank = bank;
  if (!edit) body.pay_type = filled === 3 ? 'bank' : 'cash';
  return { body };
}

/**
 * The request body for saving ONE field on the profile (PATCH children/{id}): only that field is sent, so the rest of the profile is never touched.
 * A guardian answer is saved with the other two guardian answers (the server takes the guardian as a whole); a cleared field is sent as null.
 */
export function fieldBody(f: Field, draft: string, details: Record<string, unknown>): BodyResult {
  const raw = draft.trim();
  if (f.k.startsWith('guardian_')) {
    const gd: Record<string, unknown> = { name: details.guardian_name, relation: details.guardian_relation, phone: details.guardian_phone };
    gd[f.k.slice(9)] = raw;
    if (!gd.name) { if (f.k === 'guardian_name') return { error: { field: f.k, message: t('required') } }; gd.name = '-'; }
    for (const k of Object.keys(gd)) if (gd[k] === undefined || gd[k] === null || gd[k] === '') delete gd[k];
    return { body: { guardian: gd } };
  }
  if (f.k === 'child_first_en' || f.k === 'child_first_ar') {   // a record always keeps a first name, in one language at least
    const other = String((f.k === 'child_first_en' ? details.child_first_ar : details.child_first_en) ?? '').trim();
    if (!raw && !other) return { error: { field: f.k, message: t('required') } };
  }
  const val = raw === '' ? null : f.t === 'num' ? parseInt(raw, 10) : f.t === 'dec' ? Number(raw) : raw;
  if (typeof val === 'number' && Number.isNaN(val)) return { error: { field: f.k, message: t('required') } };
  return { body: { [f.k]: val } };
}

/** Server validation errors ("bank.holder", "guardian.phone") to form field keys, with the first message of each. */
export function mapErrors(errors: Record<string, string[]> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, msgs] of Object.entries(errors ?? {})) {
    const key = k.startsWith('guardian.') ? `guardian_${k.slice(9)}` : k === 'bank.last4' ? 'bank_last4' : k === 'bank.holder' ? 'bank_holder' : k === 'bank.bank_name' ? 'bank_name' : k;
    if (msgs?.[0]) out[key] = msgs[0];
  }
  return out;
}

/** Index of the first step (group) holding one of the failed fields, or -1. */
export function firstStepWith(keys: string[]): number {
  return GROUPS.findIndex((g) => g.fields.some((f) => keys.includes(f.k)));
}

/** "Yusef Idris Salim Karim": the full name joined from the four name parts. */
export function fullName(values: Values, who: 'child' | 'mother' | 'resp', lang: 'ar' | 'en'): string {
  return ['first', 'father', 'grand', 'family'].map((p) => values[`${who}_${p}_${lang}`] || '').join(' ').replace(/\s+/g, ' ').trim();
}

/** Arabic and English compared loosely: no vowel marks, one kind of alef/ya/ta marbuta, Arabic digits as 0-9 (port of nrm in people.js). */
export function normalize(x: unknown): string {
  return String(x ?? '').toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '').replace(/[آأإٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\s+/g, ' ').trim();
}

export interface ChildRow { id: number; ref: string | null; external_no?: string | null; name_en?: string | null; name_ar?: string | null; guardian?: string | null; account?: string | null; status?: string; sponsor?: string | null; updated_at?: string | null; age?: number | null; birth_date?: string | null; photo?: number | string | null; pay_type?: string | null; _pending?: boolean; is_sample?: boolean }
export type SortKey = 'ref' | 'name' | 'new' | 'no';

/** Search every word in any order, filter by status, sort. Runs on the phone over the full saved list, so it works offline. */
export type PayFilter = 'all' | 'bank' | 'cash' | 'none';
/** The payment way of an orphan: bank, cash, or none while it has not been chosen. */
export const payOf = (c: ChildRow): 'bank' | 'cash' | 'none' => (c.pay_type === 'bank' ? 'bank' : c.pay_type === 'cash' ? 'cash' : 'none');
export function filterChildren(rows: ChildRow[], q: string, tab: string, sort: SortKey, lang: string, pay: PayFilter = 'all'): ChildRow[] {
  const words = normalize(q).split(' ').filter(Boolean).map((w) => w.replace(/^acf-?(?=\d)/, ''));   // ACF-150264 and 150264 find the same orphan
  const list = rows.filter((c) => {
    if (tab !== 'all' && (c.status || 'active') !== tab) return false;
    if (pay !== 'all' && payOf(c) !== pay) return false;
    if (!words.length) return true;
    const hay = normalize(`${c.name_en || ''} ${c.name_ar || ''} ${c.ref ?? ''} ${c.external_no || ''} ${c.guardian || ''} ${c.account || ''}`);
    return words.every((w) => hay.includes(w));
  });
  const name = (c: ChildRow) => (lang === 'ar' && c.name_ar ? c.name_ar : c.name_en || c.name_ar || '');
  if (sort === 'name') list.sort((a, b) => name(a).localeCompare(name(b), lang === 'ar' ? 'ar' : 'en'));
  else if (sort === 'new') list.sort((a, b) => (b.id > 0 ? b.id : 1e12) - (a.id > 0 ? a.id : 1e12));
  else if (sort === 'no') list.sort((a, b) => (parseInt(a.external_no ?? '', 10) || 1e12) - (parseInt(b.external_no ?? '', 10) || 1e12));
  return list;
}

/** A saved value as text for a profile row: dates, options and amounts as people read them. */
export function displayValue(f: Field, val: unknown, lang: string): string {
  if (val === null || val === undefined || val === '') return '-';
  const s = String(val);
  if (f.t === 'sel') { const o = f.o?.find((x) => x[0] === s); return o ? optionLabel(o, lang) : s; }
  if (f.t === 'date') { const d = new Date(`${s}T00:00:00`); return isNaN(d.getTime()) ? s : d.toLocaleDateString(lang === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  if (f.k === 'bank_last4') return `•••• ${s}`;
  if (f.t === 'dec') return Number(s).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return s;
}
