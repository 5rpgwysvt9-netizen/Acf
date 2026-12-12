import { filterChildren, type ChildRow } from '../src/features/orphans/form';
import { applyFilters, removeFilter, toggleValue, type FilterDef } from '../src/ui/filters';
import { cleanOrphanNumber, cleanTeacherNumber } from '../src/features/orphans/number';
import { applyBrand, cleanBrand } from '../src/ui/brand';
import { SORTS, sortRows } from '../src/ui/sorting';
import { cardSkin, color, skin } from '../src/ui/theme';
import { curve } from '../src/ui/LineCard';

afterEach(() => applyBrand(null));

describe('the orphan number (raqm)', () => {
  it('ACF-150264, @150264 and " 150 264 " are the same number; letters or fewer than 3 digits are not', () => {
    for (const v of ['150264', 'ACF-150264', 'acf-150264', '@150264', ' 150 264 ', 'ACF-١٥٠٢٦٤']) expect(cleanOrphanNumber(v)).toBe('150264');
    expect(cleanOrphanNumber('12')).toBe('');
    expect(cleanOrphanNumber('15a264')).toBe('');
    expect(cleanOrphanNumber('')).toBe('');
  });
  it('search finds an orphan by 150264 or ACF-150264, and shows none for an empty ref', () => {
    const rows: ChildRow[] = [{ id: 1, ref: 'ACF-150264', external_no: '150264', name_en: 'Fatima' }, { id: 2, ref: null, external_no: null, name_en: 'Omar' }];
    expect(filterChildren(rows, '150264', 'all', 'ref', 'en').map((c) => c.id)).toEqual([1]);
    expect(filterChildren(rows, 'ACF-150264', 'all', 'ref', 'en').map((c) => c.id)).toEqual([1]);
    expect(filterChildren(rows, 'null', 'all', 'ref', 'en')).toEqual([]);   // a missing number is never the text "null"
  });
});

describe('teacher number (UPDATE-146)', () => {
  it('KFT-, ALM- and MAT- in front are dropped; digits only, 3 to 30', () => {
    for (const v of ['2585', 'KFT-2585', 'alm2585', 'MAT-2585', ' 2 585 ']) expect(cleanTeacherNumber(v)).toBe('2585');
    expect(cleanTeacherNumber('25')).toBe('');
    expect(cleanTeacherNumber('25a5')).toBe('');
  });
});

describe('sort menu', () => {
  const rows = [
    { id: 1, n: 'Zaid', a: 'زيد', num: '300', st: 'ended', sp: 'Beta', up: '2026-01-02' },
    { id: 2, n: 'Amina', a: 'أمينة', num: '100', st: 'active', sp: null, up: null },
    { id: 3, n: 'Bilal', a: 'بلال', num: null, st: 'pending', sp: 'Alpha', up: '2026-03-01' },
    { id: 4, n: 'Amir', a: 'أمير', num: '200', st: 'active', sp: 'alpha', up: '2026-02-01' },
  ];
  const get = (r: (typeof rows)[number]) => ({ id: r.id, name_en: r.n, name_ar: r.a, number: r.num, status: r.st, sponsor: r.sp, updated: r.up });
  const ids = (k: Parameters<typeof sortRows>[1]) => sortRows(rows, k, get, ['active', 'pending', 'ended']).map((r) => r.id);
  it('every choice orders as the website does, empty values last in both directions', () => {
    expect(ids('default')).toEqual([1, 2, 3, 4]);
    expect(ids('newest')).toEqual([4, 3, 2, 1]);
    expect(ids('oldest')).toEqual([1, 2, 3, 4]);
    expect(ids('name_az')).toEqual([2, 4, 3, 1]);
    expect(ids('name_za')).toEqual([1, 3, 4, 2]);
    expect(ids('number')).toEqual([2, 4, 1, 3]);     // numeric: 100, 200, 300, then the empty one
    expect(ids('status')).toEqual([2, 4, 3, 1]);
    expect(ids('sponsor')).toEqual([3, 4, 1, 2]);
    expect(ids('updated')).toEqual([3, 4, 1, 2]);    // newest date first, the empty one last
  });
  it('Arabic names sort without vowel marks and with one kind of alef', () => {
    const names = [{ id: 1, a: 'إبراهيم' }, { id: 2, a: 'آدم' }, { id: 3, a: 'أحمد' }];
    expect(sortRows(names, 'name_az', (r) => ({ name_ar: r.a })).map((r) => r.id)).toEqual([1, 3, 2]);
  });
  it('filters as on the website: pick values, any of them matches, an empty filter keeps everyone, remove turns it off', () => {
    const rows: ChildRow[] = [
      { id: 1, ref: 'ACF-1', name_en: 'Aisha Demo', pay_type: 'cash', status: 'active' },
      { id: 2, ref: 'ACF-2', name_en: 'Bilal Demo', pay_type: 'bank', bank_verified: true, status: 'active' },
      { id: 3, ref: 'ACF-3', name_en: 'Carim Demo', pay_type: '', status: 'pending' },
      { id: 4, ref: 'ACF-4', name_en: 'Dalia Demo', pay_type: 'bank', bank_verified: false, status: 'pending' },
    ];
    const defs: FilterDef<ChildRow>[] = [
      { id: 'status', label: 'Status', icon: 'pulse', get: (c) => c.status || 'active', options: [] },
      { id: 'pay', label: 'Payment', icon: 'wallet', get: (c) => c.pay_type || '', options: [] },
      { id: 'ver', label: 'Bank account', group: 'Payment', icon: 'shield', get: (c) => (c.pay_type === 'bank' ? (c.bank_verified ? 'y' : 'n') : ''), options: [] },
    ];
    const ids = (st: Record<string, string[]>) => applyFilters(rows, defs, st).map((r) => r.id);
    expect(ids({})).toEqual([1, 2, 3, 4]);
    expect(ids({ pay: ['bank'] })).toEqual([2, 4]);
    expect(ids({ pay: ['cash'] })).toEqual([1]);
    expect(ids({ pay: ['bank', 'cash'] })).toEqual([1, 2, 4]);
    expect(ids({ pay: [] })).toEqual([1, 2, 3, 4]);                        // "any"
    expect(ids({ pay: ['bank'], status: ['pending'] })).toEqual([4]);      // filters combine
    expect(ids({ ver: ['n'] })).toEqual([4]);
    expect(ids({ ver: ['y'] })).toEqual([2]);
    let st = toggleValue({}, 'pay', 'bank'); expect(st).toEqual({ pay: ['bank'] });
    st = toggleValue(st, 'pay', 'cash'); expect(st.pay).toEqual(['bank', 'cash']);
    st = toggleValue(st, 'pay', 'bank'); expect(st.pay).toEqual(['cash']);
    expect(removeFilter(st, 'pay')).toEqual({});
    expect(filterChildren(rows, 'bilal', 'all', 'ref', 'en').map((r) => r.id)).toEqual([2]);   // search still works with them
  });
  it('each list offers only what it can answer', () => {
    expect(SORTS.teachers).not.toContain('age_young');
    expect(SORTS.files).toEqual(['newest', 'oldest', 'name_az', 'name_za', 'updated']);
    expect(SORTS.orphans).toContain('sponsor');
  });
});

describe('card style from branding', () => {
  it('white cards on a light grey page, but outlines stay with high contrast', () => {
    applyBrand(cleanBrand({ cards: 'white' }));
    expect(skin.white).toBe(true);
    expect(color.bg).toBe('#f4f4f5');
    expect(cardSkin().borderWidth).toBe(0);
    applyBrand(null);
    expect(color.bg).toBe('#ffffff');
    expect(cardSkin().borderWidth).toBe(1);
  });
});

describe('attendance line', () => {
  it('the curve never dips below the zero line', () => {
    const pts: [number, number][] = [[0, 100], [50, 100], [100, 40], [150, 100], [200, 100]];   // y grows downwards; 100 is zero
    const d = curve(pts, 100);
    const ys = [...d.matchAll(/[,\s](\d+(?:\.\d+)?)(?=[\s,]|$)/g)].map((m) => Number(m[1]));
    expect(ys.every((y) => y <= 200)).toBe(true);
    for (const m of d.matchAll(/C([\d.]+),([\d.]+) ([\d.]+),([\d.]+) /g)) { expect(Number(m[2])).toBeLessThanOrEqual(100); expect(Number(m[4])).toBeLessThanOrEqual(100); }
  });
});
