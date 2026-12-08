/**
 * Renders every main section and every opened screen, for every demo role, with REAL answers from a staging server (fictional data).
 * It fails on: a screen that throws, React errors in the console, a server error (4xx/5xx) on a screen the role may open,
 * and text that shows a programming slip ("undefined", "NaN", "[object Object]", "Invalid Date").
 *   ACF_STAGING_API=http://127.0.0.1:8000/api/ npx jest -c jest.liveui.config.js
 */
import React from 'react';
import { Alert, Linking, Share } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { createRequest } from '../src/api/client';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { RequestFn, User } from '../src/data/types';
import { setLang } from '../src/i18n';
import { allowed } from '../src/auth/menu';
import { NavProvider, type Nav, type Route } from '../src/nav/stack';
import { nodeFetch } from './nodeFetch';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: async () => ({ canceled: true }), launchCameraAsync: async () => ({ canceled: true }), getCameraPermissionsAsync: async () => ({ granted: true }), requestCameraPermissionsAsync: async () => ({ granted: true }), CameraType: {} }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: async () => ({ canceled: true }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(n).fill(7) }));
jest.mock('expo-audio', () => ({ setAudioModeAsync: async () => undefined, createAudioPlayer: jest.fn(), useAudioRecorder: () => ({ prepareToRecordAsync: async () => undefined, record: jest.fn(), stop: async () => undefined, getStatus: () => ({ durationMillis: 0 }), uri: null }), useAudioRecorderState: () => ({ durationMillis: 0 }), getRecordingPermissionsAsync: async () => ({ granted: true }), requestRecordingPermissionsAsync: async () => ({ granted: true }), AudioQuality: {}, IOSOutputFormat: {} }));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), addNotificationResponseReceivedListener: () => ({ remove: jest.fn() }), getLastNotificationResponseAsync: async () => null, AndroidImportance: {} }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
// eslint-disable-next-line import/first
import { RouteView, Section } from '../src/nav/Shell';

const BASE = process.env.ACF_STAGING_API as string;
const d = BASE ? describe : describe.skip;
const ROLES = ['president', 'aytam', 'finance', 'projects', 'education', 'hr', 'family', 'maintenance', 'security', 'system'];
const SLIPS = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date|\{\{|\bnull\b/;

const problems: string[] = [];
let failures: string[] = [];          // server answers >= 400 during the current screen
let consoleErrors: string[] = [];
let calls = 0;
const seen: string[] = [];

function textOf(node: any): string[] {
  if (node == null) return [];
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textOf);
  const own: string[] = [];
  for (const k of ['placeholder', 'accessibilityLabel', 'value']) if (typeof node.props?.[k] === 'string') own.push(node.props[k]);
  return [...own, ...textOf(node.children)];
}
function spinning(node: any): boolean {
  if (!node || typeof node === 'string') return false;
  if (Array.isArray(node)) return node.some(spinning);
  return node.type === 'ActivityIndicator' || spinning(node.children);
}
async function settle() {
  for (let i = 0; i < 60; i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
    if (!spinning(screen.toJSON()) && i > 3) break;
  }
}

d('every screen with real data', () => {
  beforeAll(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.spyOn(Linking, 'openURL').mockImplementation(async () => undefined);
    jest.spyOn(Share, 'share').mockImplementation(async () => ({ action: 'dismissedAction' }) as any);
    const orig = console.error;
    jest.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { const m = a.map(String).join(' '); if (!/not wrapped in act|act\(\.\.\.\)/.test(m)) consoleErrors.push(m.slice(0, 300)); void orig; });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => {
    if (seen.length) console.log(seen.join('\n'));
    if (problems.length) console.log(`\n${problems.length} problem(s):\n${problems.join('\n')}`);
    expect(problems).toEqual([]);
  });

  for (const who of ROLES) {
    it(`${who}: every section and screen opens without errors`, async () => {
      setLang('en');
      const login = await nodeFetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: `${who}@insania.test`, password: 'DemoPass#2026', device_name: 'jest-ui' }) });
      const lj = JSON.parse(await login.text());
      if (!lj.data) { problems.push(`[${who}] sign-in failed: ${lj.message}`); return; }
      const token = lj.data.token as string;
      const raw = createRequest({ base: () => BASE, token: () => token, deviceToken: () => '', partner: () => 'dar_al_ber', fetchImpl: nodeFetch as any });
      const me = JSON.parse(await (await nodeFetch(`${BASE}me`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } })).text()).data as User;
      const perms = me.permissions ?? [];
      const request: RequestFn = async (method, path, body, extra) => {
        calls++;
        const r = await raw(method, path, body, extra);
        const expected = r.status === 404 && /^attendance\/records\?month=/.test(path);   // this account is not linked to an employee: the screen says so
        // newer than the local demo server (they are on the live server, UPDATE-118…149): the screens handle a missing answer quietly
        const newer = r.status === 404 && /^(attendance\/requests|me\/name-request)/.test(path);
        // a person with no card on the website: the Settings row is simply not shown
        const noCard = r.status === 403 && path === 'site/team/me';
        if (r.status >= 400 && !expected && !newer && !noCard) failures.push(`${method} ${path} -> ${r.status} ${(r.json?.message ?? '').slice(0, 80)}`);
        return r;
      };
      let n = 0;
      const engine = new Engine({ store: new MemoryStore(), request, getUser: () => me, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `ui${++n}abcdefgh`, debounceMs: 1e9 });
      const partners = (await engine.get<any[]>('partners', { cache: false }).catch(() => ({ data: [] }))).data ?? [];
      Object.assign(mockApp, {
        ready: true, lang: 'en', user: me, online: true, newDevice: null, engine, partner: 'dar_al_ber', partners, unread: 0, notices: 0, lastDownload: null,
        sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false },
        can: (p: string) => perms.includes(p), setNotices: jest.fn(), selectPartner: jest.fn(), signIn: jest.fn(), signOut: jest.fn(), changeLanguage: jest.fn(),
        trustThisDevice: jest.fn(), dismissNewDevice: jest.fn(), refreshMe: jest.fn(), downloadForOffline: jest.fn(async () => true),
        privateSource: (p: string) => ({ uri: BASE + p, headers: { Authorization: `Bearer ${token}` } }), keepFile: jest.fn(async (u: string) => u),
        download: jest.fn(), savedFiles: jest.fn(async () => []), deleteSaved: jest.fn(), openFile: jest.fn(),
      });
      const pushed: Route[] = [];
      const nav: Nav = { push: (r) => pushed.push(r), pop: jest.fn(), replace: (r) => pushed.push(r), openSection: jest.fn() };

      const check = async (label: string, ui: React.ReactElement) => {
        failures = []; consoleErrors = []; calls = 0;
        try {
          await render(<NavProvider value={nav}>{ui}</NavProvider>);
          await settle();
          const words = textOf(screen.toJSON()).join(' | ');
          if (process.env.UI_TRACE) seen.push(`[${who}] ${label}: ${calls} calls, ${words.length} chars: ${process.env.UI_TRACE === 'full' ? words : words.slice(0, 160)}`);
          const slip = SLIPS.exec(words);
          if (slip) problems.push(`[${who}] ${label}: shows "${slip[0]}" … ${words.slice(Math.max(0, slip.index - 60), slip.index + 40)}`);
          if (process.env.UI_PRESS) {
            // press every button once (dialogs that ask "are you sure?" are answered with nothing, so nothing is deleted)
            const done = new Set<string>();
            for (let i = 0; i < 30; i++) {
              const btns = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('tab')];
              const next = btns.find((b) => { const k = `${b.props.accessibilityLabel ?? ''}|${b.props.testID ?? ''}|${textOf(b.children as any).join('').slice(0, 40)}`; if (done.has(k)) return false; done.add(k); return true; });
              if (!next) break;
              const name = [...done].pop();
              if (/sign ?out|log ?out|backup|clock (in|out)|tsjil|تسجيل الخروج/i.test(name ?? '')) continue;
              const before = failures.length + consoleErrors.length;
              try { await fireEvent.press(next); await act(async () => { await new Promise((r) => setTimeout(r, 250)); }); }
              catch (e: any) { problems.push(`[${who}] ${label}: pressing "${name}" crashed: ${String(e?.message ?? e).slice(0, 160)}`); }
              if (failures.length + consoleErrors.length > before) problems.push(`[${who}] ${label}: after pressing "${name}": ${[...failures, ...consoleErrors].slice(-1)[0]}`);
            }
            failures = failures.filter((f) => !/-> (422|409|429)/.test(f));
          }
        } catch (e: any) {
          problems.push(`[${who}] ${label}: crashed: ${String(e?.message ?? e).slice(0, 200)}`);
        }
        for (const f of failures) problems.push(`[${who}] ${label}: server said ${f}`);
        for (const c of consoleErrors) problems.push(`[${who}] ${label}: console error: ${c}`);
        await cleanup();
      };

      for (const m of allowed(perms)) await check(`section ${m.id}`, <Section id={m.id} open={() => undefined} />);

      // opened screens, with real ids from this role's own lists
      const first = async (p: string, pick: (d: any) => any) => { try { return pick((await engine.get<any>(p, { cache: false })).data); } catch { return undefined; } };
      const routes: Route[] = [{ name: 'notifications' }, { name: 'setup' }];
      if (perms.includes('children.view')) {
        routes.push({ name: 'people' }, { name: 'partner', code: 'dar_al_ber' });
        const kid = await first('children', (d) => d?.[0]?.id);
        if (kid) routes.push({ name: 'person', id: kid }, { name: 'report', id: kid });
        if (perms.includes('children.manage') || perms.includes('children.create')) routes.push({ name: 'orphanForm' }, ...(kid ? [{ name: 'orphanForm' as const, id: kid }] : []));
      }
      if (perms.includes('applications.review')) { const a = await first('applications', (d) => d?.items?.[0]?.id); if (a) routes.push({ name: 'application', id: a }); }
      if (perms.includes('education.view')) {
        routes.push({ name: 'education' });
        const tch = await first('edu/teachers', (d) => d?.[0]?.id); if (tch) routes.push({ name: 'teacher', id: tch });
        const ins = await first('edu/institutions', (d) => d?.[0]?.id); if (ins) routes.push({ name: 'place', id: ins });
        const cur = await first('edu/curricula', (d) => d?.[0]?.id); if (cur) routes.push({ name: 'curriculum', id: cur });
        if (perms.includes('education.manage')) routes.push({ name: 'eduNew', kind: 'teacher' }, { name: 'eduNew', kind: 'institution' }, { name: 'eduNew', kind: 'curriculum' });
      }
      if (perms.includes('chat.use') || perms.includes('chat.guest')) {
        const convs: any[] = (await first('chat/conversations', (d) => d)) ?? [];
        if (convs[0]) routes.push({ name: 'room', id: convs[0].id });
        const grp = convs.find((c) => c.type === 'group' || c.type === 'general'); if (grp) routes.push({ name: 'chatInfo', id: grp.id });
        if (perms.includes('chat.use')) routes.push({ name: 'newGroup' });
      }
      for (const r of routes) await check(`screen ${r.name}${'id' in r && r.id ? ` #${r.id}` : ''}${'kind' in r ? ` ${r.kind}` : ''}`, <RouteView route={r} />);
      engine.stop();
    });
  }
});
