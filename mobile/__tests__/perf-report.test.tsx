import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { body, check, monthNowKey, pages, W } from '../src/features/education/reportForm';
import { targetFor } from '../src/features/notifications/links';
import { allowed } from '../src/auth/menu';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })) }));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///c/', writeAsStringAsync: jest.fn(), deleteAsync: jest.fn(async () => undefined), copyAsync: jest.fn(async () => undefined) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { PerfReportScreen } from '../src/features/education/PerfReportScreen';   // eslint-disable-line import/first
import { EduReportsScreen, reportsCsv } from '../src/features/education/EduReportsScreen';   // eslint-disable-line import/first
import { credsCsv, ImportSheet, TeacherAccountsSheet } from '../src/features/education/EduTools';   // eslint-disable-line import/first

const M = monthNowKey();
const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const FULL = { country: 'السودان', teacher_name: 'معلم تجريبي', sponsorship_no: '9001', khutbah_count: '0', lesson_count: '0', lecture_count: '0', quran_teaching: W.no, research_done: W.no, translation_done: W.no,
  social_done: W.no, new_muslims: '0', media_activity: W.no, other_activities: 'لا يوجد', general_notes: 'لا يوجد', acknowledged: W.yes };
let report: any;
const calls: { method: string; path: string; body?: any }[] = [];
const request: RequestFn = async (method, path, b) => {
  calls.push({ method, path, body: b as any });
  if (method === 'GET' && path === 'me/teacher') return ok({ teacher: { name_ar: 'معلم تجريبي', ref: 'T-0001', number: '9001' } });
  if (method === 'GET' && path === 'edu/teachers/9/performance') return ok({ teacher: { name_ar: 'معلم تجريبي', ref: 'T-0001', number: '9001' } });
  if (method === 'GET' && /performance\/\d{4}-\d{2}$|me\/reports\//.test(path)) return ok(report);
  if (method === 'PUT') { report = { ...report, answers: { ...(b as any) }, status: (b as any).submit ? 'submitted' : 'draft', filled_by: path.startsWith('me/') ? 'teacher' : 'supervisor' }; return ok(report); }
  if (method === 'POST' && path.endsWith('/review')) { report = { ...report, reviewed: { by: 'Sample Supervisor', at: '2026-11-20T08:00:00Z' } }; return ok(report); }
  if (method === 'GET' && path.startsWith('edu/performance?month=')) return ok({ month: M, counts: { submitted: 1, total: 3, draft: 1, none: 1 }, rows: [
    { teacher_id: 9, name_en: 'Sample Teacher A', number: '9001', status: 'submitted', filled_by: 'teacher', submitted_at: '2026-11-10T08:00:00Z', corrections: 2, reviewed: null, answers: { country: '=bad' } },
    { teacher_id: 10, name_en: 'Sample Teacher B', number: '9002', status: 'draft' }, { teacher_id: 11, name_en: 'Sample Teacher C', number: '9003', status: 'none' }] });
  if (method === 'GET' && path === 'edu/teacher-accounts') return ok({ total: 5, with_account: 2, without_account: 3 });
  if (method === 'POST' && path === 'edu/teacher-accounts') {
    const n = calls.filter((c) => c.method === 'POST' && c.path === 'edu/teacher-accounts').length;
    return ok(n === 1 ? { created: 2, remaining: 1, credentials: [{ username: '9001', password: 'pw-a', name_en: 'Sample Teacher A' }, { username: '9002', password: 'pw-b', name_en: 'Sample Teacher B' }] }
      : { created: 0, remaining: 1, credentials: [], skipped: [{ name: 'Sample Teacher C', reason: 'no_number' }] });
  }
  if (method === 'POST' && path === 'edu/teachers/import-bundled') return ok({ new: 2, existing: 1, repeated: 0, no_number: 0, ignored: 0, rows: [{ state: 'new', number: '9101', first: 'عبد', last: 'تجريبي', english: 'Abd Sample' }, { state: 'new', number: '9102', first: 'سالم' }] });
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
const user: any = { id: 4, name: 'Sample', role: 'user', preferences: {}, permissions: [] };
function setup(perms: string[]) {
  calls.length = 0; let n = 0; user.permissions = perms;
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', partner: 'dar_al_ber', partners: [{ id: 1, code: 'dar_al_ber', name_en: 'Dar Al Ber', status: 'active' }],
    sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false }, can: (p: string) => user.permissions.includes(p), privateSource: () => ({ uri: '', headers: {} }) });
}
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('report form rules (same as the website)', () => {
  it('asks a follow-up only when the question before it says there is something', () => {
    const none = pages({ khutbah_count: '0', quran_teaching: W.no }).map((p) => p.k);
    expect(none).not.toContain('khutbah_titles'); expect(none).not.toContain('quran_students');
    const some = pages({ khutbah_count: '2', quran_teaching: W.yes }).map((p) => p.k);
    expect(some).toEqual(expect.arrayContaining(['khutbah_titles', 'khutbah_attendance', 'quran_students']));
    expect(some.slice(-2)).toEqual(['photos', 'review']);
  });
  it('sending needs every asked answer, «نعم» on the pledge and a photo; numbers are digits only', () => {
    const bad = check({ ...FULL, acknowledged: W.no, new_muslims: '2x' }, 0, true).map((b) => b[0]);
    expect(bad).toEqual(expect.arrayContaining(['acknowledged', 'photos', 'new_muslims']));
    expect(check(FULL, 1, true)).toEqual([]);
    expect(check({}, 0, false)).toEqual([]);   // a draft may be empty
  });
  it('sends numbers as numbers, empty as null, never the month', () => {
    const b = body({ ...FULL, month: M, khutbah_titles: '' }, true);
    expect(b.khutbah_count).toBe(0); expect(b.khutbah_titles).toBeNull(); expect(b.month).toBeUndefined(); expect(b.submit).toBe(true);
    expect(b.org_name).toBeNull();
  });
  it('notice links and the teacher menu open the report', () => {
    expect(targetFor('edu-report?id=9&month=2026-11')).toEqual({ route: { name: 'perfReport', id: 9, month: '2026-11' } });
    expect(targetFor('edu-report')).toEqual({ route: { name: 'perfReport', month: undefined } });
    expect(targetFor('edu-reports')).toEqual({ route: { name: 'eduReports' } });
    expect(allowed(['teacher.self']).map((m) => m.id)).toContain('mine');
  });
});

async function toEnd() {
  for (let n = 0; n < 40 && !screen.queryByTestId('prSend'); n++) {
    const before = screen.getByTestId('prQ').props.children;
    await fireEvent.press(screen.getByTestId('prNext'));
    await waitFor(() => expect(screen.queryByTestId('prSend') || screen.getByTestId('prQ').props.children !== before).toBeTruthy());
  }
}

describe('the teacher fills in their own report', () => {
  it('each Next saves a draft; sending goes through to the end', async () => {
    report = { status: 'draft', answers: { ...FULL }, photos: [{ id: 1 }], log: [] };
    setup(['teacher.self']);
    await render(<NavProvider value={nav}><PerfReportScreen section /></NavProvider>);
    await screen.findByTestId('prCard');
    expect(screen.getByText(W.f_month)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prNext'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === `me/reports/${M}`)).toBe(true));
    await screen.findByText(`${W.f_org} *`);
    await toEnd();
    await fireEvent.press(screen.getByTestId('prSend'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT' && c.body?.submit)?.body).toMatchObject({ acknowledged: W.yes, khutbah_count: 0, submit: true }));
  });
  it('sending without a photo stops and opens the photos page', async () => {
    report = { status: 'draft', answers: { ...FULL }, photos: [], log: [] };
    setup(['teacher.self']);
    await render(<NavProvider value={nav}><PerfReportScreen section /></NavProvider>);
    await screen.findByTestId('prCard');
    await toEnd();
    await fireEvent.press(screen.getByTestId('prSend'));
    await screen.findByText(W.ph_need);
    expect(screen.getByTestId('prQ').props.children).toBe(W.f_photos);
    expect(calls.some((c) => c.body?.submit)).toBe(false);
  });
  it('a sent report is read only for the teacher', async () => {
    report = { status: 'submitted', locked: true, answers: { ...FULL }, photos: [], log: [] };
    setup(['teacher.self']);
    await render(<NavProvider value={nav}><PerfReportScreen section /></NavProvider>);
    await screen.findByText(W.locked);
    expect(screen.queryByTestId('prNext')).toBeNull();
    expect(screen.getByText('السودان')).toBeTruthy();
  });
});

describe('the Education supervisor', () => {
  it('corrects a sent report and marks it reviewed', async () => {
    report = { status: 'submitted', answers: { ...FULL }, photos: [{ id: 1 }], log: [{ action: 'submitted', by: 'Sample Teacher', at: '2026-11-10T08:00:00Z' }], filled_by: 'teacher' };
    setup(['education.view', 'education.manage']);
    await render(<NavProvider value={nav}><PerfReportScreen id={9} month={M} /></NavProvider>);
    await screen.findByTestId('prCard');
    expect(screen.getByText(W.save_fix)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('prNext'));
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);   // moving on in a sent report keeps what was typed, no save
    await fireEvent.press(screen.getByTestId('prMenu'));
    await fireEvent.press(await screen.findByTestId('prReview'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === `edu/teachers/9/performance/${M}/review`)).toBe(true));
  });
  it('sees every sponsored teacher and the state of their report', async () => {
    setup(['education.view']);
    await render(<NavProvider value={nav}><EduReportsScreen /></NavProvider>);
    await screen.findByText('1 of 3 submitted');
    expect(screen.getByText(/2 corrections/)).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Draft')[0]);
    expect(screen.queryByText('Sample Teacher A')).toBeNull();
    await fireEvent.press(screen.getByTestId('rs-10'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'perfReport', id: 10, month: M });
  });
  it('the spreadsheet keeps formula-like text as text', () => {
    const csv = reportsCsv({ month: M, counts: { submitted: 0, total: 1, draft: 0, none: 1 }, rows: [{ teacher_id: 1, name_en: 'A', status: 'none', answers: { country: '=bad' } }] });
    expect(csv).toContain('"\'=bad"');
    expect(credsCsv([{ username: 'u', password: '+p' }])).toContain('"\'+p"');
  });
  it('makes accounts for every sponsored teacher in batches and shows the passwords once', async () => {
    setup(['education.manage']);
    await render(<TeacherAccountsSheet onClose={jest.fn()} onDone={jest.fn()} />);
    await screen.findByText('2 of 5 sponsored teachers have an account. 3 have none.');
    await fireEvent.changeText(screen.getByTestId('tbPw'), 'my-password');
    await fireEvent.press(screen.getByTestId('tbGo'));
    await screen.findByText('2 accounts created. The passwords are shown only now.');
    expect(calls.filter((c) => c.method === 'POST' && c.path === 'edu/teacher-accounts')).toHaveLength(2);
    expect(screen.getByTestId('tbSkipped')).toBeTruthy();
  });
  it('imports the bundled list after showing what would be added', async () => {
    setup(['education.manage']);
    const done = jest.fn();
    await render(<ImportSheet onClose={jest.fn()} onDone={done} />);
    await fireEvent.press(screen.getByTestId('impBundled'));
    await screen.findByText('• 2 new');
    expect(calls[0].body).toEqual({ sponsor_partner_id: 1, dry_run: true });
    await fireEvent.press(screen.getByTestId('impGo'));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(calls[1].body).toEqual({ sponsor_partner_id: 1, dry_run: false });
  });
});
