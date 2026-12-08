import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { FileRef, HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { dayLabel, monthNow, shiftMonth, t12 } from '../src/features/attendance/time';
import { ago, areasText, dur } from '../src/features/work/format';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache/', writeAsStringAsync: jest.fn() }));
const mockFace = jest.fn();
jest.mock('../src/features/attendance/camera', () => ({ takeFace: (...a: unknown[]) => mockFace(...a) }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { AttendanceScreen } from '../src/features/attendance/AttendanceScreen';   // eslint-disable-line import/first
import { AddTimeSheet } from '../src/features/attendance/AddTime';   // eslint-disable-line import/first
import { Loading } from '../src/ui/extra';   // eslint-disable-line import/first
import { PartnersScreen } from '../src/features/partners/PartnersScreen';   // eslint-disable-line import/first
import { WorkScreen } from '../src/features/work/WorkScreen';   // eslint-disable-line import/first

describe('time helpers', () => {
  it('shifts months across the year', () => { expect(shiftMonth('2026-01', -1)).toBe('2025-12'); expect(shiftMonth('2026-12', 1)).toBe('2027-01'); expect(monthNow(new Date(2026, 10, 5))).toBe('2026-11'); });
  it('formats times and days', () => { expect(t12('08:23', 'en')).toMatch(/8:23/); expect(dayLabel('2026-11-24', 'en')).toMatch(/24/); expect(t12(null, 'en')).toBe('-'); });
  it('work durations and "last active"', () => {
    setLang('en');
    expect(dur(3900)).toBe('1h 5m'); expect(dur(719)).toBe('12m'); expect(dur(3599)).toBe('1h 0m');
    const now = Date.parse('2026-11-24T10:00:00Z');
    expect(ago(null, now)).toBe('Not active yet');
    expect(ago('2026-11-24T09:58:00Z', now)).toBe('Last active 2 min ago');
    expect(ago('2026-11-24T07:00:00Z', now)).toBe('Last active 3 h ago');
    expect(areasText({ orphans: 42, other: 1 })).toBe('Orphans · 42  Other · 1');
  });
});

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const day = { status: 'absent', date: '2026-11-24', clock_in: null, clock_out: null, late: 0, early: 0, overtime: 0, holiday: null, record_id: null, in_photo: false, out_photo: false };
const emp = { id: 1, employee_no: 'S-001', name_en: 'HR Staff', name_ar: null, position: 'Clerk', department: 'Office', status: 'active', is_sample: true, has_face: false, linked: true, shift_start: '08:00', shift_end: '17:00', grace_minutes: 0 };
const routes: Record<string, unknown> = {
  'attendance/me': { employee: emp, today: day, now: '2026-11-24T08:00:00+08:00', timezone: 'Asia/Manila' },
  'attendance/board': { date: '2026-11-24', counts: { present: 1, late: 1, absent: 0, leave: 0, pending: 0, off: 0 }, rows: [{ ...emp, id: 4, name_en: 'Aisha Hadji Ali', day: { ...day, status: 'late', clock_in: '08:23', late: 23 } }] },
  'attendance/employees': { employees: [{ ...emp, monthly_salary: 20000, currency: 'PHP', work_days: [1, 2, 3, 4, 5], break_minutes: 60 }], users: [], defaults: {}, currency: 'PHP' },
  partners: [
    { code: 'dar_al_ber', name_en: 'Dar Al Ber Society', name_ar: 'جمعية دار البر', status: 'active', paused_at: null },
    { code: 'sharjah_charity', name_en: 'Sharjah Charity International', name_ar: 'الشارقة', status: 'not_setup', paused_at: null },
  ],
  'attendance/requests?mine=1': [{ id: 3, date: '2026-11-20', clock_in: '08:00', clock_out: '12:00', status: 'pending' }],
  'attendance/requests': [{ id: 9, date: '2026-11-21', clock_in: '09:00', clock_out: '17:00', note: 'Field visit', employee: { name_en: 'Aisha Hadji Ali' } }],
  'partners/dar_al_ber/report-form': { available: true, current: { uploaded_at: '2026-11-01T00:00:00Z', fields: 40 }, org_name: 'جمعية دار البر', country: 'PH' },
};
routes['work/summary?range=today&month=' + monthNow()] = { totals: { active_now: 1, active_today: 2, idle_clocked_in: 0, actions: 33 }, samples: false, staff: [{ id: 5, name: 'Aytam Staff', department: 'aytam', last_seen_at: new Date().toISOString(), status: 'active', active_seconds: 121, actions: 27, areas: { orphans: 42 }, linked: false, clocked_in_now: false, clock_in: null, idle_while_clocked_in: false }] };
const calls: { method: string; path: string; body?: unknown; files?: FileRef[] }[] = [];
let netOn = true;
const request: RequestFn = async (method, path, body, extra) => {
  calls.push({ method, path, body, files: extra?.files });
  if (method === 'GET' && path in routes) return ok(routes[path]);
  if (method === 'POST' && path === 'attendance/clock') return ok({ today: { ...day, clock_in: '08:01' } });
  if (method === 'POST' && /partners\/.+\/pause/.test(path)) return ok([{ code: 'dar_al_ber', name_en: 'Dar Al Ber Society', status: 'paused' }]);
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(perms: string[], online = true, lang: 'en' | 'ar' = 'en') {
  calls.length = 0; netOn = online; let n = 0; mockFace.mockReset();
  const user = { id: 1, name: 'HR', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang(lang);
  Object.assign(mockApp, { engine, user, online, lang, partner: 'dar_al_ber', can: (p: string) => perms.includes(p), selectPartner: jest.fn(), refreshMe: jest.fn(), sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('attendance', () => {
  it('shows my day, the shift and the office board for HR', async () => {
    setup(['attendance.clock', 'attendance.manage']);
    await wrap(<AttendanceScreen />);
    await screen.findByText('Clock in');
    expect(screen.getAllByText('Aisha Hadji Ali').length).toBeGreaterThan(0);
    expect(screen.getByText("The office today")).toBeTruthy();
  });
  it('clock in sends the face photo to the server (online only)', async () => {
    setup(['attendance.clock']);
    mockFace.mockResolvedValue({ field: 'photo', uri: 'file:///face.jpg', name: 'face.jpg', type: 'image/jpeg' });
    await wrap(<AttendanceScreen />);
    await fireEvent.press(await screen.findByTestId('clock'));
    await waitFor(() => expect(calls.some((c) => c.path === 'attendance/clock')).toBe(true));
    const c = calls.find((x) => x.path === 'attendance/clock')!;
    expect(c.body).toEqual({ action: 'in' });
    expect(c.files?.[0].field).toBe('photo');
  });
  it('clock button is switched off without a connection, and nothing is queued', async () => {
    setup(['attendance.clock'], true);
    await wrap(<AttendanceScreen />);
    await screen.findByTestId('clock');
    await cleanup();
    netOn = false; mockApp.online = false;
    await wrap(<AttendanceScreen />);
    await screen.findByText('This needs a connection.', { exact: false });
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
  it('a person who cannot manage sees only Today and Records', async () => {
    setup(['attendance.clock']);
    await wrap(<AttendanceScreen />);
    await screen.findByText('Clock in');
    expect(screen.queryByText('People')).toBeNull();
  });
});

describe('partners', () => {
  it('lists partners; pausing needs your password and sends it', async () => {
    setup(['partners.manage']);
    await wrap(<PartnersScreen />);
    await screen.findByText('Dar Al Ber Society');
    await fireEvent.press(screen.getByTestId('pause-dar_al_ber'));
    await fireEvent.press(await screen.findByTestId('confirmPartner'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('pt_admin_password'), 'secret-pass');
    await fireEvent.press(screen.getByTestId('confirmPartner'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'partners/dar_al_ber/pause')).toBe(true));
    expect(calls.find((c) => c.path === 'partners/dar_al_ber/pause')!.body).toEqual({ admin_password: 'secret-pass' });
  });
  it('shows the report form of Dar Al Ber', async () => {
    setup(['partners.manage']);
    await wrap(<PartnersScreen />);
    await screen.findByText('Dar Al Ber Society');
    await screen.findByTestId('rfUpload');
  });
});

describe('work tracker', () => {
  it('shows who is active and for how long', async () => {
    setup(['work.view']);
    await wrap(<WorkScreen />);
    await screen.findByText('Aytam Staff');
    expect(screen.getByText('2m')).toBeTruthy();
    expect(screen.getByText('27 actions')).toBeTruthy();
  });
});

describe('attendance extras from the full reference', () => {
  it('Today: my added time with its answer, and HR approves waiting time', async () => {
    setup(['attendance.clock', 'attendance.manage']);
    await wrap(<AttendanceScreen />);
    await screen.findByTestId('myrq-3');
    expect(screen.getByText('Waiting for HR')).toBeTruthy();
    expect(screen.getByText('Added time waiting · 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rq-yes-9'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'attendance/requests/9/approve')).toBe(true));
  });
  it('Add time: three steps, checks the order of the times, then sends date, from, to and the note', async () => {
    setup(['attendance.clock']); const sent = jest.fn(); const close = jest.fn();
    await render(<AddTimeSheet employee={{ shift_start: '08:00', shift_end: '17:00', break_minutes: 60 }} start={{ id: 0, date: '2026-11-19', clock_in: '17:00', clock_out: '09:00' }} lang="en" onClose={close} onSent={sent} />);
    await fireEvent.press(screen.getByTestId('twNext'));
    await fireEvent.press(screen.getByTestId('twNext'));
    expect(screen.getByText('The end must be after the start.')).toBeTruthy();
    await cleanup();
    await render(<AddTimeSheet employee={{ shift_start: '08:00', shift_end: '17:00', break_minutes: 60 }} start={{ id: 0, date: '2026-11-19', clock_in: '08:00', clock_out: '17:00' }} lang="en" onClose={close} onSent={sent} />);
    await fireEvent.press(screen.getByTestId('twNext'));
    expect(screen.getByTestId('twTotal').props.children).toBe('8:00 hrs');
    await fireEvent.press(screen.getByTestId('twNext'));
    await fireEvent.changeText(screen.getByTestId('twNote'), 'Visited families');
    await fireEvent.press(screen.getByTestId('twNext'));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path === 'attendance/requests')?.body).toEqual({ date: '2026-11-19', clock_in: '08:00', clock_out: '17:00', note: 'Visited families' }));
    expect(sent).toHaveBeenCalled();
  });
  it('pay rules: shown with the salary permission and sent with the employee', async () => {
    setup(['attendance.manage', 'attendance.salary']);
    await wrap(<AttendanceScreen />);
    await fireEvent.press(await screen.findByText('People'));
    await fireEvent.press(await screen.findByText(/^HR Staff/));
    await screen.findByTestId('payRules');
    await fireEvent(screen.getByTestId('rule-deduct_late'), 'valueChange', false);
    await fireEvent.changeText(screen.getByTestId('e_allowance'), '500');
    await fireEvent.press(screen.getByTestId('saveEmployee'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path === 'attendance/employees/1')?.body).toMatchObject({ deduct_late: false, deduct_early: true, allowance: 500, overtime_rate: 0 }));
  });
  it('loading shows shimmering grey shapes and says "Loading…"', async () => {
    setLang('en'); await render(<Loading />);
    expect(screen.getByTestId('skeleton').props.accessibilityLabel).toBe('Loading…');
  });
});
