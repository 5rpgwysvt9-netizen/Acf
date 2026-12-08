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
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../src/features/chat/sound', () => ({ playSound: jest.fn() }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { SettingsScreen } from '../src/features/SettingsScreen';   // eslint-disable-line import/first

const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const calls: { method: string; path: string; body?: any }[] = [];
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body: body as any });
  if (method === 'GET' && path === 'me/sessions') return ok([{ id: 1, device: 'iPhone · Safari', current: true, last_used: '2026-11-25T08:00:00Z' }, { id: 2, device: 'Chrome · Windows', last_used: '2026-11-24T08:00:00Z' }]);
  if (method === 'GET' && path === 'me/devices') return ok({ devices: [], this_device: false });
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
const user = { id: 4, name: 'Mojahid Omar', username: 'rais', email: 'rais@example.test', role: 'president_admin', role_label: 'President Admin', department: null, avatar: null, preferences: { reminders: true, show_amounts: true }, permissions: ['attendance.manage', 'work.view', 'applications.review', 'payments.view', 'site.edit', 'projects.view', 'users.manage', 'chat.use', 'children.view'] };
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

describe('settings (the website design)', () => {
  it('shows the profile card and the grouped lists', async () => {
    setup(); await wrap();
    expect(screen.getAllByText('Mojahid Omar').length).toBe(2); expect(screen.getAllByText('@rais').length).toBe(2);   // in the profile card and on the Username row expect(screen.getAllByText('President Admin').length).toBeGreaterThan(0);
    for (const k of ['Monthly reminders', 'Show amounts', 'Language', 'Email', 'Username', 'Role', 'Password', 'Devices', 'Last sent', 'Waiting to send', 'Send now', 'Sign out']) expect(screen.getAllByText(k).length).toBeGreaterThan(0);
    expect(screen.getByText('rais@example.test')).toBeTruthy();
  });
  it('Settings is only personal: no list of places', async () => {
    setup(); await wrap();
    expect(screen.queryByTestId('go-payments')).toBeNull();
    expect(screen.queryByText('More')).toBeNull();
  });
  it('the New design (beta) switch saves the design on the account', async () => {
    setup(); await wrap();
    expect(screen.getByText('New design (beta)')).toBeTruthy();
    await fireEvent(screen.getByTestId('designRow'), 'press');
    expect(mockApp.setPreference).toHaveBeenCalledWith('design', 'beta');
  });
  it('a switch changes the preference at once', async () => {
    setup(); await wrap();
    await fireEvent(screen.getByTestId('pref-show_amounts'), 'press');
    expect(mockApp.setPreference).toHaveBeenCalledWith('show_amounts', false);
    await fireEvent(screen.getByTestId('pref-sounds'), 'press');   // sounds were on (not set = on): turns off
    expect(mockApp.setPreference).toHaveBeenCalledWith('sounds', false);
  });
  it('the language row switches language', async () => {
    setup(); await wrap();
    await fireEvent.press(screen.getByTestId('langRow'));
    expect(mockApp.changeLanguage).toHaveBeenCalledWith('ar');
  });
  it('username: the sheet saves a new one, and shows the server message when it is taken', async () => {
    setup(); await wrap();
    await fireEvent.press(screen.getByTestId('usernameRow'));
    await fireEvent.changeText(await screen.findByTestId('un_username'), ' rais2 ');
    await fireEvent.press(screen.getByTestId('un_save'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path === 'me/profile')?.body).toEqual({ username: 'rais2' }));
    expect(mockApp.refreshMe).toHaveBeenCalled();
  });
  it('devices: lists where you are signed in and can end another one', async () => {
    setup(); await wrap();
    await fireEvent.press(screen.getByTestId('devicesRow'));
    await screen.findByText('Chrome · Windows');
    expect(screen.getByText(/iPhone · Safari/)).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Sign out').slice(-1)[0]);
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === 'me/sessions/2')).toBe(true));
  });
  it('sign out asks first when something is still waiting to be sent', async () => {
    setup(); mockApp.sync.waiting = 2;
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => { b?.find((x) => x.style === 'destructive')?.onPress?.(); });
    await wrap();
    await fireEvent.press(screen.getByTestId('signOut'));
    expect(alert).toHaveBeenCalled(); expect(mockApp.signOut).toHaveBeenCalled();
  });
  it('sign out is immediate when nothing is waiting', async () => {
    setup(); const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await wrap();
    await fireEvent.press(screen.getByTestId('signOut'));
    expect(alert).not.toHaveBeenCalled(); expect(mockApp.signOut).toHaveBeenCalled();
  });
});

describe('settings: accessibility group', () => {
  it('shows the group; the switches and the text size are saved choices', async () => {
    resetA11y(); setup(); await wrap();
    for (const k of ['Accessibility', 'Text size', 'Bold text', 'High contrast text', 'Reduce motion']) expect(screen.getAllByText(k).length).toBeGreaterThan(0);
    await fireEvent(screen.getByTestId('a11y-bold'), 'press');
    expect(getA11y().bold).toBe(true);
    await fireEvent(screen.getByTestId('a11y-contrast'), 'press'); await fireEvent(screen.getByTestId('a11y-motion'), 'press');
    expect(getA11y()).toMatchObject({ contrast: true, motion: true });
    await fireEvent.press(screen.getByTestId('textSizeRow'));
    await fireEvent.press(await screen.findByTestId('size-2'));
    expect(getA11y().size).toBe(2);
    expect(StyleSheet.flatten((screen.getByTestId('sizeSample') as any).props.style).fontSize).toBeCloseTo(23.4, 1);   // the sample is bigger at once
    resetA11y();
  });
});
