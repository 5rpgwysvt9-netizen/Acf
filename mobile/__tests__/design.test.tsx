import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { applyBrand, cleanBrand } from '../src/ui/brand';
import { BigText, Button, Field, FormHead } from '../src/ui/kit';
import { FilePick, fileHint, fileSizeText } from '../src/ui/FilePick';
import { Hero, Mini } from '../src/ui/Bento';
import { Timeline, TimelineItem } from '../src/ui/Timeline';
import { StatusScreen } from '../src/ui/StatusScreen';
import { color } from '../src/ui/theme';

let mockOnline = true;
jest.mock('../src/app/runtime', () => ({ useApp: () => ({ online: mockOnline }) }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
const flat = (st: any): Record<string, any> => (Array.isArray(st) ? Object.assign({}, ...st.flat(5).filter(Boolean)) : st ?? {});

beforeEach(() => { setLang('en'); mockOnline = true; });
afterEach(async () => { applyBrand(null); await cleanup(); jest.useRealTimers(); });

describe('file chooser (dashed box)', () => {
  it('says what may be chosen, and which file was chosen', async () => {
    expect(fileHint(['.zip'])).toBe('ZIP');
    expect(fileHint(['image/*', 'application/pdf'])).toBe('images, PDF');
    expect(fileHint(undefined)).toBe('Any file');
    expect(fileSizeText(2 * 1048576)).toBe('2.0 MB');
    const pick = jest.fn();
    await render(<FilePick testID="fp" types="application/pdf" onPress={pick} />);
    expect(screen.getByText('Choose a file')).toBeTruthy();
    expect(screen.getByText('PDF')).toBeTruthy();
    expect(screen.getByText('No files chosen yet.')).toBeTruthy();
    expect(flat(screen.getByTestId('fp').props.style).borderStyle).toBe('dashed');
    await fireEvent.press(screen.getByTestId('fp'));
    expect(pick).toHaveBeenCalled();
    await cleanup();
    await render(<FilePick testID="fp" onPress={pick} file={{ name: 'form.pdf', size: 2048 }} />);
    expect(screen.getByText('form.pdf (2 KB)')).toBeTruthy();
    expect(flat(screen.getByTestId('fp').props.style).borderStyle).toBe('solid');
  });
  it('Arabic names the types in Arabic', () => {
    setLang('ar');
    expect(fileHint(['image/*'])).toBe('صور');
  });
});

describe('buttons on the accent colour', () => {
  it('follow the branding: text colour from the ink rule, regular weight, never two lines', async () => {
    applyBrand(cleanBrand({ accent: '#1a3d7c' }));
    await render(<Button testID="b" title="Save the changes for everyone" onPress={() => undefined} />);
    const txt = screen.getByText('Save the changes for everyone');
    expect(txt.props.numberOfLines).toBe(1);
    expect(flat(txt.props.style).color).toBe('#ffffff');
    expect(flat(txt.props.style).fontWeight).toBe('400');
    expect(flat(screen.getByTestId('b').props.style).backgroundColor).toBe('#1a3d7c');
  });
});

describe('big text on forms', () => {
  it('the form shows the foundation logo and name, and questions and answers are large', async () => {
    applyBrand(cleanBrand({ name_en: 'Demo Foundation' }));
    await render(<BigText.Provider value><FormHead /><Field testID="f" label="First name" value="" onChangeText={() => undefined} /></BigText.Provider>);
    expect(screen.getByText('Demo Foundation')).toBeTruthy();
    expect(flat(screen.getByTestId('f').props.style).fontSize).toBe(22);
    expect(flat(screen.getByText('First name').props.style).fontSize).toBe(17);
  });
});

describe('centred status screen', () => {
  it('one line, no title and no button; it tries again by itself every 8 seconds', async () => {
    jest.useFakeTimers();
    const retry = jest.fn();
    await render(<StatusScreen text="The server said no." onRetry={retry} />);
    expect(screen.getByText('The server said no.')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    await act(async () => { jest.advanceTimersByTime(8100); });
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it('offline: says to check the connection, and does not try while offline', async () => {
    jest.useFakeTimers();
    mockOnline = false;
    const retry = jest.fn();
    await render(<StatusScreen onRetry={retry} />);
    expect(screen.getByText('Check your connection.', { exact: false })).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(20000); });
    expect(retry).not.toHaveBeenCalled();
  });
});

describe('home cards and timeline', () => {
  it('hero: title, big figure, pill and up to three tiles; mini: value and a red note when something needs a look', async () => {
    const add = jest.fn(), tile = jest.fn();
    await render(<><Hero title="Orphans" sub="In the foundation's care" big="42" pill={{ label: 'Add New', onPress: add, testID: 'pill' }}
      tiles={[{ icon: 'users', label: 'A', onPress: tile }, { icon: 'file', label: 'B', onPress: tile }, { icon: 'search', label: 'C', onPress: tile }, { icon: 'x', label: 'D', onPress: tile }]} />
      <Mini icon="file" label="New applications" value="3" sub="to review" tone="down" /></>);
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.queryByText('D')).toBeNull();
    await fireEvent.press(screen.getByTestId('pill'));
    expect(add).toHaveBeenCalled();
    expect(flat(screen.getByText('to review').props.style).color).toBe('#d13b3b');
  });
  it('timeline lists each item with its chip', async () => {
    await render(<Timeline><TimelineItem icon="check" title="Fix · 1.2" time="2026-11-01 10:00" chip={{ text: 'Applied', kind: 'ok' }} /><TimelineItem icon="back" title="Old · 1.1" /></Timeline>);
    expect(screen.getByText('Fix · 1.2')).toBeTruthy();
    expect(screen.getByText('Applied')).toBeTruthy();
    expect(flat(screen.getByText('Applied').props.style).color).toBe(color.brand);
  });
});
