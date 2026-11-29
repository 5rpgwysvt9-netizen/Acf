import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { FileRef, HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { limitsBody } from '../src/features/admin/limits';
import { blockBody, chartBars, device, flag, looksLikeIp, num } from '../src/features/admin/security';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(n).map((_, i) => (i * 29 + 7) % 251) }));
const mockCopy = jest.fn(async (_s: string) => true);
jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockCopy(s) }));
const mockPick = jest.fn<Promise<unknown>, unknown[]>();
jest.mock('expo-document-picker', () => ({ getDocumentAsync: (...a: unknown[]) => (mockPick as (...x: unknown[]) => unknown)(...a) }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { SystemScreen } from '../src/features/admin/SystemScreen';   // eslint-disable-line import/first
import { UpdatesScreen } from '../src/features/admin/UpdatesScreen';   // eslint-disable-line import/first
import { SecurityScreen } from '../src/features/admin/SecurityScreen';   // eslint-disable-line import/first

describe('limits', () => {
  const ranges = { attempts_per_minute: { min: 3, max: 30, default: 5 } } as any;
  const all = (v: string) => Object.fromEntries(['attempts_per_minute', 'lockout_attempts', 'lockout_minutes', 'login_per_minute', 'api_per_minute_user', 'api_per_minute_ip', 'idle_minutes_privileged', 'idle_minutes_default', 'max_hours_privileged', 'max_hours_default', 'remember_days_privileged', 'remember_days'].map((k) => [k, v]));
  it('a value outside its safe range is found before it is sent', () => {
    expect(limitsBody({ ...all('10'), attempts_per_minute: '2' }, ranges)).toEqual({ bad: 'attempts_per_minute' });
    expect(limitsBody({ ...all('10'), attempts_per_minute: '31' }, ranges)).toEqual({ bad: 'attempts_per_minute' });
    expect(limitsBody({ ...all('10'), api_per_minute_ip: '' }, ranges)).toEqual({ bad: 'api_per_minute_ip' });
    expect((limitsBody(all('10'), ranges) as any).body.attempts_per_minute).toBe(10);
  });
});

describe('security helpers', () => {
  it('flags, devices, numbers', () => {
    expect(flag('PH')).toBe('🇵🇭'); expect(flag(null)).toBe(''); expect(flag('x')).toBe('');
    expect(device('Mozilla/5.0 (iPhone; CPU iPhone OS 17) AppleWebKit Safari/605')).toBe('iPhone · Safari');
    expect(device('curl/8.5.0')).toBe('curl'); expect(device(null)).toBe('?');
    expect(num(1234567)).toBe('1.2M'); expect(num(12000)).toBe('12K'); expect(num(950)).toBe('950'); expect(num(null)).toBe('0');
  });
  it('chart names every third hour, or the days', () => {
    const hours = Array.from({ length: 24 }, (_, i) => ({ t: new Date(2026, 10, 24, i).toISOString(), requests: i }));
    const b = chartBars(hours, false, 'en');
    expect(b.filter((x) => x[0]).length).toBe(8); expect(b[3][1]).toBe(3);
    const days = Array.from({ length: 7 }, (_, i) => ({ t: new Date(2026, 10, 18 + i).toISOString(), requests: 1 }));
    expect(chartBars(days, true, 'en').every((x) => x[0] !== '')).toBe(true);
  });
  it('ip typing mistakes and the block body', () => {
    expect(looksLikeIp('203.0.113.7')).toBe(true); expect(looksLikeIp('999.1.1.1')).toBe(false); expect(looksLikeIp('2001:db8::1')).toBe(true); expect(looksLikeIp('hello')).toBe(false);
    expect(blockBody(' 1.2.3.4 ', ' bot ', '7', false)).toEqual({ ip: '1.2.3.4', reason: 'bot', days: 7 });
    expect(blockBody('1.2.3.4', '', '', true)).toEqual({ ip: '1.2.3.4', reason: null, days: null, confirm: true });
  });
});

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const bad = (status: number, json: object): HttpResult => ({ status, ok: false, json, text: '' });
const now = new Date();
const traffic = (range: string) => ({ range, my_ip: '10.0.0.1', cloudflare: false, via_cloudflare: false, daily: false,
  settings: { logging: true, blocking: true, retention_days: 30, alerts: true, alert_failed: 10, alert_refused: 50 },
  totals: { requests: 1138, visitors: 2, countries: 1, signins: 152, failed: 3, blocked: 1, throttled: 18 },
  series: Array.from({ length: 24 }, (_, i) => ({ t: new Date(now.getFullYear(), now.getMonth(), now.getDate(), i).toISOString(), requests: i * 3, blocked: 0 })),
  countries: [{ code: 'PH', requests: 1000, visitors: 1 }], paths: [{ path: '/api/login', requests: 166 }],
  visitors: [{ ip: '10.0.0.1', country: 'PH', requests: 900, signins: 5, failed: 0, blocked_requests: 0, throttled: 0, first_at: now.toISOString(), last_at: now.toISOString(), is_blocked: false }, { ip: '198.51.100.9', country: null, requests: 238, signins: 0, failed: 3, blocked_requests: 1, throttled: 0, first_at: now.toISOString(), last_at: now.toISOString(), is_blocked: false }],
  events: [{ id: 1, at: now.toISOString(), ip: '198.51.100.9', country: null, kind: 'login_failed', method: 'POST', path: '/api/login', status: 422, user_agent: 'curl/8', signed_in: false }] });
const calls: { method: string; path: string; body?: any; files?: FileRef[] }[] = [];
let blockAnswer: 'ok' | 'in_use' = 'ok';
let netOn = true;
const request: RequestFn = async (method, path, rawBody, extra) => {
  const body = rawBody as any; calls.push({ method, path, body, files: extra?.files });
  if (method === 'GET') {
    if (path === 'system/health') return ok({ status: 'ok', checks: { database: true, storage_writable: true }, versions: { php: '8.3.6', laravel: '10.50' }, environment: 'local' });
    if (path === 'system/security') return ok({ checks: [{ key: 'https', ok: false }, { key: 'debug_off', ok: true }], limits: { idle_minutes: { privileged: 60 }, max_hours: { privileged: 8 }, lockout: { attempts: 10, minutes: 15 } }, attention: 1 });
    if (path === 'system/settings') return ok({ org_name: 'Al Insania', currency: 'AED' });
    if (path === 'system/limits') return ok({ values: Object.fromEntries(['attempts_per_minute', 'lockout_attempts', 'lockout_minutes', 'login_per_minute', 'api_per_minute_user', 'api_per_minute_ip', 'idle_minutes_privileged', 'idle_minutes_default', 'max_hours_privileged', 'max_hours_default', 'remember_days_privileged', 'remember_days'].map((k) => [k, 10])), ranges: Object.fromEntries(['attempts_per_minute', 'lockout_attempts', 'lockout_minutes', 'login_per_minute', 'api_per_minute_user', 'api_per_minute_ip', 'idle_minutes_privileged', 'idle_minutes_default', 'max_hours_privileged', 'max_hours_default', 'remember_days_privileged', 'remember_days'].map((k) => [k, { min: 3, max: 100, default: 10 }])) });
    if (path === 'system/president-admin') return ok({ id: 4, name: 'President Admin', email: 'p@x.org', active: true });
    if (path === 'system/api-keys') return ok([{ id: 1, name: 'Dar Al Ber', prefix: 'acf_ab12', active: true, expires_at: '2027-01-01T00:00:00Z' }]);
    if (path === 'system/cloudflare') return ok({ connected: false });
    if (path === 'system/updates') return ok({ build: 'b-123', key_fingerprint: '48A2D55C', website_folder_found: true, undo_id: 'h1', history: [{ id: 'h1', name: 'Fix', version: '1.2', build: 'b-122', at: '2026-11-20T10:00:00Z', status: 'applied' }] });
    if (path.startsWith('system/traffic?range=')) return ok(traffic(path.split('=')[1]));
    if (path === 'system/traffic/blocks') return ok({ blocks: [{ id: 7, ip: '203.0.113.5', active: true, expires_at: null, reason: 'bot', by: 'System', cloudflare: { status: 'failed', error: 'no access' } }] });
    if (path.startsWith('system/traffic/cloudflare')) return ok({ connected: false });
    if (path.startsWith('system/traffic/address')) return ok({ ip: '198.51.100.9', is_me: false, cloudflare: false, requests: 238, signins: 0, failed: 3, blocked_requests: 1, throttled: 0, first_at: now.toISOString(), last_at: now.toISOString(), countries: [], devices: ['curl/8'], accounts_7d: 0, block: null, events: [] });
  }
  if (method === 'POST' && path === 'system/api-keys') return ok({ key: 'acf_secretkey_123' });
  if (method === 'POST' && path === 'system/traffic/blocks') return blockAnswer === 'in_use' && !body.confirm ? bad(409, { code: 'IP_IN_USE', message: '3 accounts signed in from this address.' }) : ok({ id: 8 });
  if (method === 'POST' && path === 'system/updates/check') return ok({ id: 'p1', name: 'Fix login', version: '1.3', build: 'b-124', current_build: 'b-123', notes: 'Small fix', add: 1, change: 2, delete: 0, database_changes: true, files: [{ path: 'app/A.php', op: 'change' }] });
  if (method === 'POST' && path === 'system/updates/auto') return ok({ version: '1.3', from_build: 'b-123', build: 'b-124' });
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(perms: string[], online = true) {
  calls.length = 0; netOn = online; blockAnswer = 'ok'; let n = 0;
  const user = { id: 1, name: 'System', role: 'system_admin', permissions: perms, preferences: {} };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online, lang: 'en', partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });
const ALL = ['system.health', 'system.settings', 'system.first_admin', 'system.api_keys', 'system.cloudflare', 'system.updates', 'system.traffic'];

describe('system', () => {
  it('shows health, what needs attention, settings, the President Admin and the keys', async () => {
    setup(ALL);
    await wrap(<SystemScreen />);
    await screen.findByText('Health');
    expect(screen.getByText('8.3.6')).toBeTruthy();
    await screen.findByText('Security check');
    expect(screen.getByText('Needs attention')).toBeTruthy();
    await screen.findAllByText('President Admin');
    await screen.findByText('Dar Al Ber');
    expect(screen.getByTestId('cfConnect')).toBeTruthy();
  });
  it('Admin Maintenance sees only the health (no settings, limits, keys)', async () => {
    setup(['system.health']);
    await wrap(<SystemScreen />);
    await screen.findByText('Health');
    expect(screen.queryByText('Partner keys')).toBeNull();
    expect(screen.queryByTestId('saveSettings')).toBeNull();
  });
  it('saves the organisation name and currency (upper case)', async () => {
    setup(ALL);
    await wrap(<SystemScreen />);
    await fireEvent.changeText(await screen.findByTestId('s_currency'), 'php');
    await fireEvent.press(screen.getByTestId('saveSettings'));
    await waitFor(() => expect(calls.some((c) => c.path === 'system/settings' && c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ org_name: 'Al Insania', currency: 'PHP' });
  });
  it('limits: your password is needed, and a value out of range is stopped with its range', async () => {
    setup(ALL);
    await wrap(<SystemScreen />);
    await fireEvent.press(await screen.findByTestId('saveLimits'));
    expect(screen.getAllByText('Required').length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByTestId('lm_pw'), 'mine');
    await fireEvent.changeText(screen.getByTestId('lm_attempts_per_minute'), '1');
    await fireEvent.press(screen.getByTestId('saveLimits'));
    expect(screen.getAllByText('Allowed 3 to 100 (usual 10)')).toHaveLength(10);   // this field shows it as its error; nine of the other fields show it as their hint (two add a longer note)
    expect(calls.filter((c) => c.path === 'system/limits' && c.method === 'PATCH')).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('lm_attempts_per_minute'), '12');
    await fireEvent.press(screen.getByTestId('saveLimits'));
    await waitFor(() => expect(calls.some((c) => c.path === 'system/limits' && c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.path === 'system/limits' && c.method === 'PATCH')!.body).toMatchObject({ attempts_per_minute: 12, admin_password: 'mine' });
  });
  it('a new partner key is shown once, with a copy button', async () => {
    setup(ALL);
    await wrap(<SystemScreen />);
    await fireEvent.press(await screen.findByTestId('addKey'));
    await fireEvent.changeText(await screen.findByTestId('k_name'), 'Sharjah');
    await fireEvent.press(screen.getByTestId('keyGo'));
    await screen.findByText('acf_secretkey_123');
    expect(screen.getByText('Copy the key now. It cannot be shown again.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('copyKey'));
    expect(mockCopy).toHaveBeenCalledWith('acf_secretkey_123');
  });
  it('connect Cloudflare needs the token and your password', async () => {
    setup(ALL);
    await wrap(<SystemScreen />);
    await fireEvent.press(await screen.findByTestId('cfConnect'));
    expect(screen.getByText('Required')).toBeTruthy();
    expect(calls.filter((c) => c.path === 'system/cloudflare' && c.method === 'POST')).toHaveLength(0);
  });
  it('offline it says it needs a connection', async () => {
    setup(ALL, false);
    await wrap(<SystemScreen />);
    expect((await screen.findAllByText('This needs an internet connection.', { exact: false })).length).toBeGreaterThan(0);
  });
});

describe('updates', () => {
  it('shows the version and history; checking a patch lists what it will change, then applies it', async () => {
    setup(ALL);
    await wrap(<UpdatesScreen />);
    await screen.findByText('b-123');
    expect(screen.getByText('Fix · 1.2')).toBeTruthy();
    expect(screen.getByTestId('undo-h1')).toBeTruthy();
    mockPick.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///c/p.zip', name: 'p.zip', mimeType: 'application/zip' }] }).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///c/p.sig', name: 'p.sig' }] });
    await fireEvent.press(screen.getByTestId('pickZip'));
    await screen.findByText('p.zip');
    await fireEvent.press(screen.getByTestId('updMore'));
    await fireEvent.press(screen.getByTestId('pickSig'));
    await screen.findByText('p.sig');
    await fireEvent.press(screen.getByTestId('updCheck'));
    await screen.findByText('Fix login · 1.3');
    expect(calls.find((c) => c.path === 'system/updates/check')!.files!.map((f) => f.field)).toEqual(['patch', 'signature']);
    expect(screen.getByText('It also changes the database (a small new table or column).')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('updApply'));
    await waitFor(() => expect(calls.some((c) => c.path === 'system/updates/p1/apply')).toBe(true));
  });
  it('checking needs both files; the one-file update needs only the zip', async () => {
    setup(ALL);
    await wrap(<UpdatesScreen />);
    await fireEvent.press(await screen.findByTestId('updMore'));
    await fireEvent.press(screen.getByTestId('updCheck'));
    expect(screen.getByText('Choose both files.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('updAuto'));
    expect(screen.getByText('Choose the update file.')).toBeTruthy();
    mockPick.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///c/one.zip', name: 'one.zip' }] });
    expect(screen.getAllByText('No files chosen yet.').length).toBe(2);
    await fireEvent.press(screen.getAllByText('Choose a file')[0]);
    await screen.findByText('one.zip');
    await fireEvent.press(screen.getByTestId('updAuto'));
    await screen.findByText('✓ Updated to 1.3.');
    expect(calls.find((c) => c.path === 'system/updates/auto')!.files).toHaveLength(1);
  });
});

describe('security', () => {
  it('shows the numbers, the chart, countries, busiest addresses, events and blocks', async () => {
    setup(ALL);
    await wrap(<SecurityScreen />);
    await screen.findByText('Requests per hour');
    expect(screen.getByText('1,138')).toBeTruthy();
    expect(screen.getAllByText('/api/login', { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getByText('10.0.0.1 (You)')).toBeTruthy();
    expect(screen.getByText('203.0.113.5')).toBeTruthy();
    expect(screen.getByText('Only in the app. Cloudflare: no access')).toBeTruthy();
    expect(screen.getByText('Connect Cloudflare in System → Cloudflare to see Cloudflare\'s figures here and to block addresses at Cloudflare too.')).toBeTruthy();
  });
  it('blocking an address by hand; a warning about shared addresses asks to confirm', async () => {
    setup(ALL); blockAnswer = 'in_use';
    await wrap(<SecurityScreen />);
    await fireEvent.press(await screen.findByTestId('blockBtn'));
    await fireEvent.changeText(await screen.findByTestId('sc_f_ip'), '198.51.100.9');
    await fireEvent.press(screen.getByTestId('blockGo'));
    await screen.findByText('3 accounts signed in from this address.');
    expect(screen.getByText('Block anyway')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('blockGo'));
    await waitFor(() => expect(calls.filter((c) => c.method === 'POST' && c.path === 'system/traffic/blocks')).toHaveLength(2));
    expect(calls.filter((c) => c.path === 'system/traffic/blocks' && c.method === 'POST')[1].body).toMatchObject({ ip: '198.51.100.9', confirm: true });
  });
  it('unblock, and a setting switch, go to the server', async () => {
    setup(ALL);
    await wrap(<SecurityScreen />);
    await fireEvent.press(await screen.findByTestId('unblock-7'));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === 'system/traffic/blocks/7')).toBe(true));
    await fireEvent(screen.getByTestId('sw-logging'), 'valueChange', false);
    await waitFor(() => expect(calls.some((c) => c.path === 'system/traffic/settings')).toBe(true));
    expect(calls.find((c) => c.path === 'system/traffic/settings')!.body).toEqual({ logging: false });
  });
  it('an address opens with its details and a Block button', async () => {
    setup(ALL);
    await wrap(<SecurityScreen />);
    await fireEvent.press(await screen.findByText('198.51.100.9 · Unknown'.replace(' · Unknown', ''), { exact: false }).catch(async () => (await screen.findAllByText('198.51.100.9', { exact: false }))[0]));
    await screen.findByTestId('addrBlock');
  });
});
