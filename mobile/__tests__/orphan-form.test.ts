import { buildBody, displayValue, filterChildren, firstStepWith, fullName, GROUPS, mapErrors, normalize, valuesFrom, type ChildRow } from '../src/features/orphans/form';
import { crop34Rect, resizeFor } from '../src/features/orphans/photo';

const blank = () => valuesFrom(undefined);

describe('schema', () => {
  it('has the six groups of the Dar Al Ber form', () => expect(GROUPS.map((g) => g.id)).toEqual(['basic', 'family', 'responsible', 'more', 'bank', 'notes']));
});

describe('buildBody (port of readBody)', () => {
  it('needs a first name in Arabic or English', () => {
    expect(buildBody(blank(), false)).toMatchObject({ error: { field: 'child_first_en' } });
    expect('body' in buildBody({ ...blank(), child_first_ar: 'سامي' }, false)).toBe(true);
  });
  it('create: leaves empty fields out, numbers as numbers, cash when no bank', () => {
    const r = buildBody({ ...blank(), child_first_en: 'Sami', gender: 'm', brothers: '2', mother_salary: '150.5' }, false) as { body: any };
    expect(r.body).toEqual({ child_first_en: 'Sami', gender: 'm', brothers: 2, mother_salary: 150.5, pay_type: 'cash' });
  });
  it('edit: empty fields are sent as null so they can be cleared, and the status goes along', () => {
    const r = buildBody({ ...blank(), child_first_en: 'Sami' }, true, 'ended') as { body: any };
    expect(r.body.city).toBeNull();
    expect(r.body.status).toBe('ended');
    expect(r.body.pay_type).toBeUndefined();
  });
  it('guardian phone goes under guardian', () => {
    const r = buildBody({ ...blank(), child_first_en: 'A', guardian_phone: '+63 900 1' }, false) as { body: any };
    expect(r.body.guardian).toEqual({ phone: '+63 900 1' });
    expect(r.body.guardian_phone).toBeUndefined();
  });
  it('bank: all three or none, then pay_type is bank', () => {
    const some = buildBody({ ...blank(), child_first_en: 'A', bank_holder: 'X' }, false);
    expect(some).toMatchObject({ error: { field: 'bank_holder' } });
    const all = buildBody({ ...blank(), child_first_en: 'A', bank_holder: 'X', bank_name: 'AUB', bank_last4: '1234' }, false) as { body: any };
    expect(all.body.bank).toEqual({ holder: 'X', bank_name: 'AUB', last4: '1234' });
    expect(all.body.pay_type).toBe('bank');
    expect(all.body.bank_holder).toBeUndefined();
  });
});

describe('server errors', () => {
  it('maps nested keys to form fields and finds the step to show', () => {
    const m = mapErrors({ 'guardian.phone': ['Bad phone.'], 'bank.last4': ['4 digits.'], birth_date: ['Required'] });
    expect(m).toEqual({ guardian_phone: 'Bad phone.', bank_last4: '4 digits.', birth_date: 'Required' });
    expect(firstStepWith(Object.keys(m))).toBe(0);                       // birth_date is on the first step
    expect(firstStepWith(['bank_last4'])).toBe(GROUPS.findIndex((g) => g.id === 'bank'));
    expect(firstStepWith(['nope'])).toBe(-1);
  });
});

describe('names, values, search', () => {
  it('joins the four name parts', () => expect(fullName({ ...blank(), child_first_en: 'Yusef', child_father_en: 'Idris', child_family_en: 'Karim' }, 'child', 'en')).toBe('Yusef Idris Karim'));
  it('shows options, dates and bank digits as people read them', () => {
    const f = (k: string) => GROUPS.flatMap((g) => g.fields).find((x) => x.k === k)!;
    expect(displayValue(f('gender'), 'f', 'en')).toBe('Female');
    expect(displayValue(f('gender'), 'f', 'ar')).toBe('أنثى');
    expect(displayValue(f('birth_date'), '2014-01-10', 'en')).toBe('10 January 2014');
    expect(displayValue(f('bank_last4'), '1137', 'en')).toBe('•••• 1137');
    expect(displayValue(f('city'), null, 'en')).toBe('-');
  });
  const rows: ChildRow[] = [
    { id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', name_ar: 'أمينة حسن', guardian: 'Hassan Ibrahim', status: 'active', external_no: '12' },
    { id: 2, ref: 'ACF-0002', name_en: 'Yusuf Ali', name_ar: 'يوسف علي', status: 'pending', external_no: '3' },
    { id: -5, ref: '…', name_en: 'Zed', status: 'pending', _pending: true },
  ];
  it('Arabic is compared loosely (alef forms, ta marbuta, vowel marks, digits)', () => {
    expect(normalize('أَمينَة ١٢')).toBe(normalize('اminة 12'.replace('min', 'مين')));
    expect(filterChildren(rows, 'امينه', 'all', 'ref', 'ar').map((c) => c.id)).toEqual([1]);
  });
  it('every word matches, in any order, over name, ref, guardian, number', () => {
    expect(filterChildren(rows, 'hassan amina', 'all', 'ref', 'en').map((c) => c.id)).toEqual([1]);
    expect(filterChildren(rows, 'acf-0002', 'all', 'ref', 'en').map((c) => c.id)).toEqual([2]);
    expect(filterChildren(rows, 'ibrahim', 'all', 'ref', 'en').map((c) => c.id)).toEqual([1]);
  });
  it('filters by status and sorts; orphans waiting to send sort as newest', () => {
    expect(filterChildren(rows, '', 'pending', 'ref', 'en').map((c) => c.id)).toEqual([2, -5]);
    expect(filterChildren(rows, '', 'all', 'name', 'en').map((c) => c.id)).toEqual([1, 2, -5]);
    expect(filterChildren(rows, '', 'all', 'new', 'en')[0].id).toBe(-5);
    expect(filterChildren(rows, '', 'all', 'no', 'en').map((c) => c.id)).toEqual([2, 1, -5]);
  });
});

describe('photo 3:4', () => {
  const ratio = (r: { width: number; height: number }) => r.width / r.height;
  it('a wide photo is cut at the sides, centred', () => {
    const r = crop34Rect(4000, 3000);
    expect(r).toEqual({ originX: 875, originY: 0, width: 2250, height: 3000 });
    expect(ratio(r)).toBeCloseTo(0.75, 3);
  });
  it('a tall photo is cut at the bottom: the top (the face) stays', () => {
    const r = crop34Rect(3000, 6000);
    expect(r).toEqual({ originX: 0, originY: 0, width: 3000, height: 4000 });
  });
  it('an exact 3:4 photo is kept whole', () => expect(crop34Rect(1500, 2000)).toEqual({ originX: 0, originY: 0, width: 1500, height: 2000 }));
  it('is always within the server tolerance of 3 %', () => {
    for (const [w, h] of [[1000, 1000], [1234, 4321], [4032, 3024], [999, 1001]]) expect(Math.abs(ratio(crop34Rect(w, h)) / 0.75 - 1)).toBeLessThan(0.03);
  });
  it('shrinks to 1600 px on the long side, never enlarges', () => {
    expect(resizeFor(2250, 3000)).toEqual({ width: 1200 });
    expect(resizeFor(900, 1200)).toBeNull();
  });
});
