import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { GROUPS, fieldBody } from '../src/features/orphans/form';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-image-manipulator', () => ({}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
import { PersonScreen } from '../src/features/orphans/PersonScreen';   // eslint-disable-line import/first

const field = (k: string) => GROUPS.flatMap((g) => g.fields).find((f) => f.k === k)!;
const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const bad = (status: number, json: object): HttpResult => ({ status, ok: false, json, text: '' });

describe('one-field body', () => {
  const details = { child_first_en: 'Amina', child_first_ar: 'أمينة', guardian_name: 'Hassan', guardian_phone: '+63 900', guardian_relation: 'Uncle' };
  it('sends only the changed field; a cleared field is null', () => {
    expect(fieldBody(field('city'), ' Pagadian ', details)).toEqual({ body: { city: 'Pagadian' } });
    expect(fieldBody(field('city'), '', details)).toEqual({ body: { city: null } });
  });
  it('numbers and amounts are sent as numbers', () => {
    const n = GROUPS.flatMap((g) => g.fields).find((f) => f.t === 'num')!; const dc = GROUPS.flatMap((g) => g.fields).find((f) => f.t === 'dec')!;
    expect(fieldBody(n, '7', {})).toEqual({ body: { [n.k]: 7 } }); expect(fieldBody(dc, '12.5', {})).toEqual({ body: { [dc.k]: 12.5 } });
  });
  it('the guardian phone goes with the guardian name and relation, as the server takes the guardian as a whole', () => {
    expect(fieldBody(field('guardian_phone'), '+63 911', details)).toEqual({ body: { guardian: { name: 'Hassan', relation: 'Uncle', phone: '+63 911' } } });
    expect(fieldBody(field('guardian_phone'), '', details)).toEqual({ body: { guardian: { name: 'Hassan', relation: 'Uncle' } } });
  });
  it('a guardian with no name yet gets a dash, but a guardian name itself cannot be left empty', () => {
    expect(fieldBody(field('guardian_phone'), '+63 911', {})).toEqual({ body: { guardian: { name: '-', phone: '+63 911' } } });
    const name = { ...field('guardian_phone'), k: 'guardian_name', t: 'text' as const };
    expect('error' in fieldBody(name, '', {})).toBe(true);
  });
  it('the first name can be cleared in one language only while the other one is filled', () => {
    expect(fieldBody(field('child_first_en'), '', details)).toEqual({ body: { child_first_en: null } });
    expect('error' in fieldBody(field('child_first_en'), '', { child_first_ar: '' })).toBe(true);
  });
});

const calls: { method: string; path: string; body?: any }[] = [];
let patchAnswer: 'ok' | 'invalid' = 'ok';
const profile = { id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', name_ar: 'أمينة حسن', status: 'active', age: 12, photos: [], documents: [], personal: { city: 'Pagadian City' },
  details: { child_first_en: 'Amina', child_first_ar: 'أمينة', city: 'Pagadian City', guardian_name: 'Hassan', guardian_phone: '+63 900', guardian_relation: 'Uncle', birth_date: '2014-01-10' }, bank: null, pay_type: '' };
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body: body as any });
  if (method === 'GET' && path === 'children/1') return ok(profile);
  if (method === 'PATCH' && path === 'children/1') return patchAnswer === 'invalid' ? bad(422, { message: 'Check the form', errors: { city: ['Too long'] } }) : ok({});
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(perms: string[]) {
  calls.length = 0; patchAnswer = 'ok'; let n = 0;
  const user = { id: 3, name: 'Aytam', role: 'staff', permissions: perms, preferences: {} };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user as any, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false },
    privateSource: () => ({ uri: '', headers: {} }), keepFile: jest.fn(async (u: string) => u) });
}
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });
const wrap = async () => render(<NavProvider value={nav}><PersonScreen id={1} /></NavProvider>);

describe('profile: edit one field at a time', () => {
  it('tapping a value turns just that row into an editor; Save sends only that field', async () => {
    setup(['children.view', 'children.update']); await wrap();
    await fireEvent.press(await screen.findByTestId('field-city'));
    const input = await screen.findByTestId('f_city');
    expect(input.props.value).toBe('Pagadian City');
    expect(screen.getByTestId('field-child_first_en')).toBeTruthy();   // the other fields stay as rows
    await fireEvent.changeText(input, 'Zamboanga');
    await fireEvent.press(screen.getByTestId('saveField'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ city: 'Zamboanga' }));
    await waitFor(() => expect(screen.queryByTestId('f_city')).toBeNull());   // back to a row after saving
  });
  it('Cancel leaves the value alone and sends nothing', async () => {
    setup(['children.view', 'children.update']); await wrap();
    await fireEvent.press(await screen.findByTestId('field-city'));
    await fireEvent.changeText(await screen.findByTestId('f_city'), 'Elsewhere');
    await fireEvent.press(screen.getByTestId('cancelField'));
    expect(screen.queryByTestId('f_city')).toBeNull(); expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });
  it('the server message shows under that field and the editor stays open', async () => {
    setup(['children.view', 'children.update']); patchAnswer = 'invalid'; await wrap();
    await fireEvent.press(await screen.findByTestId('field-city'));
    await fireEvent.changeText(await screen.findByTestId('f_city'), 'x');
    await fireEvent.press(screen.getByTestId('saveField'));
    await screen.findByText('Too long');
    expect(screen.getByTestId('f_city')).toBeTruthy();
  });
  it('the guardian phone is saved with the guardian as a whole', async () => {
    setup(['children.view', 'children.update']); await wrap();
    await fireEvent.press(await screen.findByTestId('field-guardian_phone'));
    await fireEvent.changeText(await screen.findByTestId('f_guardian_phone'), '+63 911');
    await fireEvent.press(screen.getByTestId('saveField'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ guardian: { name: 'Hassan', relation: 'Uncle', phone: '+63 911' } }));
  });
  it('the status is changed the same way', async () => {
    setup(['children.view', 'children.update']); await wrap();
    await fireEvent.press(await screen.findByTestId('field-status'));
    await fireEvent.press(await screen.findByLabelText('Status'));
    await fireEvent.press(await screen.findByText('Pending'));
    await fireEvent.press(screen.getByTestId('saveField'));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ status: 'pending' }));
  });
  it('without the right to edit, values are plain text: nothing opens', async () => {
    setup(['children.view']); await wrap();
    await fireEvent.press(await screen.findByTestId('field-city'));
    expect(screen.queryByTestId('f_city')).toBeNull(); expect(screen.queryByTestId('editAll')).toBeNull();
  });
  it('the group pencils are gone; Edit all stays in the top bar', async () => {
    setup(['children.view', 'children.update']); await wrap();
    await screen.findByTestId('field-city');
    expect(screen.queryByTestId('edit-basic')).toBeNull(); expect(screen.getByTestId('editAll')).toBeTruthy();
  });
});
