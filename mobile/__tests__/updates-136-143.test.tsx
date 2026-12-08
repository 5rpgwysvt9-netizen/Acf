import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { NavProvider, type Nav } from '../src/nav/stack';
import { asDesign, getDesign, setDesign } from '../src/ui/design';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));
jest.mock('../src/data/useResource', () => ({ useResource: (path: string) => ({ data: path === 'dashboard' ? { applications: { new: 3 }, photo_updates: { pending: 2, due: 5 } } : null, loading: false, error: null, stale: false, reload: () => undefined }) }));

import { Gallery } from '../src/ui/Gallery';   // eslint-disable-line import/first
import { OrphansSettingsScreen } from '../src/features/orphans/OrphansSettingsScreen';   // eslint-disable-line import/first

const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
function setup(perms: string[]) { setLang('en'); Object.assign(mockApp, { online: true, lang: 'en', partner: 'dar_al_ber', partners: [], can: (p: string) => perms.includes(p), privateSource: (p: string) => ({ uri: p, headers: {} }) }); }
afterEach(async () => { jest.clearAllMocks(); await cleanup(); });

describe('picture gallery', () => {
  const items = [{ key: 'a', path: 'children/1/photos/1' }, { key: 'b', path: 'children/1/photos/2' }, { key: 'c', path: 'children/1/photos/3' }];
  it('"1 of 3", the arrows wrap at both ends, a thumbnail jumps, Close closes', async () => {
    setup([]);
    const close = jest.fn();
    await render(<Gallery items={items} start={0} title="Fatima" onClose={close} />);
    expect(screen.getByText('1 of 3')).toBeTruthy();
    expect(screen.getByText('Fatima')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('galPrev'));
    expect(screen.getByText('3 of 3')).toBeTruthy();    // before the first comes the last
    await fireEvent.press(screen.getByTestId('galNext'));
    expect(screen.getByText('1 of 3')).toBeTruthy();    // after the last comes the first
    await fireEvent.press(screen.getByTestId('galThumb-1'));
    expect(screen.getByText('2 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('galClose'));
    expect(close).toHaveBeenCalled();
  });
  it('the documents gallery titles each document by its type and says "Documents sent · 2 of 3"', async () => {
    setup([]);
    const docs = [{ key: 'd0', path: 'applications/9/documents/0', label: "Orphan's birth certificate" }, { key: 'd1', path: 'applications/9/documents/1', label: "Father's death certificate" }, { key: 'd2', path: 'applications/9/documents/2', label: 'Page' }];
    await render(<Gallery items={docs} start={1} caption="Documents sent" onClose={() => undefined} />);
    expect(screen.getByTestId('galTitle').props.children).toBe("Father's death certificate");
    expect(screen.getByTestId('galCaption')).toBeTruthy();
    expect(screen.getByText('Documents sent · 2 of 3', { exact: false })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('galNext'));
    expect(screen.getByTestId('galTitle').props.children).toBe('Page');   // the title follows the picture
  });
  it('a picture that cannot load says so; one picture has no arrows or strip; there is no Save', async () => {
    setup([]);
    await render(<Gallery items={[items[0]]} onClose={() => undefined} />);
    expect(screen.queryByTestId('galNext')).toBeNull();
    expect(screen.queryByText('Save')).toBeNull();
    await fireEvent(screen.getByTestId('gal-a'), 'error');
    expect(screen.getByText('This picture is not available right now.')).toBeTruthy();
  });
});

describe('Orphans settings', () => {
  it('lists only what the account may use, with the dashboard counts', async () => {
    setup(['applications.review', 'updates.review']);
    await render(<NavProvider value={nav}><OrphansSettingsScreen /></NavProvider>);
    expect(screen.getByText('3 new')).toBeTruthy();
    expect(screen.getByText('2 waiting · 5 due')).toBeTruthy();
    expect(screen.queryByTestId('os-reports')).toBeNull();
    expect(screen.queryByTestId('os-accounts')).toBeNull();
    await fireEvent.press(screen.getByTestId('os-photoupdates'));
    expect(nav.openSection).toHaveBeenCalledWith('photoupdates');
  });
  it('an account with none of the permissions sees the "nothing available" line', async () => {
    setup([]);
    await render(<NavProvider value={nav}><OrphansSettingsScreen /></NavProvider>);
    expect(screen.getByText('Nothing here is available for your account.')).toBeTruthy();
  });
});

describe('design preference', () => {
  it('missing or unknown means classic; beta is kept', () => {
    expect(asDesign(undefined)).toBe('classic');
    expect(asDesign('neon')).toBe('classic');
    expect(asDesign('beta')).toBe('beta');
    setDesign('beta'); expect(getDesign()).toBe('beta');
    setDesign('classic');
  });
});
