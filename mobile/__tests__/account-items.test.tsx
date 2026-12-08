import React from 'react';
import { Alert, AppState, StyleSheet } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { getA11y, resetA11y } from '../src/ui/a11y';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })) }));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///c/', writeAsStringAsync: jest.fn(), deleteAsync: jest.fn(async () => undefined) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../src/features/chat/sound', () => ({ playSound: jest.fn() }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { SettingsScreen } from '../src/features/SettingsScreen';   // eslint-disable-line import/first
import { NameRequestBox } from '../src/features/settings/AccountSheets';   // eslint-disable-line import/first
import { TempPasswordSheet } from '../src/features/admin/TempPasswordSheet';   // eslint-disable-line import/first
import { adoptA11y } from '../src/ui/a11y';   // eslint-disable-line import/first

const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const calls: { method: string; path: string; body?: any }[] = [];
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body: body as any });
  if (method === 'GET' && path === 'me/sessions') return ok([{ id: 1, device: 'iPhone · Safari', current: true, last_used: '2026-11-25T08:00:00Z' }, { id: 2, device: 'Chrome · Windows', last_used: '2026-11-24T08:00:00Z' }]);
  if (method === 'GET' && path === 'me/devices') return ok({ devices: [], this_device: false });
  if (method === 'GET' && path === 'me/name-request') return ok(nameReq);
  if (method === 'POST' && path === 'me/name-request') return ok(user.role === 'user' ? { applied: false, request: { status: 'pending', new_name: (body as any).name } } : { applied: true });
  if (method === 'GET' && path === 'site/team/me') return ok({ cards: [{ index: 2, name_en: 'Sample Person', role_en: 'Coordinator', published: true }], images: {} });
  if (method === 'PUT' && path === 'site/team/me') return ok({ cards: [{ ...(body as any), published: false }], images: {} });
  if (method === 'GET' && path === 'users/temporary-password') return ok({ teacher: { total: 3, not_changed_yet: 2 }, orphan: { total: 5, not_changed_yet: 0 }, family: { total: 1, not_changed_yet: 1 } });
  if (method === 'POST' && path === 'users/temporary-password') { const a = (body as any).after; return ok(a === 0 ? { credentials: [{ username: '2585', password: 'code-a', name_en: 'Sample Teacher', kind: 'teacher' }], total: 1, usernames_changed: 1, next_after: 9 } : { credentials: [{ username: 'fam1', password: 'code-b', name_en: 'Sample Family', kind: 'family' }], total: 1, usernames_changed: 0, next_after: null }); }
  if (method === 'GET' && path.startsWith('name-requests?')) return ok([{ id: 7, new_name: 'Sample New', old_name: 'Sample Old', status: 'pending' }]);
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
let nameReq: any = null;
const user: any = { id: 4, name: 'Mojahid Omar', username: 'rais', email: 'rais@example.test', role: 'president_admin', role_label: 'President Admin', department: null, avatar: null, preferences: { reminders: true, show_amounts: true }, permissions: ['attendance.manage', 'work.view', 'applications.review', 'payments.view', 'site.edit', 'projects.view', 'users.manage', 'chat.use', 'children.view'] };
function setup() {
  calls.length = 0; let n = 0;
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user as any, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', lastDownload: null, partner: 'dar_al_ber', sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false },
    can: (p: string) => user.permissions.includes(p), changeLanguage: jest.fn(async () => undefined), setPreference: jest.fn(async () => undefined), refreshMe: jest.fn(async () => undefined), signOut: jest.fn(async () => undefined),
    savedFiles: jest.fn(async () => []), downloadForOffline: jest.fn(async () => true), privateSource: () => ({ uri: '', headers: {} }) });
}
const wrap = async () => render(<NavProvider value={nav}><SettingsScreen /></NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.restoreAllMocks(); jest.clearAllMocks(); await cleanup(); });

describe('account items from the full reference', () => {
  afterEach(() => { user.role = 'president_admin'; nameReq = null; resetA11y(); });
  it('a family / teacher account sends a new name for approval and sees "Waiting"', async () => {
    user.role = 'user'; setup(); await wrap();
    await fireEvent.press(screen.getByTestId('nameRow'));
    await fireEvent.changeText(screen.getByTestId('nr_name'), 'Sample Changed');
    expect(screen.getByText('Send for approval')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('nr_save'));
    await screen.findByTestId('nrSent');
    expect(calls.find((c) => c.method === 'POST' && c.path === 'me/name-request')?.body).toEqual({ name: 'Sample Changed' });
  });
  it('staff change their name at once', async () => {
    setup(); await wrap();
    await fireEvent.press(screen.getByTestId('nameRow'));
    await fireEvent.changeText(screen.getByTestId('nr_name'), 'Sample Staff');
    await fireEvent.press(screen.getByTestId('nr_save'));
    await waitFor(() => expect(mockApp.refreshMe).toHaveBeenCalled());
  });
  it('a pending request shows on the Name row', async () => {
    nameReq = { status: 'pending', new_name: 'Sample Wait' }; setup(); await wrap();
    await screen.findByText('Mojahid Omar · Pending');
  });
  it('accessibility choices are saved on the account and taken from it', async () => {
    setup(); await wrap();
    await fireEvent(screen.getByTestId('a11y-bold'), 'press');
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.path === 'me/preferences' && c.body?.bold_text === true && c.body?.text_size === 'standard')).toBe(true));
    adoptA11y({ text_size: 'larger', high_contrast: true });
    expect(getA11y()).toMatchObject({ size: 2, contrast: true, bold: false });
    adoptA11y({ design: 'beta' });   // no accessibility keys: nothing changes
    expect(getA11y().size).toBe(2);
  });
  it('My card on the website: shown when linked, saved as a draft', async () => {
    setup(); await wrap();
    await fireEvent.press(await screen.findByTestId('myCard-0'));
    await fireEvent.changeText(screen.getByTestId('mc_role_en'), 'Field coordinator');
    await fireEvent.press(screen.getByTestId('mcSave'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT' && c.path === 'site/team/me')?.body).toMatchObject({ index: 2, role_en: 'Field coordinator', name_en: 'Sample Person' }));
  });
  it('staff approve a requested name on the profile', async () => {
    setup(); await render(<NameRequestBox query="child_id=3" />);
    expect(mockApp.can('accounts.rename')).toBe(false);
    user.permissions.push('accounts.rename'); await cleanup(); await render(<NameRequestBox query="child_id=3" />);
    await fireEvent.press(await screen.findByTestId('nq-yes-7'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === 'name-requests/7/approve')).toBe(true));
    expect(calls.some((c) => c.path === 'name-requests?child_id=3')).toBe(true);
    user.permissions.pop();
  });
  it('one-time codes for many: ticks the kinds still waiting, asks my password, works in batches and shows the codes once', async () => {
    setup(); const done = jest.fn(); await render(<TempPasswordSheet onClose={jest.fn()} onDone={done} />);
    await screen.findByText('2 have not chosen their own password yet', { exact: false });
    expect(screen.getByTestId('tp-teacher').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('tp-orphan').props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(screen.getByTestId('tpGo'));
    expect(screen.getByText('Type your own password to confirm.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('tpPw'), 'my-own-pass');
    await fireEvent.press(screen.getByTestId('tpGo'));
    await screen.findByText('One-time codes');
    const posts = calls.filter((c) => c.method === 'POST' && c.path === 'users/temporary-password');
    expect(posts.map((c) => c.body.after)).toEqual([0, 9]);
    expect(posts[0].body).toMatchObject({ types: ['teacher', 'family'], include_all: false, confirm_password: 'my-own-pass' });
    expect(screen.getByText(/code-a/)).toBeTruthy(); expect(screen.getByText(/code-b/)).toBeTruthy();
    expect(done).toHaveBeenCalled();
  });
});
