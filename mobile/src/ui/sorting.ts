import { normalize } from '../features/orphans/form';

/** The sort choices of the website's "Sort by" menu (UPDATE-134) and the text of each. */
export type SortKey = 'default' | 'newest' | 'oldest' | 'name_az' | 'name_za' | 'age_young' | 'age_old' | 'number' | 'status' | 'sponsor' | 'updated' | 'pay_bank' | 'pay_cash';
export const SORT_TEXT: Record<SortKey, string> = {
  default: 'sort_default', newest: 'sort_newest', oldest: 'sort_oldest', name_az: 'sort_name_az', name_za: 'sort_name_za', age_young: 'sort_age_young', age_old: 'sort_age_old',
  number: 'sort_number', status: 'sort_status', sponsor: 'sort_sponsor', updated: 'sort_updated', pay_bank: 'sort_pay_bank', pay_cash: 'sort_pay_cash',
};
/** Which choices each list can answer. */
export const SORTS: Record<'orphans' | 'teachers' | 'applications' | 'families' | 'files' | 'updates', SortKey[]> = {
  orphans: ['newest', 'oldest', 'name_az', 'name_za', 'age_young', 'age_old', 'number', 'status', 'sponsor', 'updated', 'pay_bank', 'pay_cash'],
  teachers: ['newest', 'oldest', 'name_az', 'name_za', 'number', 'status', 'sponsor'],
  applications: ['newest', 'oldest', 'name_az', 'name_za', 'age_young', 'age_old', 'status', 'updated'],
  families: ['newest', 'oldest', 'name_az', 'name_za', 'age_young', 'age_old', 'number', 'status'],
  files: ['newest', 'oldest', 'name_az', 'name_za', 'updated'],
  updates: ['newest', 'oldest', 'name_az', 'name_za', 'number', 'updated', 'status'],
};

/** What a list tells the sorter about each row. Anything it cannot answer is left out. */
export interface SortFields { id?: number | null; name_en?: string | null; name_ar?: string | null; age?: number | null; birth?: string | null; number?: string | number | null; status?: string | null; sponsor?: string | null; updated?: string | null; pay?: string | null }

const empty = (v: unknown) => v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));

/**
 * Sorts rows already on the phone (so it works offline). Empty values go last in both directions. Names are compared without vowel marks, with one kind of
 * alef, ya and ta marbuta, and Arabic digits as 0-9 (English name first, then Arabic). `order` lists the statuses in their order.
 */
export function sortRows<T>(rows: T[], key: SortKey, get: (r: T) => SortFields, order: string[] = []): T[] {
  if (key === 'default') return rows;
  const list = rows.map((r, i) => ({ r, i, f: get(r) }));
  const text = (s: string | null | undefined) => normalize(s ?? '');
  const num = (v: string | number | null | undefined) => (empty(v) ? null : parseInt(String(v).replace(/\D/g, ''), 10) || null);
  const time = (v: string | null | undefined) => (empty(v) ? null : Date.parse(String(v)) || null);
  const age = (f: SortFields) => (!empty(f.age) ? Number(f.age) : !empty(f.birth) && Date.parse(String(f.birth)) ? (Date.now() - Date.parse(String(f.birth))) / 31557600000 : null);
  const stat = (v: string | null | undefined) => { if (empty(v)) return null; const i = order.indexOf(String(v)); return i < 0 ? order.length : i; };
  const cmp = (a: number | string | null, b: number | string | null, dir: 1 | -1): number => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;      // empty last, whatever the direction
    if (b === null) return -1;
    if (typeof a === 'string' || typeof b === 'string') return dir * String(a).localeCompare(String(b), 'en');
    return dir * (a - b);
  };
  const nameKey = (f: SortFields): string | null => { const e = text(f.name_en), a = text(f.name_ar); return e || a ? `${e || '~'}|${a}` : null; };
  const pick: Record<Exclude<SortKey, 'default'>, [(f: SortFields) => number | string | null, 1 | -1]> = {
    newest: [(f) => f.id ?? null, -1], oldest: [(f) => f.id ?? null, 1],
    name_az: [nameKey, 1], name_za: [nameKey, -1],
    age_young: [age, 1], age_old: [age, -1],
    number: [(f) => num(f.number), 1], status: [(f) => stat(f.status), 1], sponsor: [(f) => { const s = text(f.sponsor); return s || null; }, 1], updated: [(f) => time(f.updated), -1],
    pay_bank: [(f) => (f.pay === 'bank' ? 0 : f.pay === 'cash' ? 1 : null), 1], pay_cash: [(f) => (f.pay === 'cash' ? 0 : f.pay === 'bank' ? 1 : null), 1],
  };
  const [val, dir] = pick[key];
  return list.sort((x, y) => cmp(val(x.f), val(y.f), dir) || x.i - y.i).map((x) => x.r);
}
