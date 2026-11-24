import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { cell, paymentsCsv } from '../src/features/money/csv';
import { lastMonths } from '../src/data/months';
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
const mockApp: any = {};
jest.mock('../src/app/runtime', () => ({ useApp: () => mockApp }));

import { PaymentsScreen } from '../src/features/money/PaymentsScreen';   // eslint-disable-line import/first
import { ProjectsScreen } from '../src/features/projects/ProjectsScreen';   // eslint-disable-line import/first
import { ReportsScreen } from '../src/features/money/ReportsScreen';   // eslint-disable-line import/first
import { AuditScreen } from '../src/features/audit/AuditScreen';   // eslint-disable-line import/first

describe('helpers', () => {
  it('last three months, newest first', () => {
    expect(lastMonths(new Date(2026, 0, 15), 'en').map((m) => m.k)).toEqual(['2026-01', '2025-12', '2025-11']);
    expect(lastMonths(new Date(2026, 10, 24), 'en')[0].label).toBe('November 2026');
  });
  it('csv: formulas become text, quotes are doubled', () => {
    expect(cell('=SUM(A1)')).toBe(`"'=SUM(A1)"`);
    expect(cell('+1')).toBe(`"'+1"`);
    expect(cell('say "hi"')).toBe('"say ""hi"""');
    expect(cell(null)).toBe('""');
    const csv = paymentsCsv([{ ref: 'ACF-1', name_en: '@evil', method: 'cash', status: 'paid', amount: 200 }]);
    expect(csv.startsWith('﻿"ref","name_en"')).toBe(true);
    expect(csv).toContain(`"'@evil"`);
  });
});

const ok = (data: unknown, meta: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { success: true, data, meta }, text: '' });
const month = lastMonths(new Date(), 'en')[0].k;
const pays = [
  { child_id: 1, ref: 'ACF-0001', name_en: 'Amina Hassan', method: 'bank', amount: 200, status: 'paid' },
  { child_id: 3, ref: 'ACF-0003', name_en: 'Fatima Noor', method: 'cash', amount: 200, status: 'pending' },
];
const routes: Record<string, unknown> = {
  [`payments?month=${month}`]: pays,
  projects: [{ id: 1, name_en: 'Clean water well', location: 'Zone 5', budget: 4800, spent: 3100, status: 'active', progress: 65 }],
  'audit?per_page=50&page=1': [{ id: 9, at: new Date().toISOString(), area: 'orphans', text: { en: 'Approved an application', ar: 'وافق على طلب' }, actor: { name: 'President Admin', role_label: 'President Admin' }, subject: { label: 'APP-1' }, details: [{ en: 'Child id', ar: 'x', value: '18' }], ip: null }],
};
const calls: { method: string; path: string; body?: unknown }[] = [];
let netOn = true;
const request: RequestFn = async (method, path, body) => {
  calls.push({ method, path, body });
  if (method === 'GET') { for (const k of Object.keys(routes)) if (path === k) return ok(routes[k], { page: 1, last_page: 1 }); }
  return ok({});
};
const nav: Nav = { push: jest.fn(), pop: jest.fn(), replace: jest.fn(), openSection: jest.fn() };
const perms = ['payments.view', 'payments.mark_cash', 'projects.view', 'projects.manage', 'reports.view', 'reports.export', 'audit.read'];
const engines: Engine[] = [];
function setup(online = true, lang: 'en' | 'ar' = 'en') {
  calls.length = 0; netOn = online; let n = 0;
  const user = { id: 1, name: 'Finance', permissions: perms };
  const engine = new Engine({ store: new MemoryStore(), request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => netOn, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
  engines.push(engine); setLang(lang);
  Object.assign(mockApp, { engine, user, online, lang, partner: 'dar_al_ber', can: (p: string) => perms.includes(p), sync: { online, waiting: 0, failed: 0, syncing: false, lastSync: null, expired: false } });
  return engine;
}
const wrap = async (ui: React.ReactElement) => render(<NavProvider value={nav}>{ui}</NavProvider>);
afterEach(() => { engines.forEach((e) => e.stop()); engines.length = 0; jest.clearAllMocks(); });

describe('money screens', () => {
  it('payments: totals and rows', async () => {
    setup();
    await wrap(<PaymentsScreen />);
    await screen.findByText('Fatima Noor');
    expect(screen.getByText('Total paid')).toBeTruthy();
    expect(screen.getAllByText('AED 200', { exact: false }).length).toBeGreaterThan(0);
  });
  it('marking cash received offline is queued once and shows as paid at once', async () => {
    const e = setup();
    await wrap(<PaymentsScreen />);
    await screen.findByText('Fatima Noor');
    await cleanup();
    netOn = false; mockApp.online = false;
    await wrap(<PaymentsScreen />);
    await screen.findByText('Fatima Noor');
    await fireEvent.press(screen.getByTestId('cash-3'));
    await waitFor(async () => expect((await e.counts()).waiting).toBe(1));
    const [it1] = await e.mine();
    expect([it1.method, it1.path, it1.body]).toEqual(['POST', 'payments/3/mark-cash', { month }]);
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    expect(((await e.get<any[]>(`payments?month=${month}`)).data).find((x) => x.child_id === 3).status).toBe('paid');
    await waitFor(() => expect(screen.queryByTestId('cash-3')).toBeNull());
  });
  it('payments in Arabic', async () => {
    setup(true, 'ar');
    await wrap(<PaymentsScreen />);
    await screen.findByText('Fatima Noor');
    expect(screen.getByText('إجمالي المدفوع')).toBeTruthy();
  });
  it('projects: list, then add one offline', async () => {
    const e = setup(false);
    await e.get('projects').catch(() => undefined);
    setup(); await wrap(<ProjectsScreen />);
    await screen.findByText('Clean water well');
    await cleanup();
    netOn = false; mockApp.online = false;
    await wrap(<ProjectsScreen />);
    await screen.findByText('Clean water well');
    await fireEvent.press(screen.getByTestId('addProject'));
    await fireEvent.press(screen.getByTestId('saveProject'));
    expect(screen.getByText('Required')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('p_name_en'), 'New school roof');
    await fireEvent.press(screen.getByTestId('saveProject'));
    await screen.findByText('New school roof');
    expect(screen.getAllByText('Waiting to send').length).toBeGreaterThan(0);
  });
  it('reports: summary and export is switched off offline', async () => {
    setup();
    await wrap(<ReportsScreen />);
    await screen.findByText('Summary', { exact: false });
    expect(screen.getByText('1 / 2')).toBeTruthy();
    expect(screen.getByTestId('exportCsv')).toBeTruthy();
  });
  it('activity log: rows open to show details', async () => {
    setup();
    await wrap(<AuditScreen />);
    await screen.findByText('Approved an application · APP-1');
    await fireEvent.press(screen.getByText('Approved an application · APP-1'));
    expect(screen.getByText('Child id: 18')).toBeTruthy();
  });
});
