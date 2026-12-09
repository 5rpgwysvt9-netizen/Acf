import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { targetFor } from '../src/features/notifications/links';
import { emitLink, onLink } from '../src/features/notifications/linkBus';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { NotificationsScreen, noticeTitle } from '../src/features/notifications/NotificationsScreen';   // eslint-disable-line import/first

describe('notice links', () => {
  it('open the right screen', () => {
    expect(targetFor('room.html?c=4')).toEqual({ route: { name: 'room', id: 4 } });
    expect(targetFor('application.html?id=12')).toEqual({ route: { name: 'application', id: 12 } });
    expect(targetFor('edu-teacher.html?id=9')).toEqual({ route: { name: 'teacher', id: 9 } });
    expect(targetFor('security.html?ip=203.0.113.4')).toEqual({ section: 'security' });
    expect(targetFor('family.html')).toEqual({ section: 'family' });
    expect(targetFor('settings.html')).toEqual({ section: 'settings' });
    expect(targetFor('room.html')).toEqual({ section: 'chat' });
  });
  it('today\'s links (no ".html", NOTIFICATIONS-GUIDE section 4) open the right screen', () => {
    expect(targetFor('application?id=31')).toEqual({ route: { name: 'application', id: 31 } });
    expect(targetFor('photo-update?id=4')).toEqual({ route: { name: 'photoUpdate', id: 4 } });
    expect(targetFor('room?c=12')).toEqual({ route: { name: 'room', id: 12 } });
    expect(targetFor('room?id=12')).toEqual({ route: { name: 'room', id: 12 } });
    expect(targetFor('edu-teacher?id=9')).toEqual({ route: { name: 'teacher', id: 9 } });
    expect(targetFor('security?ip=203.0.113.4')).toEqual({ section: 'security' });
    expect(targetFor('attendance')).toEqual({ section: 'attendance' });
    expect(targetFor('attendance-door')).toEqual({ section: 'attendance' });
    expect(targetFor('settings')).toEqual({ section: 'settings' });
    expect(targetFor('family')).toEqual({ section: 'family' });
    expect(targetFor('/app/application?id=7')).toEqual({ route: { name: 'application', id: 7 } });
    expect(targetFor('something-new?id=3')).toBeNull();
  });
  it('known titles show in Arabic, others as sent', () => {
    expect(noticeTitle('New orphan application', 'ar')).toBe('طلب كفالة يتيم جديد');
    expect(noticeTitle('Contract ending soon · KFT-0012', 'ar')).toBe('عقد على وشك الانتهاء · KFT-0012');
    expect(noticeTitle('3 not arrived', 'ar')).toBe('لم يصل 3');
    expect(noticeTitle('Something else', 'ar')).toBe('Something else');
    expect(noticeTitle('New orphan application', 'en')).toBe('New orphan application');
  });
  it('anything else does nothing (never opened as a web address)', () => {
    for (const u of ['https://evil.example/x', 'javascript:alert(1)', '//evil.example', 'unknown.html', 'room.html?c=abc', 'room.html?c=-3', '', null, undefined]) {
      const t = targetFor(u as string);
      expect(t === null || (u === 'room.html?c=abc' || u === 'room.html?c=-3' ? 'section' in t : false)).toBe(true);
    }
  });
  it('a link that arrives before the Shell is listening is kept, once', () => {
    emitLink('room.html?c=2');
    const got: string[] = [];
    const off = onLink((u) => got.push(u)); off();
    const again: string[] = []; const off2 = onLink((u) => again.push(u)); off2();
    expect(got).toEqual(['room.html?c=2']); expect(again).toEqual([]);
  });
});

const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const iso = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const calls: { method: string; path: string; body?: any }[] = [];
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body: body as any });
  if (method === 'GET' && path === 'notices') return ok({ unread: 3, items: [
    { kind: 'chat', id: 'c5', type: 'chat', unread: true, at: iso(0), count: 2, title: 'Finance team', body: 'Sara: hello', url: 'room.html?c=5' },
    { kind: 'notice', id: 21, type: 'education', unread: true, at: iso(1), count: 1, title: 'Contract ending soon · T-004', body: '12 days left', url: 'edu-teacher.html?id=4' },
    { kind: 'notice', id: 9, type: 'system', unread: false, at: iso(80), count: 1, title: 'Welcome to Al Insania', body: null, url: 'weird.html' },
  ] });
  return ok({ read: true });
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup() {
  calls.length = 0;
  const user = { id: 1, name: 'A', role: 'staff', permissions: ['chat.use'], preferences: {} };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => 'id1abcdefgh', debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', notices: 3, setNotices: jest.fn(), can: () => true, sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('notifications screen', () => {
  it('lists today and earlier; opening the list reads the notices at once, then a tap opens the screen', async () => {
    setup();
    await render(<NavProvider value={nav}><NotificationsScreen /></NavProvider>);
    await screen.findByText('Today');
    expect(screen.getByText('Earlier')).toBeTruthy();
    await waitFor(() => expect(calls.some((c) => c.path === 'notices/read' && JSON.stringify(c.body) === '{}')).toBe(true));
    expect(mockApp.setNotices).toHaveBeenCalledWith(2);   // only the unread chat is left on the bell
    await fireEvent.press(screen.getByTestId('nt-notice-21'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'teacher', id: 4 });
    expect(calls.filter((c) => c.path === 'notices/read')).toHaveLength(1);   // already read: no second call
  });
  it('a chat row opens the room; a notice with an unknown link is not tappable', async () => {
    setup();
    await render(<NavProvider value={nav}><NotificationsScreen /></NavProvider>);
    await fireEvent.press(await screen.findByTestId('nt-chat-c5'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'room', id: 5 });
    await fireEvent.press(screen.getByTestId('nt-notice-9'));
    expect(nav.push).toHaveBeenCalledTimes(1);
  });
  it('there is no Mark all as read button any more', async () => {
    setup();
    await render(<NavProvider value={nav}><NotificationsScreen /></NavProvider>);
    await screen.findByText('Today');
    expect(screen.queryByTestId('ntAll')).toBeNull();
  });
});
