import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-image-manipulator', () => ({}));

const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

// eslint-disable-next-line import/first
import { DashboardScreen } from '../src/features/dashboard/DashboardScreen';
// eslint-disable-next-line import/first
import { PeopleScreen } from '../src/features/orphans/PeopleScreen';
// eslint-disable-next-line import/first
import { OrphanFormScreen } from '../src/features/orphans/OrphanFormScreen';
// eslint-disable-next-line import/first
import { PersonScreen } from '../src/features/orphans/PersonScreen';
// eslint-disable-next-line import/first
import { ApplicationsScreen } from '../src/features/applications/ApplicationsScreen';
// eslint-disable-next-line import/first
import { FamilyScreen } from '../src/features/family/FamilyScreen';

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const kids = [
  { id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', name_ar: 'أمينة حسن', guardian: 'Hassan Ibrahim', status: 'active', pay_type: 'bank', photo: null },
  { id: 2, ref: 'ACF-0002', name_en: 'Yusuf Ali', name_ar: 'يوسف علي', guardian: 'Ali Mahmoud', status: 'pending', pay_type: 'cash', photo: null },
];
const profile = { ...kids[0], age: 12, details: { child_first_en: 'Amina', gender: 'f', birth_date: '2014-01-10', guardian_phone: '+63 900 000 0001', bank_holder: 'H', bank_name: 'AUB', bank_last4: '1137' }, personal: { city: 'Pagadian City', grade: 'Grade 3', health_status: 'good' }, photos: [], bank: { holder: 'H', bank_name: 'AUB', last4: '1137', verified: false }, documents: [{ type: 'birth_certificate', on_file: false }], created_at: '2026-11-24', updated_at: '2026-11-24', form_submitted_at: null };
const dash = { kind: 'office', children: { total: 2, bank_accounts: 1, bank_verified: 0, by_age: { '0-4': 0, '9-12': 1, '13-16': 1 }, by_city: { 'Pagadian City': 2 }, by_status: { active: 1, pending: 1, ended: 0 }, latest: [{ id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', name_ar: 'أمينة حسن', city: 'Pagadian City', status: 'active' }], needs_attention: [{ child_id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', reason: 'bank_not_verified' }] }, applications: { new: 3 }, payments: { month: '2026-11', paid_count: 8, pending_count: 4, paid_total: 1500, due_total: 600 }, projects: { active: 3, total: 4 } };

const routes: Record<string, unknown> = {
  dashboard: dash,
  setup: { steps: [{ key: 'first_child', required: false, done: false, to: 'people.html?add=1' }], done: 0, total: 1, required_left: 0 },
  'children?per_page=100': kids,
  'children/1': profile,
  applications: { items: [{ id: 5, reference: 'APP-00005', status: 'new', name_en: 'Zayd Test', submitted_at: '2026-11-24T10:00:00+00:00', photos: 1 }], counts: { new: 1, approved: 0, rejected: 0 } },
  'my/family': [{ id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', name_ar: 'أمينة حسن', age: 12, is_self: false, documents: [{ type: 'birth_certificate', on_file: true }, { type: 'case_study', on_file: false }] }],
};
const calls: { method: string; path: string; body?: unknown }[] = [];
const engines: Engine[] = [];
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body });
  if (method === 'GET' && path in routes) return ok(routes[path], path.startsWith('children?') ? { last_page: 1 } : {});
  if (method === 'POST' && path === 'children') return ok({ id: 99 });
  return ok({});
};
let netOn = true;
const goOffline = () => { netOn = false; mockApp.online = false; };
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const perms = ['children.view', 'children.create', 'children.update', 'bank.verify', 'documents.view', 'documents.upload', 'applications.review', 'payments.view', 'projects.view'];

function setup(opts: { online?: boolean; lang?: 'en' | 'ar' } = {}) {
  calls.length = 0;
  netOn = opts.online ?? true;
  let n = 0;
  const user = { id: 1, name: 'Aytam Staff', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine);
  setLang(opts.lang ?? 'en');
  Object.assign(mockApp, {
    engine, user, online: opts.online ?? true, partner: 'dar_al_ber', partners: [], lang: opts.lang ?? 'en', can: (p: string) => perms.includes(p),
    sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false },
    privateSource: (p: string) => ({ uri: `http://x/${p}`, headers: {} }), keepFile: async (u: string) => u,
  });
  return engine;
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
afterEach(() => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); });

describe('screens draw and work', () => {
  it('dashboard shows the cards, the chart tabs and who needs attention', async () => {
    setup();
    await wrap(<DashboardScreen />);
    await screen.findByText('Orphans overview');
    expect(screen.getByText('Age')).toBeTruthy();
    await fireEvent.press(screen.getByText('City'));
    expect(screen.getAllByText('Amina Hassan').length).toBeGreaterThan(0);
    expect(screen.getByText('New applications')).toBeTruthy();
    expect(screen.getByText('Getting started')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('setupCard'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'setup' });
  });
  it('dashboard still draws when the setup answer is empty or odd', async () => {
    setup();
    routes.setup = {} as never;
    await wrap(<DashboardScreen />);
    await screen.findByText('Orphans overview');
    routes.setup = { steps: [], done: 0, total: 0 } as never;
  });
  it('dashboard works in Arabic (RTL)', async () => {
    setup({ lang: 'ar' });
    await wrap(<DashboardScreen />);
    await screen.findAllByText('أمينة حسن');
  });
  it('orphans list searches on the phone, English or Arabic, and opens a profile', async () => {
    setup();
    await wrap(<PeopleScreen />);
    await screen.findByText('Amina Hassan');
    expect(screen.getByText('Yusuf Ali')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('search'), 'ali yusuf');
    expect(screen.queryByText('Amina Hassan')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('search'), 'امينه');
    expect(screen.getByText('Amina Hassan')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('orphan-1'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'person', id: 1 });
  });
  it('orphans list as the website: Sort by pill with a menu, Filter by sheet, a chip for Payment is Bank, Clear', async () => {
    setup();
    await wrap(<PeopleScreen />);
    await screen.findByText('Amina Hassan');
    expect(screen.getAllByTestId('statusPill')).toHaveLength(2);
    // sort menu
    await fireEvent.press(screen.getByTestId('sortRow'));
    await fireEvent.press(screen.getByTestId('sort-name_za'));
    expect(screen.getByText('Name Z-A')).toBeTruthy();
    // filter: Payment is Bank
    await fireEvent.press(screen.getByTestId('sortBtn'));
    expect(screen.getAllByText('Filter by').length).toBeGreaterThan(0);
    expect(screen.getByTestId('filterCount').props.children).toBe('2 orphans');
    await fireEvent.press(screen.getByTestId('filterField-pay'));
    await fireEvent.press(screen.getByTestId('opt-pay-bank'));
    expect(screen.getByTestId('chip-pay')).toBeTruthy();
    expect(screen.queryByText('Yusuf Ali')).toBeNull();      // cash: hidden
    expect(screen.getByText('Amina Hassan')).toBeTruthy();   // bank: shown
    await fireEvent.press(screen.getByTestId('opt-pay-cash'));   // bank or cash: both again
    expect(screen.getByText('Yusuf Ali')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pickDone'));
    // remove from the chip's menu, then Clear
    await fireEvent.press(screen.getByTestId('chipMore-pay'));
    await fireEvent.press(screen.getByTestId('chipRemove'));
    expect(screen.queryByTestId('chip-pay')).toBeNull();
    await fireEvent.press(screen.getByTestId('sortBtn'));
    await fireEvent.press(screen.getByTestId('filterField-status'));
    await fireEvent.press(screen.getByTestId('opt-status-pending'));
    await fireEvent.press(screen.getByTestId('pickDone'));
    expect(screen.queryByText('Amina Hassan')).toBeNull();
    await fireEvent.press(screen.getByTestId('chipsClear'));
    expect(screen.getByText('Amina Hassan')).toBeTruthy();
  });
  it('orphans list opens offline from the saved copy, and says so', async () => {
    setup();
    await wrap(<PeopleScreen />);
    await screen.findByText('Amina Hassan');
    await cleanup();
    goOffline();
    await wrap(<PeopleScreen />);
    await screen.findByText('Amina Hassan');
    expect(screen.getByText('Offline. Showing the copy saved on this phone.')).toBeTruthy();
  });
  it('says so, without crashing, when nothing was ever saved', async () => {
    setup({ online: false });
    await wrap(<PeopleScreen />);
    await screen.findByText('Nothing is saved on this phone for this page yet. Open it once while connected.');
  });
  it('profile shows the groups, the bank card and the call button', async () => {
    setup();
    await wrap(<PersonScreen id={1} />);
    await screen.findAllByText('Amina Hassan');
    expect(screen.getByText('Basic data')).toBeTruthy();
    expect(screen.getByText('Bank account')).toBeTruthy();
    expect(screen.getByText('Call guardian')).toBeTruthy();
    expect(screen.getByText("Orphan's birth certificate")).toBeTruthy();
  });
  it('bank verification offline is queued once and shows at once', async () => {
    const e = setup();
    await wrap(<PersonScreen id={1} />);
    await screen.findAllByText('Amina Hassan');
    await cleanup();
    goOffline();
    await wrap(<PersonScreen id={1} />);
    await screen.findByText('Bank account');
    await fireEvent(screen.getByTestId('verify'), 'valueChange', true);
    await waitFor(async () => expect((await e.counts()).waiting).toBe(1));
    const [item] = await e.mine();
    expect(item.method).toBe('PUT');
    expect(item.path).toBe('children/1/bank/verification');
    expect(item.body).toEqual({ verified: true });
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);          // nothing sent yet
    expect((await e.get<any>('children/1')).data.bank.verified).toBe(true);   // the saved copy already shows it
  });
  it('the wizard needs a first name, then goes step by step and saves the orphan', async () => {
    setup();
    await wrap(<OrphanFormScreen />);
    await fireEvent.press(await screen.findByTestId('next'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('f_child_first_en'), 'Sami');
    for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'children')).toBe(true));
    const body: any = calls.find((c) => c.path === 'children' && c.method === 'POST')!.body;
    expect(body.child_first_en).toBe('Sami');
    expect(body.pay_type).toBe('cash');
    await waitFor(() => expect(nav.pop).toHaveBeenCalled());
  });
  it('the wizard queues the orphan when offline', async () => {
    const e = setup({ online: false });
    await wrap(<OrphanFormScreen />);
    await fireEvent.changeText(await screen.findByTestId('f_child_first_en'), 'Offline');
    for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('save'));
    await waitFor(async () => expect((await e.counts()).waiting).toBe(1));
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
  it('applications list shows the review queue with counts', async () => {
    setup();
    await wrap(<ApplicationsScreen />);
    await screen.findByText('Zayd Test');
    expect(screen.getByText('New (1)')).toBeTruthy();
  });
  it('family screen shows papers on file', async () => {
    setup();
    await wrap(<FamilyScreen />);
    await screen.findByText('Amina Hassan');
    expect(screen.getAllByText('On file').length).toBe(1);
  });
});
