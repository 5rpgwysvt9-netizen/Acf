import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { NavProvider, type Nav } from '../src/nav/stack';
import {
  acfLetters, acfName, badgeCount, cleanAcf, cleanPos, dragClamp, pageFor, placeOf, releasePos, welcomeText, type Bounds,
} from '../src/features/acf/acf';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { AcfButton, AcfPanel } from '../src/features/acf/AcfUI';   // eslint-disable-line import/first
import { applyBrand, cleanBrand } from '../src/ui/brand';   // eslint-disable-line import/first

const b: Bounds = { w: 60, screenW: 400, screenH: 800, minY: 100, maxY: 650 };

describe('ACF helpers', () => {
  it('keeps only known branding fields and safe picture addresses', () => {
    expect(cleanAcf(null)).toBeNull();
    expect(cleanAcf({ staff: true, avatar: 'javascript:alert(1)' })).toEqual({ staff: true, avatar: null, intro: null });
    expect(cleanAcf({ staff: 'yes', avatar: 'https://x.test/a.png', intro: { name: 'Noor', junk: 1 } })?.avatar).toBe('https://x.test/a.png');
    expect(cleanAcf({ staff: 'yes' })?.staff).toBe(false);   // only a real true turns it on
  });
  it('name and letters: "ACF" by default, never empty; long names give three capitals', () => {
    expect(acfName(null)).toBe('ACF');
    expect(acfName({ name: '  ' })).toBe('ACF');
    expect(acfLetters('Noor')).toBe('Noor');
    expect(acfLetters('Hamdan')).toBe('HAM');
  });
  it('welcome text: admin text with {name}, else the built-in text, in the right language', () => {
    expect(welcomeText({ name: 'Noor', hi_en: 'Hello, I am {name}' }, 'en').hi).toBe('Hello, I am Noor');
    const ar = welcomeText(null, 'ar');
    expect(ar.hi).toContain('ACF');
    expect(ar.steps).toHaveLength(3);
  });
  it('badge is the Home group "today" count only', () => {
    expect(badgeCount({ groups: [{ group: 'home', label: 'Home', items: [{ key: 'today', text: 'x', count: 4 }] }] })).toBe(4);
    expect(badgeCount({ groups: [{ group: 'orphans', label: 'O', items: [{ key: 'today', text: 'x', count: 4 }] }] })).toBe(0);
    expect(badgeCount(null)).toBe(0);
  });
  it('page names follow the web', () => {
    expect(pageFor('photoupdates')).toBe('photo-updates');
    expect(pageFor('chats')).toBe('chats');
  });
  it('dragging stays between the bars and at most 60 % off screen', () => {
    expect(dragClamp(-500, 0, b)).toEqual({ x: -36, y: 100 });
    expect(dragClamp(900, 2000, b)).toEqual({ x: 376, y: 650 });
  });
  it('release snaps to the nearest side; past 20 % off screen it tucks', () => {
    expect(releasePos(50, 400, b)).toEqual({ side: 'left', y: 0.5, tuck: 0 });
    expect(releasePos(300, 400, b).side).toBe('right');
    expect(releasePos(-13, 400, b).tuck).toBe(1);
    expect(releasePos(-11, 400, b).tuck).toBe(0);
    expect(releasePos(353, 400, b).tuck).toBe(1);
  });
  it('places: first time above the bar on the end side; tucked mostly off screen', () => {
    expect(placeOf(null, b)).toEqual({ x: 328, y: 650 });
    expect(placeOf({ side: 'left', y: 0.5, tuck: 0 }, b)).toEqual({ x: 12, y: 400 });
    expect(placeOf({ side: 'left', y: 0.5, tuck: 1 }, b).x).toBe(-37);
    expect(placeOf({ side: 'right', y: 0.5, tuck: 1 }, b).x).toBe(377);
  });
  it('a saved place that looks wrong is ignored', () => {
    expect(cleanPos({ side: 'up', y: 1 })).toBeNull();
    expect(cleanPos({ side: 'left', y: 7, tuck: 'x' })).toEqual({ side: 'left', y: 1, tuck: 1 });
  });
});

const QUESTIONS = { groups: [
  { group: 'home', label: 'Home', here: true, items: [{ key: 'today', icon: 'sun', text: 'What needs me today?', count: 3 }] },
  { group: 'orphans', label: 'Orphans', items: [{ key: 'birthdays', icon: 'cake', text: 'Birthdays this week', count: 0 }] },
] };
const ANSWER = {
  source: 'Orphans', title: 'Birthdays this week', kpis: [{ n: 2, label: 'This week' }],
  rows: [{ av: 'Sa', title: 'Sara Demo', sub: 'Turns 9', value: 'Fri', url: 'orphans.html' }],
  link: { url: 'orphans.html', label: 'Open Orphans' }, next: [{ key: 'today', text: 'What needs me today?' }],
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
let prefs: Record<string, unknown>;
function setup() {
  setLang('en'); prefs = {};
  const get = jest.fn((path: string) => Promise.resolve({ data: path.startsWith('acf/answer/') ? ANSWER : QUESTIONS, stale: false, at: 0 }));
  Object.assign(mockApp, {
    lang: 'en', online: true, user: { permissions: ['children.view'] }, can: () => true, engine: { get },
    getPref: (k: string) => Promise.resolve(prefs[k] ?? null), setPref: async (k: string, v: unknown) => { prefs[k] = v; },
  });
  return get;
}
afterEach(async () => { jest.clearAllMocks(); await cleanup(); });
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

describe('ACF panel', () => {
  it('shows the welcome card first, "Got it" saves it, "?" brings it back', async () => {
    setup();
    await render(<NavProvider value={nav}><AcfPanel section="dashboard" onClose={() => undefined} /></NavProvider>);
    await flush();
    expect(screen.getByTestId('acfWelcome')).toBeTruthy();
    expect(screen.getByTestId('acfName').props.children).toBe('ACF');
    await fireEvent.press(screen.getByTestId('acfGot'));
    expect(screen.queryByTestId('acfWelcome')).toBeNull();
    expect(prefs.acf_intro).toBe('1');
    await fireEvent.press(screen.getByTestId('acfHelp'));
    expect(screen.getByTestId('acfWelcome')).toBeTruthy();
  });
  it('lists questions for this page, opens an answer, goes back; footer never says "lite"', async () => {
    const get = setup(); prefs.acf_intro = '1';
    await render(<NavProvider value={nav}><AcfPanel section="photoupdates" onClose={() => undefined} /></NavProvider>);
    await flush();
    expect(get).toHaveBeenCalledWith('acf/questions?page=photo-updates&lang=en');
    expect(screen.getByText('Birthdays this week')).toBeTruthy();
    expect(screen.getByTestId('acfFoot').props.children).toBe('ACF · answers come straight from the system');
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/lite/i);
    await fireEvent.press(screen.getByTestId('acfQ-birthdays'));
    await flush();
    expect(get).toHaveBeenCalledWith('acf/answer/birthdays?lang=en');
    expect(screen.getByTestId('acfTitle').props.children).toBe('Birthdays this week');
    expect(screen.getByText('Sara Demo')).toBeTruthy();
    expect(screen.getByTestId('acfNext-today')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('acfBack'));
    expect(screen.getByTestId('acfQ-birthdays')).toBeTruthy();
  });
  it('the link closes ACF and opens the page in the app', async () => {
    setup(); prefs.acf_intro = '1';
    const close = jest.fn();
    await render(<NavProvider value={nav}><AcfPanel section="dashboard" onClose={close} /></NavProvider>);
    await flush();
    await fireEvent.press(screen.getByTestId('acfQ-birthdays'));
    await flush();
    await fireEvent.press(screen.getByTestId('acfLink'));
    expect(close).toHaveBeenCalled();
    expect((nav.openSection as jest.Mock).mock.calls.length + (nav.push as jest.Mock).mock.calls.length).toBe(1);
  });
  it('uses the System Admin\'s name', async () => {
    setup(); prefs.acf_intro = '1';
    await act(async () => { applyBrand(cleanBrand({ acf: { staff: true, intro: { name: 'Noor' } } })); });
    await render(<NavProvider value={nav}><AcfPanel section="dashboard" onClose={() => undefined} /></NavProvider>);
    await flush();
    expect(screen.getByTestId('acfName').props.children).toBe('Noor');
    await act(async () => { applyBrand(null); });
  });
});

describe('ACF button', () => {
  it('shows today\'s count and opens the panel on tap', async () => {
    setup();
    await render(<NavProvider value={nav}><AcfButton section="dashboard" barTop={740} topBar={100} /></NavProvider>);
    await flush();
    expect(screen.getByText('3')).toBeTruthy();
    await fireEvent(screen.getByTestId('acfFab'), 'accessibilityTap');
    await flush();
    expect(screen.getByTestId('acfPanel')).toBeTruthy();
  });
  it('a tucked button shows only the line', async () => {
    setup(); prefs.acf_fab_pos = { side: 'right', y: 0.5, tuck: 1 };
    await render(<NavProvider value={nav}><AcfButton section="dashboard" barTop={740} topBar={100} /></NavProvider>);
    await flush();
    expect(screen.getByTestId('acfLine')).toBeTruthy();
    expect(screen.queryByText('3')).toBeNull();
  });
  it('is hidden while the keyboard is open', async () => {
    setup();
    await render(<NavProvider value={nav}><AcfButton section="dashboard" barTop={740} topBar={100} hidden /></NavProvider>);
    await flush();
    expect(screen.queryByTestId('acfFab')).toBeNull();
  });
});
