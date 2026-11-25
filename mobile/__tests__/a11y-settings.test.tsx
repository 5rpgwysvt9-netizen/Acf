import fs from 'fs';
import path from 'path';
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { setLang } from '../src/i18n';
import { DEFAULT_A11Y, getA11y, initA11y, resetA11y, setA11y } from '../src/ui/a11y';
import { adjustStyle, Text, TextInput } from '../src/ui/AppText';
import { Appear } from '../src/ui/motion';

beforeEach(() => { resetA11y(); setLang('en'); });
afterEach(async () => { await cleanup(); resetA11y(); });
const styleOf = (id: string) => StyleSheet.flatten((screen.getByTestId(id) as any).props.style) ?? {};

describe('style adjustments', () => {
  it('nothing switched on: the style is returned untouched', () => {
    const st = { fontSize: 16, color: '#666a62' };
    expect(adjustStyle(st, DEFAULT_A11Y)).toBe(st);
  });
  it('text size scales the letters and the line height; a missing size counts as 14', () => {
    expect(adjustStyle({ fontSize: 16, lineHeight: 24 }, { ...DEFAULT_A11Y, size: 2 })).toMatchObject({ fontSize: 20.8, lineHeight: 31.2 });
    expect(adjustStyle({}, { ...DEFAULT_A11Y, size: 3 })).toMatchObject({ fontSize: 21 });
  });
  it('bold text makes normal text semi-bold and semi-bold text bold', () => {
    expect((adjustStyle({}, { ...DEFAULT_A11Y, bold: true }) as any).fontWeight).toBe('600');
    expect((adjustStyle({ fontWeight: '600' }, { ...DEFAULT_A11Y, bold: true }) as any).fontWeight).toBe('700');
    expect((adjustStyle({ fontWeight: '800' }, { ...DEFAULT_A11Y, bold: true }) as any).fontWeight).toBe('800');
  });
  it('high contrast darkens only the grey text (never white on a button, or the dark ink)', () => {
    const on = { ...DEFAULT_A11Y, contrast: true };
    expect((adjustStyle({ color: '#666a62' }, on) as any).color).toBe('#2f322c');
    expect((adjustStyle({ color: '#8a8d86' }, on) as any).color).toBe('#2f322c');
    expect((adjustStyle({ color: '#ffffff' }, on) as any).color).toBe('#ffffff');
    expect((adjustStyle({ color: '#121212' }, on) as any).color).toBe('#121212');
    expect((adjustStyle({ color: '#b91c1c' }, on) as any).color).toBe('#b91c1c');
  });
});

describe('the app text components follow the choices at once', () => {
  it('Text grows, gets bolder and darker when the switches are turned on', async () => {
    await render(<Text testID="t" style={{ fontSize: 16, color: '#666a62' }}>hello</Text>);
    expect(styleOf('t')).toMatchObject({ fontSize: 16, color: '#666a62' });
    await act(async () => { setA11y({ size: 1, bold: true, contrast: true }); });
    expect(styleOf('t')).toMatchObject({ fontSize: 18.4, fontWeight: '600', color: '#2f322c' });
  });
  it('TextInput follows too, including its hint colour', async () => {
    await render(<TextInput testID="i" placeholder="name" placeholderTextColor="#8a8d86" style={{ fontSize: 16 }} />);
    await act(async () => { setA11y({ size: 3, contrast: true }); });
    expect(styleOf('i')).toMatchObject({ fontSize: 24 });
    expect((screen.getByTestId('i') as any).props.placeholderTextColor).toBe('#2f322c');
  });
});

describe('saving', () => {
  it('choices are saved on every change, and taken back at the next start', () => {
    const saved: unknown[] = [];
    initA11y(null, (a) => saved.push(a));
    setA11y({ size: 2 }); setA11y({ bold: true });
    expect(saved).toEqual([{ ...DEFAULT_A11Y, size: 2 }, { ...DEFAULT_A11Y, size: 2, bold: true }]);
    initA11y(saved[1] as any, () => undefined);
    expect(getA11y()).toEqual({ size: 2, bold: true, contrast: false, motion: false });
  });
  it('rubbish in the saved data falls back to the defaults', () => {
    initA11y({ size: 9 as any, bold: 'yes' as any }, () => undefined);
    expect(getA11y()).toEqual({ size: 0, bold: true, contrast: false, motion: false });
  });
});

describe('reduce motion switch', () => {
  it('with the app switch on, things appear without moving', async () => {
    await act(async () => { setA11y({ motion: true }); });
    await render(<Appear><Text>quiet</Text></Appear>);
    const json = JSON.stringify(screen.toJSON());
    expect(json).not.toContain('translateY'); expect(json).not.toContain('"opacity"');
  });
});

describe('every screen uses the app text components', () => {
  it('no file takes Text or TextInput straight from react-native (they would ignore the choices)', () => {
    const bad: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) return walk(p);
      if (!/\.tsx$/.test(e.name) || p.endsWith(path.join('ui', 'AppText.tsx'))) return;
      const m = /import \{([^}]*)\} from 'react-native';/.exec(fs.readFileSync(p, 'utf8'));
      if (m && m[1].split(',').map((x) => x.trim()).some((x) => x === 'Text' || x === 'TextInput')) bad.push(path.relative(path.join(__dirname, '..'), p));
    });
    walk(path.join(__dirname, '..', 'src'));
    expect(bad).toEqual([]);
  });
});
