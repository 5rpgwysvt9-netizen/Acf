import React from 'react';
import { AppState } from 'react-native';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn } from '../src/data/types';
import { NavProvider, type Nav } from '../src/nav/stack';
import { setLang } from '../src/i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache/', writeAsStringAsync: jest.fn(async () => undefined) }));
jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));
jest.mock('../src/data/download', () => ({ isImageName: (n: string) => /\.(jpe?g|png)$/i.test(n), removeFile: jest.fn(), clearSaved: jest.fn(), clearTmp: jest.fn() }));
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { ReportScreen } from '../src/features/reports/ReportScreen';   // eslint-disable-line import/first
import { BatchReports } from '../src/features/reports/BatchReports';   // eslint-disable-line import/first
import { FilesScreen } from '../src/features/files/FilesScreen';   // eslint-disable-line import/first
import { AccountsSheet, OneAccountSheet } from '../src/features/orphans/AccountsSheet';   // eslint-disable-line import/first
import { DocViewer } from '../src/features/orphans/DocViewer';   // eslint-disable-line import/first
import { SavedFiles } from '../src/features/SavedFiles';   // eslint-disable-line import/first

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const bad = (status: number, json: object): HttpResult => ({ status, ok: false, json, text: '' });
const year = new Date().getFullYear();
const report = (over: object = {}) => ({
  year, status: 'draft', approved_at: null, approved_by: null, form: { available: true }, missing: ['photo'], same_as_other: [],
  values: { responsible_name: null, responsible_relation: null, choices: {}, changes: 'نص التغيرات', comment: 'تعليق', message: 'رسالة', codes: 'x1|c2|m3' },
  auto: { choices: { health: 'good' }, responsible_name: 'Hassan', responsible_relation: 'Mother' },
  options: { health: [['good', 'جيدة', 'Good']], stage: [], grade: [], level: [], commitment: [] }, limits: { changes: 5, comment: 400, message: 400 }, ...over,
});
let rep = report();
const calls: { method: string; path: string; body?: any }[] = [];
let netOn = true;
let accountsLeft = 5;
const request: RequestFn = async (method, path, rawBody) => {
  const body = rawBody as any;
  calls.push({ method, path, body });
  if (method === 'GET') {
    if (path.startsWith(`children/1/report?year=`)) return ok(rep);
    if (path.startsWith('partner-reports?year=')) return ok({ year, form: { available: true }, per_part: 20, counts: { all: 39, approved: 2, draft: 1, new: 36 }, rows: [] });
    if (path === 'files') return ok({ folder: '', crumbs: [], folders: [{ id: 'orphans', name: 'Orphans', count: 8, size: 142320, at_iso: null }, { id: 'chat', name: 'Group chats', count: 4, size: 99668, at_iso: null }], files: [], total: { count: 13, size: 247478 } });
    if (path === 'files?folder=chat') return ok({ folder: 'chat', crumbs: [{ id: 'chat', name: 'Group chats' }], folders: [], files: [{ ref: 'r1', name: 'voice.m4a', kind: 'audio', size: 32044, at: '2026-11-24T10:00:00Z', by: 'Aisha' }, { ref: 'r2', name: 'look.jpg', kind: 'image', size: 17790, at: '2026-11-24T10:00:00Z' }], total: { count: 13, size: 247478 } });
    if (path === 'children/accounts') return ok({ total: 12, with_account: 7, without_account: 5 });
  }
  if (method === 'PUT' && path === 'children/1/report') return ok(report({ status: 'draft', values: { ...rep.values, changes: body.changes, comment: body.comment, message: body.message, codes: body.codes } }));
  if (method === 'POST' && path === 'children/1/report/approve') return ok(report({ status: body.approved ? 'approved' : 'draft', approved_by: 'President', approved_at: '2026-11-24T10:00:00Z' }));
  if (method === 'POST' && path === 'children/1/report/write') return ok({ text: 'نص جديد', attempt: 1, code: 'c9' });
  if (method === 'POST' && path === 'children/accounts') { const n = Math.min(2, accountsLeft); accountsLeft -= n; return ok({ created: n, remaining: accountsLeft, credentials: Array.from({ length: n }, (_, i) => ({ username: `u${accountsLeft + i}`, password: 'Tmp#1234', name_en: `Orphan ${accountsLeft + i}` })) }); }
  if (method === 'POST' && path === 'children/3/account') return body.confirm_password === 'right' ? ok({ username: 'zayd', password: 'Tmp#9999', name_en: 'Zayd' }) : bad(422, { message: 'Wrong password.', errors: { confirm_password: ['Wrong password.'] } });
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const perms = ['children.view', 'children.update', 'files.all', 'orphans.accounts'];
const engines: Engine[] = [];
const downloads: { path: string; o: any }[] = [];
function setup(online = true, lang: 'en' | 'ar' = 'en') {
  calls.length = 0; downloads.length = 0; netOn = online; rep = report(); accountsLeft = 5; let n = 0;
  const user = { id: 1, name: 'Pres', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang(lang);
  Object.assign(mockApp, {
    engine, user, online, lang, partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false },
    privateSource: (p: string) => ({ uri: `http://x/${p}`, headers: {} }),
    download: jest.fn(async (path: string, o: any) => { downloads.push({ path, o }); return { uri: `file:///saved/${path.includes('zip') ? 'part.zip' : 'r.pdf'}`, name: path.includes('zip') ? 'part.zip' : o.fallbackName, size: 1000, parts: path.includes('part=1') && path.includes('zip') ? 2 : 1, count: 20, mime: 'application/pdf' }; }),
    openFile: jest.fn(async () => undefined), savedFiles: jest.fn(async () => [{ uri: 'file:///saved/a.pdf', name: 'a.pdf', at: Date.now(), size: 2048, mime: 'application/pdf' }]), deleteSaved: jest.fn(async () => undefined),
  });
  return engine;
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
beforeEach(() => { Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true }); });
afterEach(async () => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); await cleanup(); });

describe('orphan report', () => {
  it('shows status, what is missing, the form choices and the three texts with counters', async () => {
    setup();
    await wrap(<ReportScreen id={1} />);
    await screen.findByText('Draft');
    expect(screen.getByText('Not on the orphan\'s record yet (the report shows these empty): photo')).toBeTruthy();
    expect(screen.getByText(`${'نص التغيرات'.length} letters: longer than the space on the form, so the letters will be printed smaller`)).toBeTruthy();
    expect(screen.getAllByText(`${'تعليق'.length} of 400 letters`)).toHaveLength(2);
    expect(screen.getByText('Good', { exact: false })).toBeTruthy();
  });
  it('save sends the whole report (trimmed, with only the chosen choices)', async () => {
    setup();
    await wrap(<ReportScreen id={1} />);
    await fireEvent.changeText(await screen.findByTestId('rep_rname'), ' Aunt Salma ');
    await fireEvent.press(screen.getByTestId('repSave'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const b = calls.find((c) => c.method === 'PUT')!.body;
    expect(b).toMatchObject({ year, responsible_name: 'Aunt Salma', choices: {}, codes: 'x1|c2|m3' });
  });
  it('"Write another" asks the server for a new text and forgets nothing else; typing by hand forgets that text\'s code', async () => {
    setup();
    await wrap(<ReportScreen id={1} />);
    await fireEvent.press(await screen.findByTestId('write-comment'));
    await waitFor(() => expect(calls.some((c) => c.path === 'children/1/report/write')).toBe(true));
    expect(calls.find((c) => c.path === 'children/1/report/write')!.body).toMatchObject({ year, kind: 'comment', attempt: 0, avoid: 'تعليق' });
    await screen.findByDisplayValue('نص جديد');
    await fireEvent.changeText(screen.getByTestId('rep_message'), 'my own words');
    await fireEvent.press(screen.getByTestId('repSave'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect(calls.find((c) => c.method === 'PUT')!.body.codes.split('|').sort()).toEqual(['c9', 'x1'].sort());
  });
  it('approve saves first, then approves', async () => {
    setup();
    await wrap(<ReportScreen id={1} />);
    await fireEvent.press(await screen.findByTestId('repApprove'));
    await waitFor(() => expect(calls.some((c) => c.path === 'children/1/report/approve')).toBe(true));
    const order = calls.filter((c) => c.method !== 'GET').map((c) => c.method + ' ' + c.path);
    expect(order).toEqual(['PUT children/1/report', 'POST children/1/report/approve']);
    expect(calls.find((c) => c.path.endsWith('approve'))!.body).toEqual({ year, approved: true });
    await screen.findByText('Approved');
  });
  it('the PDF is made by the server and kept on the phone; the person chooses to open it', async () => {
    setup();
    await wrap(<ReportScreen id={1} />);
    await fireEvent.press(await screen.findByTestId('repPdf'));
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].path).toBe(`children/1/report/pdf?year=${year}`);
    expect(downloads[0].o.fallbackName).toBe(`Dar Al Ber report ${year}.pdf`);
    await fireEvent.press(await screen.findByTestId('openPdf'));
    expect(mockApp.openFile).toHaveBeenCalled();
  });
  it('without the partner form the PDF button is off and the reason is shown', async () => {
    setup(); rep = report({ form: { available: false } });
    await wrap(<ReportScreen id={1} />);
    await screen.findByText('The Dar Al Ber report form has not been added yet. The President adds it on the Partners page.');
    expect(screen.getByTestId('repPdf').props.accessibilityState?.disabled).toBe(true);
  });
  it('someone who may only look can read and download but not change', async () => {
    setup(); mockApp.can = (p: string) => p === 'children.view';
    await wrap(<ReportScreen id={1} />);
    await screen.findByText('Draft');
    expect(screen.queryByTestId('repSave')).toBeNull();
    expect(screen.getByTestId('repPdf')).toBeTruthy();
  });
  it('offline it says the report needs a connection', async () => {
    setup(false);
    await wrap(<ReportScreen id={1} />);
    await screen.findByText('The report needs a connection.');
  });
});

describe('batch reports', () => {
  it('downloads every ZIP part, one after the other', async () => {
    setup();
    await wrap(<BatchReports onClose={() => undefined} />);
    await screen.findByText('2 approved · 1 draft · 36 not saved yet · 39 orphans');
    await fireEvent.press(screen.getByTestId('batchGo'));
    await waitFor(() => expect(downloads).toHaveLength(2));
    expect(downloads.map((d) => d.path)).toEqual([`partner-reports/zip?year=${year}&scope=approved&part=1`, `partner-reports/zip?year=${year}&scope=approved&part=2`]);
  });
});

describe('files', () => {
  it('shows the folders and the backup card; a folder opens with its files', async () => {
    setup();
    await wrap(<FilesScreen />);
    await screen.findByText('Group chats');
    expect(screen.getByText('Backup for offline')).toBeTruthy();
    await fireEvent.press(screen.getByText('Group chats'));
    await screen.findByText('voice.m4a');
    expect(screen.getByText('look.jpg')).toBeTruthy();
    expect(screen.getByTestId('zipBtn')).toBeTruthy();
  });
  it('saving one file keeps it on the phone and can open it', async () => {
    setup();
    await wrap(<FilesScreen />);
    await fireEvent.press(await screen.findByText('Group chats'));
    await fireEvent.press(await screen.findByTestId('file-r1'));
    await fireEvent.press(await screen.findByTestId('fileOpen'));
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0].path).toBe('files/file?ref=r1&download=1');
    await waitFor(() => expect(mockApp.openFile).toHaveBeenCalled());
  });
  it('the backup asks for your password and sends it with every part', async () => {
    setup();
    await wrap(<FilesScreen />);
    await fireEvent.press(await screen.findByTestId('backupBtn'));
    await fireEvent.press(await screen.findByTestId('backupGo'));
    expect(screen.getByText('Type your own password to confirm.')).toBeTruthy();
    expect(downloads).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('fmPass'), 'my-password');
    await fireEvent.press(screen.getByTestId('backupGo'));
    await waitFor(() => expect(downloads.length).toBeGreaterThan(0));
    expect(downloads[0]).toMatchObject({ path: 'files/backup?part=1', o: { method: 'POST', body: { confirm_password: 'my-password' } } });
  });
  it('offline it says opening and saving needs a connection', async () => {
    setup(false);
    await wrap(<FilesScreen />);
    await screen.findByText('Opening and saving files needs a connection.');
  });
});

describe('orphan accounts', () => {
  it('makes every missing account in batches, shows the passwords once, and shares the list', async () => {
    setup();
    await wrap(<AccountsSheet onClose={() => undefined} />);
    await screen.findByText('12 orphans · 7 have an account · 5 without');
    await fireEvent.press(screen.getByTestId('accMake'));
    expect(screen.getByText('Type your own password first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('accPw'), 'secret');
    await fireEvent.press(screen.getByTestId('accMake'));
    await screen.findByText('5 accounts created');
    expect(calls.filter((c) => c.path === 'children/accounts' && c.method === 'POST')).toHaveLength(3);   // 2 + 2 + 1
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ confirm_password: 'secret' });
    expect(screen.getAllByText('Tmp#1234', { exact: false }).length).toBeGreaterThanOrEqual(5);
  });
  it('one account: a wrong password is refused with the server\'s words; the right one shows the temporary password', async () => {
    setup();
    await wrap(<OneAccountSheet id={3} name="Zayd" has={false} onClose={() => undefined} onDone={() => undefined} />);
    await fireEvent.changeText(screen.getByTestId('accPw'), 'wrong');
    await fireEvent.press(screen.getByTestId('accOne'));
    await screen.findByText('Wrong password.');
    await fireEvent.changeText(screen.getByTestId('accPw'), 'right');
    await fireEvent.press(screen.getByTestId('accOne'));
    await screen.findByText('Tmp#9999', { exact: false });
  });
});

describe('papers and saved files', () => {
  it('a picture paper is shown; a PDF goes to the Open-in sheet', async () => {
    setup();
    mockApp.download = jest.fn(async () => ({ uri: 'file:///tmp/birth.jpg', name: 'birth.jpg', size: 1, parts: 1, count: 0, mime: 'image/jpeg' }));
    await wrap(<DocViewer childId={1} type="birth_certificate" onClose={() => undefined} />);
    await screen.findByLabelText("Orphan's birth certificate");
    expect(mockApp.download).toHaveBeenCalledWith('children/1/documents/birth_certificate/download', expect.objectContaining({ where: 'tmp' }));
    await cleanup();
    mockApp.download = jest.fn(async () => ({ uri: 'file:///tmp/c.pdf', name: 'c.pdf', size: 1, parts: 1, count: 0, mime: 'application/pdf' }));
    const close = jest.fn();
    await wrap(<DocViewer childId={1} type="case_study" onClose={close} />);
    await waitFor(() => expect(mockApp.openFile).toHaveBeenCalled());
    expect(close).toHaveBeenCalled();
  });
  it('the saved list opens and deletes files', async () => {
    setup();
    await wrap(<SavedFiles />);
    await screen.findByText('a.pdf');
    await fireEvent.press(screen.getByTestId('del-a.pdf'));
    expect(mockApp.deleteSaved).toHaveBeenCalledWith('file:///saved/a.pdf');
  });
});
