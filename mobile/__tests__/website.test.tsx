import React from 'react';
import { Alert, AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';
import { emptyItem, errorMap, getIn, imageMap, isVisible, itemTitle, moveItem, removeItem, setIn } from '../src/features/website/website';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: 'jpeg' } }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { WebsiteScreen } from '../src/features/website/WebsiteScreen';   // eslint-disable-line import/first

describe('website helpers', () => {
  it('setIn copies, never changes the original', () => {
    const a = { texts: { h: { en: 'a' } }, projects: [{ t: 1 }, { t: 2 }] };
    const b = setIn(a, 'texts.h.en', 'b'); const c = setIn(a, 'projects.1.t', 9); const d = setIn(a, 'texts.new.ar', 'x');
    expect(a.texts.h.en).toBe('a'); expect(b.texts.h.en).toBe('b');
    expect(a.projects[1].t).toBe(2); expect(c.projects[1].t).toBe(9); expect(Array.isArray(c.projects)).toBe(true);
    expect((d.texts as any).new.ar).toBe('x'); expect(getIn(a, 'texts.h.en')).toBe('a'); expect(getIn(a, 'x.y.z')).toBeUndefined();
  });
  it('move, remove, visible, titles, errors, images', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]); expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]); expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
    expect(removeItem([1, 2, 3], 1)).toEqual([1, 3]);
    expect(isVisible({})).toBe(true); expect(isVisible({ visible: false })).toBe(false);
    expect(itemTitle({ title_en: 'A', title_ar: 'ب' }, 'ar')).toBe('ب'); expect(itemTitle({ title_en: 'A' }, 'ar')).toBe('A'); expect(itemTitle({ name_en: 'N' }, 'en')).toBe('N');
    expect(errorMap({ 'texts.h.en': ['Too long', 'x'] })).toEqual({ 'texts.h.en': 'Too long' }); expect(errorMap(undefined)).toEqual({});
    expect(imageMap([])).toEqual({}); expect(imageMap({ 3: { url: 'u' } })).toEqual({ 3: { url: 'u' } });
    expect(emptyItem('news', new Date('2026-11-24T10:00:00Z')).date).toBe('2026-11-24'); expect(emptyItem('projects').category).toBe('orphan');
  });
});

const ok = (data: unknown): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta: {} }, text: '' });
const bad = (status: number, json: object): HttpResult => ({ status, ok: false, json, text: '' });
const schema = { groups: { home: 'Home' }, texts: { h_t1: { group: 'home', label: 'Headline', long: false, max: 20 } }, numbers: { hero_orphans: { label: 'Orphans' } }, singles: { phone: { label: 'Phone', type: 'text' } }, categories: ['orphan', 'health'] };
const content = () => ({ texts: { h_t1: { en: 'Hello', ar: 'مرحبا' } }, numbers: { hero_orphans: 10 }, singles: { phone: '+971' }, projects: [{ visible: true, category: 'orphan', title_en: 'Well', title_ar: '', photo: null }], team: [], news: [], images: { president_photo: null } });
const calls: { method: string; path: string; body?: any }[] = [];
let putAnswer: 'ok' | 'invalid' = 'ok';
const request: RequestFn = async (method, path, rawBody) => {
  const body = rawBody as any; calls.push({ method, path, body });
  if (method === 'GET' && path === 'site') return ok({ schema, content: content(), images: [], unpublished_changes: true, version: 4, published_at: '2026-11-20T10:00:00Z', versions: [{ version: 3, at: '2026-11-10T10:00:00Z' }] });
  if (method === 'GET' && path === 'chat/people') return ok([{ id: 7, name: 'Sara', role_label: 'Finance' }]);
  if (method === 'PUT' && path === 'site') return putAnswer === 'invalid' ? bad(422, { message: 'Check the form', errors: { 'texts.h_t1.en': ['Too long'] } }) : ok({ content: body.content, images: [], unpublished_changes: true });
  return ok({ version: 5, published_at: '2026-11-24T10:00:00Z' });
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const engines: Engine[] = [];
function setup(perms: string[]) {
  calls.length = 0; putAnswer = 'ok'; let n = 0;
  const user = { id: 1, name: 'President', role: 'president', permissions: perms, preferences: {} };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang('en');
  Object.assign(mockApp, { engine, user, online: true, lang: 'en', partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: { online: true, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.restoreAllMocks(); await cleanup(); });
const PRES = ['site.edit', 'site.publish'];

describe('website editor', () => {
  it('shows the saved page and the state of the draft', async () => {
    setup(PRES);
    await wrap(<WebsiteScreen />);
    await screen.findByTestId('saveDraft');
    expect(screen.getByDisplayValue('Hello')).toBeTruthy();
    expect(screen.getByTestId('wsState')).toBeTruthy();
    expect(screen.getByTestId('restore-3')).toBeTruthy();
  });
  it('saves only the edited content, online', async () => {
    setup(PRES);
    await wrap(<WebsiteScreen />);
    await fireEvent.changeText(await screen.findByTestId('w_texts_h_t1_en'), 'Hi there');
    await fireEvent.changeText(screen.getByTestId('w_numbers_hero_orphans'), '12x');
    await fireEvent.press(screen.getByTestId('saveDraft'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const put = calls.find((c) => c.method === 'PUT')!;
    expect(put.body.content.texts.h_t1.en).toBe('Hi there'); expect(put.body.content.numbers.hero_orphans).toBe('12');
  });
  it('shows the server\'s validation message under the field', async () => {
    setup(PRES); putAnswer = 'invalid';
    await wrap(<WebsiteScreen />);
    await fireEvent.changeText(await screen.findByTestId('w_texts_h_t1_en'), 'x');
    await fireEvent.press(screen.getByTestId('saveDraft'));
    await screen.findAllByText('Too long');
  });
  it('adds a project, and removes it again', async () => {
    setup(PRES);
    await wrap(<WebsiteScreen />);
    await fireEvent.press(await screen.findByTestId('add-projects'));
    expect(screen.getByTestId('del-projects.1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('del-projects.1'));
    expect(screen.queryByTestId('del-projects.1')).toBeNull();
  });
  it('publishing asks first, saves the unsaved edits, then publishes', async () => {
    setup(PRES);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => { b?.find((x) => x.style !== 'cancel')?.onPress?.(); });
    await wrap(<WebsiteScreen />);
    await fireEvent.changeText(await screen.findByTestId('w_singles_phone'), '+9715');
    await fireEvent.press(screen.getByTestId('publish'));
    await waitFor(() => expect(calls.some((c) => c.path === 'site/publish')).toBe(true));
    expect(alert).toHaveBeenCalled();
    const order = calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);
    expect(order).toEqual(['PUT site', 'POST site/publish']);
  });
  it('restores an earlier version after a question', async () => {
    setup(PRES);
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => { b?.find((x) => x.style !== 'cancel')?.onPress?.(); });
    await wrap(<WebsiteScreen />);
    await fireEvent.press(await screen.findByTestId('restore-3'));
    await waitFor(() => expect(calls.some((c) => c.path === 'site/revert/3')).toBe(true));
  });
  it('post-an-update needs a title, then posts', async () => {
    setup(PRES);
    await wrap(<WebsiteScreen />);
    await fireEvent.press(await screen.findByTestId('postOpen'));
    await fireEvent.press(await screen.findByTestId('postGo'));
    expect(calls.some((c) => c.path === 'site/posts')).toBe(false);
    await fireEvent.changeText(screen.getByTestId('pTe'), 'Iftar day');
    await fireEvent.press(screen.getByTestId('postGo'));
    await waitFor(() => expect(calls.find((c) => c.path === 'site/posts')?.body.title_en).toBe('Iftar day'));
  });
  it('an editor without publish rights has no Publish or Post buttons', async () => {
    setup(['site.edit']);
    await wrap(<WebsiteScreen />);
    await screen.findByTestId('saveDraft');
    expect(screen.queryByTestId('publish')).toBeNull(); expect(screen.queryByTestId('postOpen')).toBeNull();
  });
});
