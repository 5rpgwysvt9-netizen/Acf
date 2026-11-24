import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { makePassword, looksStrong } from '../src/features/admin/password';
import { addBody, editBody, validEmail, type UserRow } from '../src/features/admin/users';
import { setupTarget } from '../src/features/admin/setup';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); return a; } }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { AccountsScreen } from '../src/features/admin/AccountsScreen';   // eslint-disable-line import/first
import { SetupScreen } from '../src/features/admin/SetupScreen';   // eslint-disable-line import/first

describe('password generator', () => {
  it('always upper, lower and a number, 16 long, no runs or sequences, over many tries', () => {
    for (let i = 0; i < 300; i++) {
      const p = makePassword(() => { const a = new Uint8Array(16); for (let j = 0; j < 16; j++) a[j] = Math.floor(Math.random() * 256); return a; });
      expect(p).toHaveLength(16); expect(looksStrong(p)).toBe(true);
      expect(/(.)\1{3,}/.test(p)).toBe(false); expect(/0123|1234|abcd|qwer|asdf|zxcv/i.test(p)).toBe(false);
    }
  });
  it('skips a bad draw (a run of one sign) and tries again', () => {
    let n = 0;
    const p = makePassword(() => (n++ === 0 ? new Uint8Array(16).fill(7) : Uint8Array.from({ length: 16 }, (_, i) => (i * 37 + 11) % 251)));
    expect(n).toBe(2); expect(/(.)\1{3,}/.test(p)).toBe(false);
  });
  it('the rule shown as a hint', () => { expect(looksStrong('Abcdefgh1jkl')).toBe(true); expect(looksStrong('short1A')).toBe(false); expect(looksStrong('alllowercase123')).toBe(false); });
});

describe('account bodies', () => {
  const u: UserRow = { id: 7, name: 'Aisha', email: 'a@x.org', username: 'aisha', role: 'staff', department: 'aytam', active: true, access: ['chat.use'] };
  const base = { role: 'staff', username: 'aisha', department: 'aytam', active: true, access: ['chat.use'], accessTouched: false, confirm: 'pw' };
  it('only what changed is sent, with your own password', () => {
    expect(editBody(u, base, false)).toBeNull();
    expect(editBody(u, { ...base, department: 'finance' }, false)).toEqual({ department_key: 'finance', confirm_password: 'pw' });
    expect(editBody(u, { ...base, active: false }, false)).toEqual({ active: false, confirm_password: 'pw' });
    expect(editBody(u, { ...base, accessTouched: true, access: ['chat.use', 'projects.view'] }, false)).toMatchObject({ access: ['chat.use', 'projects.view'] });
    expect(editBody(u, { ...base, username: 'Aisha' }, false)).toBeNull();   // same name, other case
  });
  it('you cannot switch yourself off, and a role change brings the department', () => {
    expect(editBody(u, { ...base, active: false }, true)).toBeNull();
    expect(editBody(u, { ...base, role: 'security_admin' }, false)).toEqual({ role: 'security_admin', confirm_password: 'pw' });
    expect(editBody({ ...u, role: 'security_admin', department: null }, { ...base, role: 'staff', department: 'hr' }, false)).toMatchObject({ role: 'staff', department_key: 'hr' });
  });
  it('a new account', () => {
    expect(addBody({ name: ' Zayd ', email: 'z@x.org', username: '', role: 'staff', department: 'hr', password: 'P', confirm: 'c', access: ['chat.use'] })).toEqual({ name: 'Zayd', email: 'z@x.org', role: 'staff', password: 'P', confirm_password: 'c', department_key: 'hr', access: ['chat.use'] });
    expect(addBody({ name: 'M', email: 'm@x.org', username: 'mm', role: 'admin_maintenance', department: 'hr', password: 'P', confirm: 'c', access: null })).toEqual({ name: 'M', email: 'm@x.org', username: 'mm', role: 'admin_maintenance', password: 'P', confirm_password: 'c' });
    expect(validEmail('a@b.co')).toBe(true); expect(validEmail('a@b')).toBe(false); expect(validEmail('a b@c.d')).toBe(false);
  });
  it('setup steps lead to the right place', () => {
    expect(setupTarget('sheet:president_admin')).toEqual({ kind: 'sheet', role: 'president_admin' });
    expect(setupTarget('users.html?add=1&role=staff&dept=finance')).toEqual({ kind: 'addUser', role: 'staff', dept: 'finance' });
    expect(setupTarget('people.html?add=1')).toEqual({ kind: 'orphanForm' });
    expect(setupTarget('system.html')).toEqual({ kind: 'section', id: 'system' });
    expect(setupTarget('website.html')).toEqual({ kind: 'section', id: 'website' });
    expect(setupTarget('unknown.html')).toEqual({ kind: 'section', id: 'dashboard' });
  });
});

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const staff = [
  { id: 2, name: 'Admin Maintenance', email: 'm@x', username: 'maintenance', role: 'admin_maintenance', department: null, active: true },
  { id: 5, name: 'Aytam Staff', email: 'a@x', username: 'aytam', role: 'staff', department: 'aytam', active: true, access: ['chat.use'] },
  { id: 4, name: 'President Admin', email: 'p@x', username: 'president', role: 'president_admin', department: null, active: true },
  { id: 9, name: 'Off Person', email: 'o@x', username: 'off', role: 'staff', department: 'finance', active: false },
];
const catalog = { groups: [{ key: 'orphans', permissions: ['children.view'] }, { key: 'chat', permissions: ['chat.use'] }], defaults: { aytam: ['children.view', 'chat.use'], finance: ['chat.use'], hr: [] } };
const calls: { method: string; path: string; body?: any }[] = [];
let netOn = true;
const request: RequestFn = async (method, path, rawBody) => {
  const body = rawBody as any; calls.push({ method, path, body });
  if (method === 'GET') {
    if (path.startsWith('users?type=staff')) return ok(staff, { page: 1, last_page: 1, counts: { staff: 4, orphan: 12, family: 1 } });
    if (path.startsWith('users?type=orphan')) return ok([{ id: 30, name: 'Zayd Orphan', email: 'z@x', username: 'zayd', role: 'user', active: true }], { page: 1, last_page: 1, counts: { staff: 4, orphan: 12, family: 1 } });
    if (path === 'users/access-catalog') return ok(catalog);
    if (path === 'setup') return ok({ steps: [{ key: 'president_admin', required: true, done: false, to: 'sheet:president_admin' }, { key: 'org_settings', required: false, done: false, to: 'system.html' }, { key: 'staff_finance', required: false, done: false, to: 'users.html?add=1&role=staff&dept=finance' }], done: 0, total: 3, required_left: 1 });
  }
  if (method === 'POST' && path === 'users') return body.confirm_password === 'mine' ? ok({ id: 50 }) : { status: 422, ok: false, json: { message: 'Wrong password.', errors: { confirm_password: ['Wrong password.'] } }, text: '' };
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(role = 'president_admin', online = true) {
  calls.length = 0; netOn = online; let n = 0;
  const user = { id: 4, name: 'Pres', role, permissions: ['users.manage'], preferences: {} };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online, lang: 'en', partner: 'dar_al_ber', can: () => true, sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('accounts screen', () => {
  it('shows the staff folder with counts; the other folders load only when opened', async () => {
    setup();
    await wrap(<AccountsScreen />);
    await screen.findByText('Aytam Staff');
    expect(screen.getByText('12')).toBeTruthy();
    expect(calls.some((c) => c.path.startsWith('users?type=orphan'))).toBe(false);
    await fireEvent.press(screen.getByTestId('fold-orphan'));
    await screen.findByText('Zayd Orphan');
    expect(calls.some((c) => c.path.startsWith('users?type=orphan'))).toBe(true);
  });
  it('the President account cannot be changed here', async () => {
    setup();
    await wrap(<AccountsScreen />);
    await fireEvent.press(await screen.findByText('President Admin (you)'));
    expect(screen.queryByTestId('saveUser')).toBeNull();
  });
  it('search asks the server by name or username', async () => {
    setup();
    await wrap(<AccountsScreen />);
    await screen.findByText('Aytam Staff');
    await fireEvent.changeText(screen.getByTestId('search'), 'aytam');
    await waitFor(() => expect(calls.some((c) => c.path.includes('q=aytam'))).toBe(true), { timeout: 2000 });
  });
  it('edit: nothing changed closes quietly; a change asks for your own password first', async () => {
    setup();
    await wrap(<AccountsScreen />);
    await fireEvent.press(await screen.findByText('Aytam Staff'));
    await screen.findByTestId('saveUser');
    await fireEvent.press(screen.getByTestId('saveUser'));                   // nothing changed
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await fireEvent.press(await screen.findByText('Aytam Staff'));
    await fireEvent(await screen.findByTestId('e_active'), 'valueChange', false);
    await fireEvent.press(screen.getByTestId('saveUser'));
    expect(screen.getByText('Type your own password to confirm.')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('e_confirm'), 'mine');
    await fireEvent.press(screen.getByTestId('saveUser'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: 'users/5', body: { active: false, confirm_password: 'mine' } });
  });
  it('add: needs a name and a real email, then the password and yours; a wrong password is explained', async () => {
    setup();
    await wrap(<AccountsScreen />);
    await fireEvent.press(await screen.findByTestId('addUser'));
    await fireEvent.press(await screen.findByTestId('next'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('u_name'), 'Zed Finance');
    await fireEvent.changeText(screen.getByTestId('u_email'), 'nope');
    await fireEvent.press(screen.getByTestId('next'));
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('u_email'), 'zed@x.org');
    await fireEvent.press(screen.getByTestId('next'));      // role
    await fireEvent.press(screen.getByTestId('next'));      // access (President, staff)
    await screen.findByText('What this account can open');
    await fireEvent.press(screen.getByTestId('next'));      // sign-in
    await fireEvent.changeText(await screen.findByTestId('u_password'), 'Str0ngPassw0rdX');
    await fireEvent.changeText(screen.getByTestId('u_confirm'), 'wrong');
    await fireEvent.press(screen.getByTestId('createUser'));
    await screen.findAllByText('Wrong password.');
    await fireEvent.changeText(screen.getByTestId('u_confirm'), 'mine');
    await fireEvent.press(screen.getByTestId('createUser'));
    await waitFor(() => expect(calls.filter((c) => c.method === 'POST' && c.path === 'users')).toHaveLength(2));
    expect(calls.filter((c) => c.path === 'users').pop()!.body).toMatchObject({ name: 'Zed Finance', email: 'zed@x.org', role: 'staff', department_key: 'aytam', password: 'Str0ngPassw0rdX', confirm_password: 'mine' });
  });
  it('a Security Admin (not the President) does not see the access ticks', async () => {
    setup('security_admin');
    await wrap(<AccountsScreen />);
    await fireEvent.press(await screen.findByTestId('addUser'));
    await fireEvent.changeText(await screen.findByTestId('u_name'), 'A B');
    await fireEvent.changeText(screen.getByTestId('u_email'), 'a@b.co');
    await fireEvent.press(screen.getByTestId('next'));
    await fireEvent.press(screen.getByTestId('next'));
    expect(screen.queryByText('What this account can open')).toBeNull();
    expect(await screen.findByTestId('createUser')).toBeTruthy();
  });
  it('offline it says it needs a connection', async () => {
    setup('president_admin', false);
    await wrap(<AccountsScreen />);
    await screen.findByText('This needs an internet connection.', { exact: false }).catch(() => screen.findByText('This needs a connection.', { exact: false }));
  });
});

describe('getting started', () => {
  it('lists the steps with progress and leads each to its place', async () => {
    setup();
    await wrap(<SetupScreen />);
    await screen.findByText('Create the President Admin');
    expect(screen.getByText('0 of 3 done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('go-org_settings'));
    expect(nav.openSection).toHaveBeenCalledWith('system');
    await fireEvent.press(screen.getByTestId('go-staff_finance'));
    await screen.findByText('Who is it?', { exact: false });
  });
  it('creates the President Admin with the right route', async () => {
    setup('system_admin');
    await wrap(<SetupScreen />);
    await fireEvent.press(await screen.findByTestId('go-president_admin'));
    await fireEvent.changeText(await screen.findByTestId('sa_name'), 'New President');
    await fireEvent.changeText(screen.getByTestId('sa_email'), 'np@x.org');
    await fireEvent.changeText(screen.getByTestId('sa_password'), 'Str0ngPassw0rdX');
    await fireEvent.press(screen.getByTestId('saGo'));
    await waitFor(() => expect(calls.some((c) => c.path === 'system/president-admin')).toBe(true));
    expect(calls.find((c) => c.path === 'system/president-admin')!.body).toEqual({ name: 'New President', email: 'np@x.org', password: 'Str0ngPassw0rdX' });
  });
});
