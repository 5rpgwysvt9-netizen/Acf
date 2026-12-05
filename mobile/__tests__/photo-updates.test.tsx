import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { allowed } from '../src/auth/menu';
import { targetFor } from '../src/features/notifications/links';
import { formLink, orphanNo } from '../src/features/photoupdates/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { PhotoUpdatesScreen } from '../src/features/photoupdates/PhotoUpdatesScreen';   // eslint-disable-line import/first
import { PhotoUpdateScreen } from '../src/features/photoupdates/PhotoUpdateScreen';   // eslint-disable-line import/first

const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const row = (o: object) => ({ id: 4, reference: 'UPD-00004', status: 'pending', match: 'one', phone: null, orphan_no: '150003', child: { id: 3, ref: 'ACF-150003', name_en: 'Fatima Noor', name_ar: 'فاطمة' }, photos: 2, answers: 2, how_is: 'Doing well', submitted_at: '2026-12-04T10:00:00Z', reviewed_at: null, ...o });
const routes: Record<string, unknown> = {
  'photo-updates/due': { items: [{ child_id: 3, ref: 'ACF-150003', name_en: 'Fatima Noor', every: 1, last_at: '2026-11-05', due_on: '2026-12-05', days_overdue: 2, waiting: false }], counts: { due: 1, waiting: 0 }, default_every: 1 },
  'photo-updates?status=pending': [row({}), row({ id: 5, reference: 'UPD-00005', match: 'none', child: null, orphan_no: '999999' })],
  'photo-updates?status=approved': [row({ id: 2, reference: 'UPD-00002', status: 'approved' })],
  'photo-updates?status=rejected': [],
  'photo-updates/4': { ...row({}), fields: [{ k: 'grade', value: 'Grade 6', current: 'Grade 5' }, { k: 'city', value: 'Dubai', current: 'Dubai' }], candidates: [], note: null, applied: null },
  'photo-updates/5': { ...row({ id: 5, reference: 'UPD-00005', match: 'none', child: null, orphan_no: '999999', photos: 0 }), fields: [{ k: 'grade', value: 'Grade 1', current: null }], candidates: [], note: null, applied: null },
  'photo-updates/children?q=': [{ id: 7, ref: 'ACF-150007', name_en: 'Omar Said' }],
  'photo-updates/form': { photo_required: true, how_is: true, intro_en: 'Hello', intro_ar: 'مرحبا', fields: [{ k: 'grade', required: false, show_current: false }], askable: ['grade', 'city'] },
};
const calls: { method: string; path: string; body?: any }[] = [];
const request: RequestFn = async (method, path, body) => { calls.push({ method, path, body }); if (method === 'GET' && path in routes) return ok(routes[path]); if (method === 'POST' && path.endsWith('/approve')) return ok({ ...row({ status: 'approved' }), applied: { fields: ['grade'], photos: 1, removed: 0 } }); return ok({}); };
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(perms = ['updates.review', 'updates.form']) {
  calls.length = 0; let n = 0;
  const user = { id: 1, name: 'Aytam', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', partner: 'dar_al_ber', partners: [], can: (p: string) => perms.includes(p), getPref: async () => null, setPref: async () => undefined, privateSource: (p: string) => ({ uri: p, headers: {} }), sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('photo updates: menu, links, numbers', () => {
  it('the menu item shows only with updates.review, and the push link opens the update', () => {
    expect(allowed(['updates.review']).some((m) => m.id === 'photoupdates')).toBe(true);
    expect(allowed(['children.view']).some((m) => m.id === 'photoupdates')).toBe(false);
    expect(targetFor('photo-update?id=4')).toEqual({ route: { name: 'photoUpdate', id: 4 } });
    expect(targetFor('photo-update.html?id=4')).toEqual({ route: { name: 'photoUpdate', id: 4 } });
    expect(targetFor('photo-updates.html')).toEqual({ section: 'photoupdates' });
  });
  it('the form link and the number', () => {
    expect(formLink('https://example.org/server/api/')).toBe('https://example.org/orphan/update');
    expect(orphanNo('150003')).toBe('ACF-150003');
    expect(orphanNo(null)).toBe('');
  });
});

describe('photo updates screens', () => {
  it('three tabs with counts; Waiting lists the updates and "Number not found"; a row opens the detail', async () => {
    setup();
    await wrap(<PhotoUpdatesScreen />);
    expect(await screen.findByText('Due (1)')).toBeTruthy();
    expect(screen.getByText('Waiting (2)')).toBeTruthy();
    expect(screen.getByText('Done (1)')).toBeTruthy();
    expect(screen.getByText('Fatima Noor')).toBeTruthy();
    await fireEvent.press(screen.getByText('Waiting (2)'));
    expect(screen.getByText('Number not found')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('up-4'));
    expect(nav.push).toHaveBeenCalledWith({ name: 'photoUpdate', id: 4 });
    await fireEvent.press(screen.getByText('Done (1)'));
    expect(screen.getByText('UPD-00002', { exact: false })).toBeTruthy();
  });
  it('the menu: form link, edit the form and schedule for everyone (only with updates.form)', async () => {
    setup();
    await wrap(<PhotoUpdatesScreen />);
    await screen.findByText('Due (1)');
    await fireEvent.press(screen.getByTestId('puMenu'));
    expect(screen.getByTestId('puEditForm')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('puSchedule'));
    await fireEvent.press(await screen.findByText('Every 3 months'));
    await fireEvent.press(screen.getByTestId('schedSave'));
    await waitFor(() => expect(calls.find((c) => c.path === 'photo-updates/schedule-all')?.body).toEqual({ every: 3 }));
    await cleanup(); setup(['updates.review']);
    await wrap(<PhotoUpdatesScreen />);
    await screen.findByText('Due (1)');
    await fireEvent.press(screen.getByTestId('puMenu'));
    expect(screen.queryByTestId('puEditForm')).toBeNull();
  });
  it('approve takes over only the ticked answers and photos', async () => {
    setup();
    await wrap(<PhotoUpdateScreen id={4} />);
    expect(await screen.findByText('Fatima Noor')).toBeTruthy();
    expect(screen.getByText('On file: Grade 5')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ans-city'));     // untick the city
    await fireEvent.press(screen.getByTestId('ph-1'));         // untick the second photo
    await fireEvent.press(screen.getByTestId('approve'));
    await waitFor(() => expect(calls.find((c) => c.path === 'photo-updates/4/approve')?.body).toEqual({ fields: ['grade'], photos: [0] }));
  });
  it('an update with no orphan needs one chosen first; then child_id is sent', async () => {
    setup();
    await wrap(<PhotoUpdateScreen id={5} />);
    expect(await screen.findByText('Number not found')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('approve'));
    expect(await screen.findByText('Choose an orphan first.')).toBeTruthy();
    expect(calls.some((c) => c.path.endsWith('/approve'))).toBe(false);
    await fireEvent.press(await screen.findByTestId('pickChild-7'));
    await fireEvent.press(screen.getByTestId('approve'));
    await waitFor(() => expect(calls.find((c) => c.path === 'photo-updates/5/approve')?.body).toMatchObject({ child_id: 7 }));
  });
  it('reject sends the note', async () => {
    setup();
    await wrap(<PhotoUpdateScreen id={4} />);
    await fireEvent.press(await screen.findByTestId('reject'));
    await fireEvent.changeText(screen.getByTestId('rejectNote'), 'Blurry');
    await fireEvent.press(screen.getByTestId('rejectGo'));
    await waitFor(() => expect(calls.find((c) => c.path === 'photo-updates/4/reject')?.body).toEqual({ note: 'Blurry' }));
  });
});
