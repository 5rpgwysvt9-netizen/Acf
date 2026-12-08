import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { NEW_STEPS, newBody, optionsOf, readValue, SCHEMA } from '../src/features/education/fields';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { EducationScreen } from '../src/features/education/EducationScreen';   // eslint-disable-line import/first
import { EduNewScreen } from '../src/features/education/EduNewScreen';   // eslint-disable-line import/first
import { TeacherScreen } from '../src/features/education/TeacherScreen';   // eslint-disable-line import/first

describe('education fields', () => {
  it('empty is null, ids are numbers', () => {
    expect(readValue(SCHEMA.assign[0], '')).toBeNull();
    expect(readValue(SCHEMA.assign[0], ' 7 ')).toBe(7);
    expect(readValue(SCHEMA.teacher[0], ' Sami ')).toBe('Sami');
  });
  it('options: fixed lists and the institutions we have', () => {
    const dyn = { institutions: [{ id: 3, name_en: 'Madrasa Molave', name_ar: 'مدرسة' }], curricula: [] };
    expect(optionsOf(SCHEMA.teacher[2], dyn, (k) => k, '-', 'en')).toEqual([['m', 'f_male'], ['f', 'f_female']]);
    expect(optionsOf(SCHEMA.assign[0], dyn, (k) => k, 'None', 'ar')).toEqual([['', 'None'], ['3', 'مدرسة']]);
  });
  it('teacher body: first contract only when a start or a salary is given', () => {
    const v = { name_en: 'Amina', gender: 'f', phone: '' };
    expect(newBody('teacher', v, { months: '6' }, true, '2026-11-24')).toEqual({ body: { name_en: 'Amina', gender: 'f' } });
    expect(newBody('teacher', v, { salary: '9500', months: '12' }, true, '2026-11-24')).toEqual({ body: { name_en: 'Amina', gender: 'f', start_date: '2026-11-24', months: 12, monthly_salary: 9500 } });
    expect(newBody('teacher', v, { salary: '9500', months: '12' }, false, '2026-11-24')).toEqual({ body: { name_en: 'Amina', gender: 'f' } });   // no salary right: never sent
    expect(newBody('teacher', v, { start: '2026-12-01' }, false, 'x')).toMatchObject({ body: { start_date: '2026-12-01' } });
  });
  it('curriculum body: units one per line; a name is required', () => {
    expect(newBody('curriculum', { title_en: 'Quran', source: 'Dar Al Ber' }, { units: 'Fatiha\n\n  An-Nas ' }, false, 'x')).toEqual({ body: { title_en: 'Quran', source: 'Dar Al Ber', units: ['Fatiha', 'An-Nas'] } });
    expect(newBody('curriculum', { source: 'x' }, {}, false, 'x')).toEqual({ error: 'title_en' });
    expect(newBody('institution', { kind: 'madrasa' }, {}, false, 'x')).toEqual({ error: 'name_en' });
    expect(NEW_STEPS.institution).toHaveLength(2);
  });
});

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const teacher = { id: 1, ref: 'TCH-0001', name_en: 'Amina Yusuf', name_ar: 'أمينة', institution: 'Madrasa Molave', status: 'active', contract_state: 'ending_soon', days_left: 12, gender: 'f', phone: '0917', institution_id: 3, curriculum_id: 2, can_salary: true,
  contract: { start_date: '2026-06-01', end_date: '2026-12-06', monthly_salary: 9500, days_left: 12 }, contracts: [{ start_date: '2026-06-01', end_date: '2026-12-06', monthly_salary: 9500 }],
  salaries: [{ month: '2026-11', amount: 9500, method: 'cash', status: 'pending' }], curriculum: { id: 2, units: [{ id: 5, title_en: 'Fatiha', done: false }, { id: 6, title_en: 'An-Nas', done: true }] } };
const routes: Record<string, unknown> = {
  'edu/summary': { teachers: 1, attention: [{ id: 1, name_en: 'Amina Yusuf', state: 'ending_soon', days_left: 12 }] },
  'edu/teachers': [{ id: 1, ref: 'TCH-0001', name_en: 'Amina Yusuf', name_ar: 'أمينة يوسف', institution: 'Madrasa Molave', status: 'active', contract_state: 'ending_soon', days_left: 12 }],
  'edu/institutions': [{ id: 3, name_en: 'Madrasa Molave', kind: 'madrasa', partnership: 'own', teachers_count: 1, status: 'active' }],
  'edu/curricula': [{ id: 2, title_en: 'Quran basics', source: 'Dar Al Ber', units_count: 2, teachers_count: 1 }],
  'edu/teachers/1': teacher,
};
const calls: { method: string; path: string; body?: unknown }[] = [];
let netOn = true;
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body });
  if (method === 'GET' && path in routes) return ok(routes[path]);
  if (method === 'POST' && path === 'edu/teachers') return ok({ id: 9 });
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const perms = ['education.view', 'education.manage', 'education.salary'];
const engines: Engine[] = [];
function setup(online = true, lang: 'en' | 'ar' = 'en') {
  calls.length = 0; netOn = online; let n = 0;
  const user = { id: 1, name: 'Edu', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang(lang);
  Object.assign(mockApp, { engine, user, online, lang, partner: 'dar_al_ber', partners: [], can: (p: string) => perms.includes(p), sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('education screens', () => {
  it('lists teachers with the contract state and who needs attention', async () => {
    setup();
    await wrap(<EducationScreen />);
    await screen.findByText('TCH-0001 · Madrasa Molave');
    expect(screen.getByText('Contracts that need attention')).toBeTruthy();
    expect(screen.getAllByText('Ending soon · 12 days left').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('TCH-0001 · Madrasa Molave'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'teacher', id: 1 });
  });
  it('teachers: count, search, and paging like the web table', async () => {
    setup();
    const many = Array.from({ length: 26 }, (_x, i) => ({ id: 100 + i, ref: `T-${1000 + i}`, name_en: i === 5 ? 'Zed Unique' : `Teacher ${String.fromCharCode(65 + (i % 26))}${i}`, status: 'active', contract_state: 'none', type: 'sponsored' }));
    const saved = routes['edu/teachers'];
    routes['edu/teachers'] = many;
    try {
    await wrap(<EducationScreen />);
    expect(await screen.findByText('26 teachers')).toBeTruthy();
    expect(screen.getByText('1 - 10 of 26')).toBeTruthy();
    expect(screen.getAllByText('Sponsored').length).toBe(10);
    await fireEvent.press(screen.getByTestId('page-3'));
    expect(screen.getByText('21 - 26 of 26')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pageSize'));
    expect(screen.getByText('1 - 25 of 26')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('teacherSearch'), 'zed');
    expect(screen.getByText('1 - 1 of 1')).toBeTruthy();
    expect(screen.getByText('Zed Unique')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('teacherSearch'), 'nobody-here');
    expect(screen.getByText('No teacher matches.')).toBeTruthy();
    } finally { routes['edu/teachers'] = saved; }
  });
  it('a sponsored teacher shows the web rows (type, partner, name parts, number, reference) and a Report tab', async () => {
    setup();
    const sp = { ...teacher, id: 2, ref: 'ALM-0016', type: 'sponsored', sponsor_partner_id: 7, sponsor_partner_name: 'Dar Al Ber Society', first_name_en: 'Abdul', last_name_en: 'Tumambiling', first_name_ar: 'عبدالفتاح', number: '2585', phone: '' };
    routes['edu/teachers/2'] = sp;
    routes['edu/teachers/2/report?month=' + new Date().toISOString().slice(0, 7)] = { teacher: { name_en: 'Abdul Tumambiling', ref: 'ALM-0016' }, sponsor: { name_en: 'Dar Al Ber Society' }, salary: null, units: [], contract: null, generated_on: '2026-11-29' };
    try {
      await wrap(<TeacherScreen id={2} />);
      expect(await screen.findByText('Sponsored teacher')).toBeTruthy();
      expect(screen.getByText('Sponsoring partner')).toBeTruthy();
      expect(screen.getByText('Middle name (Arabic)')).toBeTruthy();
      expect(screen.getByText('2585')).toBeTruthy();
      expect(screen.queryByText('Phone')).toBeNull();   // an empty detail is left out for a sponsored teacher
      await fireEvent.press(screen.getByTestId('tab-report'));
      expect(await screen.findByText('Monthly report')).toBeTruthy();
      expect(await screen.findByText('No salary line for this month')).toBeTruthy();
      expect(screen.getByText('No units completed this month.')).toBeTruthy();
    } finally { delete routes['edu/teachers/2']; }
  });
  it('the gear next to the teacher count opens Education settings; "Teachers without a number" shows only when the server sends numbers and some are missing', async () => {
    setup();
    const saved = routes['edu/teachers'];
    routes['edu/teachers'] = [{ id: 1, ref: 'ALM-1', name_en: 'A', status: 'active', number: null, contract_state: 'none' }, { id: 2, ref: 'ALM-2', name_en: 'B', status: 'active', number: '2585', contract_state: 'none' }];
    try {
      await wrap(<EducationScreen />);
      await fireEvent.press(await screen.findByTestId('eduGear'));
      expect(screen.getByText('Education settings')).toBeTruthy();
      expect(screen.getByText('Teachers without a number (1)')).toBeTruthy();
    } finally { routes['edu/teachers'] = saved; }
  });
  it('tabs show institutions and curricula; add goes to the right form', async () => {
    setup();
    await wrap(<EducationScreen />);
    await screen.findAllByText('Amina Yusuf', { exact: false });
    await fireEvent.press(screen.getByText('Curriculum'));
    await screen.findByText('Quran basics');
    await fireEvent.press(screen.getByTestId('eduAdd'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'eduNew', kind: 'curriculum' });
  });
  it('says it needs a connection offline, and nothing crashes', async () => {
    setup(false);
    await wrap(<EducationScreen />);
    await screen.findByText('This needs a connection.', { exact: false });
  });
  it('teacher: tick a unit and mark the salary paid (sent to the server, not queued)', async () => {
    setup();
    await wrap(<TeacherScreen id={1} />);
    await screen.findAllByText('Amina Yusuf');
    expect(screen.getAllByText('TCH-0001').length).toBeGreaterThan(1);
    await fireEvent.press(screen.getByTestId('tab-progress'));
    await fireEvent.press(screen.getByText('Fatiha'));
    await fireEvent.press(screen.getByTestId('tab-contract'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === 'edu/teachers/1/progress/5')).toBe(true));
    expect(calls.find((c) => c.path === 'edu/teachers/1/progress/5')!.body).toEqual({ done: true });
    await fireEvent.press(screen.getByText('Mark paid'));
    await waitFor(() => expect(calls.some((c) => c.path === 'edu/teachers/1/salaries/2026-11')).toBe(true));
    expect(calls.find((c) => c.path === 'edu/teachers/1/salaries/2026-11')!.body).toEqual({ status: 'paid' });
  });
  it('add teacher: needs a name, then creates it with its first contract', async () => {
    setup();
    await wrap(<EduNewScreen kind="teacher" />);
    await fireEvent.press(await screen.findByTestId('next'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('f_name_en'), 'Zayd Ali');
    await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('create'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'edu/teachers')).toBe(true));
    expect(calls.find((c) => c.path === 'edu/teachers')!.body).toEqual({ name_en: 'Zayd Ali' });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith({ name: 'teacher', id: 9 }));
  });
  it('Arabic', async () => {
    setup(true, 'ar');
    await wrap(<EducationScreen />);
    await screen.findAllByText('أمينة يوسف');
  });
});
