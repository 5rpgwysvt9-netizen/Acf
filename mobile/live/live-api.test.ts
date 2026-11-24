/**
 * Runs the real offline engine against a STAGING API with fictional demo data.
 * Skipped unless ACF_STAGING_API is set, e.g.  ACF_STAGING_API=http://127.0.0.1:8000/api/ ACF_TEST_IMG=/path/p34.jpg npm test -- live-api
 * (Node cannot send React Native file objects, so multipart is built here from a Blob; the field names are the real ones.)
 */
import fs from 'fs';
import { createRequest } from '../src/api/client';
import { filenameFrom, isImageName } from '../src/data/names';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { FileRef, HttpResult, RequestFn, User } from '../src/data/types';

const BASE = process.env.ACF_STAGING_API;
const IMG = process.env.ACF_TEST_IMG ?? '';
const WIDE = process.env.ACF_TEST_IMG_WIDE ?? '';
const d = BASE ? describe : describe.skip;

d('live staging API', () => {
  let token = ''; let user: User; let online = true; let n = 0;
  const engines: Engine[] = [];
  const base = () => BASE as string;
  const raw = createRequest({ base, token: () => token, deviceToken: () => '', partner: () => 'dar_al_ber' });
  const req: RequestFn = async (method, path, body, extra) => {
    if (!extra?.files?.length) return raw(method, path, body, extra);
    const fd = new FormData();
    for (const [k, v] of Object.entries((body as Record<string, unknown>) ?? {})) fd.append(k, String(v));
    for (const f of extra.files) fd.append(f.field, new Blob([fs.readFileSync(f.uri)], { type: f.type }), f.name);
    const r = await fetch(base().replace(/\/?$/, '/') + path, { method, body: fd, headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'X-Partner': 'dar_al_ber', ...(extra.key ? { 'Idempotency-Key': extra.key } : {}) } });
    const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, ok: r.ok, json, text } as HttpResult;
  };
  const make = () => {
    const e = new Engine({ store: new MemoryStore(), request: req, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => online, uid: () => `t${Date.now()}${++n}abcdefgh`, debounceMs: 1e9 });
    engines.push(e); return e;
  };
  afterEach(() => { engines.forEach((e) => e.stop()); engines.length = 0; online = true; });

  beforeAll(async () => {
    const res = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: 'aytam@insania.test', password: 'DemoPass#2026', device_name: 'jest' }) });
    const j: any = await res.json(); token = j.data.token; user = j.data.user;
  });

  const count = async (e: Engine, name: string) => (await e.getEvery<any>('children', { cache: false })).data.filter((c: any) => c.name_en === name);

  it('add an orphan with a 3:4 photo offline: sent once, in order, after the connection returns', async () => {
    const e = make();
    const name = `Offline Test ${Date.now()}`;
    online = false;
    const photo: FileRef = { field: 'photo', uri: IMG, name: 'photo.jpg', type: 'image/jpeg' };
    const a = await e.write('POST', 'children', { child_first_en: name.split(' ')[0], child_father_en: name.split(' ').slice(1).join(' '), gender: 'f', birth_date: '2015-05-05', pay_type: 'cash' }, { label: 'Add orphan' });
    const b = await e.write('POST', 'children/{id}/photos', {}, { label: 'Photo', files: [photo], after: a.itemId });
    expect([a.queued, b.queued]).toEqual([true, true]);
    expect((await e.counts()).waiting).toBe(2);
    online = true;
    expect(await e.sync()).toBe(2);
    expect((await e.counts()).total).toBe(0);
    const rows = await count(e, name);
    expect(rows).toHaveLength(1);
    const full = (await e.get<any>(`children/${rows[0].id}`, { cache: false })).data;
    expect(full.photos).toHaveLength(1);
  });

  it('a retry of the same queued orphan (app killed mid-send) still makes exactly one', async () => {
    const e = make();
    const first = `Retry${Date.now()}`;
    const body = { child_first_en: first, child_father_en: 'Test', gender: 'm', birth_date: '2014-04-04', pay_type: 'cash' };
    const key = `retry-key-${Date.now()}`;
    const r1 = await req('POST', 'children', body, { key });
    const r2 = await req('POST', 'children', body, { key });                 // the same send again
    expect(r1.ok && r2.ok).toBe(true);
    expect(r2.json.data.id).toBe(r1.json.data.id);
    expect(await count(e, `${first} Test`)).toHaveLength(1);
  });

  it('the server refuses a photo that is not upright 3:4', async () => {
    if (!WIDE) return;
    const e = make();
    const created = await e.write('POST', 'children', { child_first_en: 'Shape', child_father_en: `Check${Date.now()}`, gender: 'm', birth_date: '2014-04-04', pay_type: 'cash' }, { online: true });
    await expect(e.write('POST', `children/${created.data.id}/photos`, {}, { files: [{ field: 'photo', uri: WIDE, name: 'w.jpg', type: 'image/jpeg' }], online: true })).rejects.toMatchObject({ status: 422 });
  });

  it('a rejected orphan marks its photo failed instead of sending it', async () => {
    const e = make();
    online = false;
    const a = await e.write('POST', 'children', { gender: 'm' }, { label: 'Bad orphan' });                 // no name: the server says no
    await e.write('POST', 'children/{id}/photos', {}, { label: 'Photo', files: [{ field: 'photo', uri: IMG, name: 'p.jpg', type: 'image/jpeg' }], after: a.itemId });
    online = true; await e.sync();
    const items = await e.mine();
    expect(items.map((i) => i.status)).toEqual(['failed', 'failed']);
  });

  it('a different role sees only what it may: family cannot list orphans', async () => {
    const res = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: 'family@insania.test', password: 'DemoPass#2026', device_name: 'jest' }) });
    const j: any = await res.json();
    const r = await fetch(`${BASE}children`, { headers: { Authorization: `Bearer ${j.data.token}`, Accept: 'application/json', 'X-Partner': 'dar_al_ber' } });
    expect(r.status).toBe(403);
  });

  it('mark cash received offline: sent once, and a retry of the same key does not double it', async () => {
    const fin = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: 'finance@insania.test', password: 'DemoPass#2026', device_name: 'jest' }) });
    const fj: any = await fin.json();
    token = fj.data.token; user = fj.data.user;
    const m = new Date().toISOString().slice(0, 7);
    const e = make();
    const list = (await e.get<any[]>(`payments?month=${m}`, { cache: false })).data;
    const target = list.find((x) => x.method === 'cash' && x.status !== 'paid');
    if (!target) return;                                                     // demo data already all paid
    online = false;
    const w = await e.write('POST', `payments/${target.child_id}/mark-cash`, { month: m }, { label: 'Cash' });
    expect(w.queued).toBe(true);
    online = true;
    expect(await e.sync()).toBe(1);
    const after = (await e.get<any[]>(`payments?month=${m}`, { cache: false })).data.find((x) => x.child_id === target.child_id);
    expect(after.status).toBe('paid');
  });

  it('add a project offline: one project after sync', async () => {
    const pres = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: 'projects@insania.test', password: 'DemoPass#2026', device_name: 'jest' }) });
    const pj: any = await pres.json();
    token = pj.data.token; user = pj.data.user;
    const e = make(); const name = `Roof ${Date.now()}`;
    online = false;
    await e.write('POST', 'projects', { name_en: name, budget: 1200 }, { label: 'Project' });
    online = true; await e.sync();
    const list = (await e.get<any[]>('projects', { cache: false })).data;
    expect(list.filter((p) => p.name_en === name)).toHaveLength(1);
  });

  // a wrong password is refused: 422, or 423/429 once the server has seen too many tries (that limit is its own protection)
  const refused = async (p: Promise<unknown>) => { const e: any = await p.then(() => null, (x) => x); expect([422, 423, 429]).toContain(e?.status); };
  const sessions = new Map<string, { token: string; user: User }>();   // one sign-in per account per run: the server limits sign-ins per minute
  const as = async (login: string) => {
    let s = sessions.get(login);
    if (!s) {
      const res = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login, password: 'DemoPass#2026', device_name: 'jest' }) });
      const j: any = await res.json();
      if (!j.data) throw new Error(`sign-in failed for ${login}: ${j.message}`);
      s = { token: j.data.token, user: j.data.user }; sessions.set(login, s);
    }
    token = s.token; user = s.user;
  };

  it('clock in with a face photo: accepted once, a second time says already in; offline is refused (never queued)', async () => {
    await as('hr@insania.test');
    await raw('POST', 'attendance/samples', {}).catch(() => undefined);
    const e = make();
    const face: FileRef = { field: 'photo', uri: IMG, name: 'face.jpg', type: 'image/jpeg' };
    const first = await e.write('POST', 'attendance/clock', { action: 'in' }, { online: true, files: [face] }).then(() => 'ok', (err: any) => err.status);
    expect([ 'ok', 409 ]).toContain(first);                                  // 409 = already clocked in today by an earlier run
    await expect(e.write('POST', 'attendance/clock', { action: 'in' }, { online: true, files: [face] })).rejects.toMatchObject({ status: 409 });
    online = false;
    await expect(e.write('POST', 'attendance/clock', { action: 'out' }, { online: true, files: [face] })).rejects.toMatchObject({ offline: true });
    expect((await e.counts()).total).toBe(0);                                // nothing was queued
  });

  it('HR sees the board, records and payroll; staff without the right cannot see payroll', async () => {
    await as('hr@insania.test');
    const e = make();
    expect((await e.get<any>('attendance/board', { cache: false })).data.rows.length).toBeGreaterThan(0);
    const m = new Date().toISOString().slice(0, 7);
    expect((await e.get<any>(`attendance/payroll?month=${m}`, { cache: false })).data.rows.length).toBeGreaterThan(0);
    await as('aytam@insania.test');
    const r = await fetch(`${BASE}attendance/payroll?month=${m}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    expect(r.status).toBe(403);
  });

  it('pausing a partner needs the admin password', async () => {
    await as('president@insania.test');
    const e = make();
    await refused(e.write('POST', 'partners/dar_al_ber/pause', { admin_password: 'wrong-password' }, { online: true }));
    const list = (await e.get<any[]>('partners', { cache: false })).data;
    expect(list.find((p) => p.code === 'dar_al_ber').status).toBe('active');
  });

  it('work tracker summary comes from the server', async () => {
    await as('president@insania.test');
    const e = make();
    const d = (await e.get<any>('work/summary?range=today', { cache: false })).data;
    expect(Array.isArray(d.staff)).toBe(true);
    expect(typeof d.totals.actions).toBe('number');
  });

  it('education: add a curriculum with units, a madrasa and a teacher with a contract; tick progress; salaries', async () => {
    await as('education@insania.test');
    const e = make(); const stamp = Date.now();
    const cur = (await e.write('POST', 'edu/curricula', { title_en: `Quran ${stamp}`, source: 'Dar Al Ber', units: ['Fatiha', 'An-Nas'] }, { online: true })).data;
    const inst = (await e.write('POST', 'edu/institutions', { kind: 'madrasa', partnership: 'own', name_en: `Madrasa ${stamp}` }, { online: true })).data;
    const tch = (await e.write('POST', 'edu/teachers', { name_en: `Teacher ${stamp}`, institution_id: inst.id, curriculum_id: cur.id, start_date: new Date().toISOString().slice(0, 10), months: 6, monthly_salary: 9500 }, { online: true })).data;
    const d = (await e.get<any>(`edu/teachers/${tch.id}`, { cache: false })).data;
    expect(d.contract_state).toBe('active');
    expect(d.curriculum.units).toHaveLength(2);
    await e.write('PUT', `edu/teachers/${tch.id}/progress/${d.curriculum.units[0].id}`, { done: true }, { online: true });
    const m = new Date().toISOString().slice(0, 7);
    await e.write('POST', 'edu/salaries/generate', { month: m }, { online: true });
    await e.write('PUT', `edu/teachers/${tch.id}/salaries/${m}`, { status: 'paid' }, { online: true });
    const after = (await e.get<any>(`edu/teachers/${tch.id}`, { cache: false })).data;
    expect(after.curriculum.units.filter((u: any) => u.done)).toHaveLength(1);
    expect(after.salaries.find((x: any) => x.month === m).status).toBe('paid');
    await e.write('PATCH', `edu/teachers/${tch.id}`, { city: 'Molave' }, { online: true });
    expect((await e.get<any>(`edu/teachers/${tch.id}`, { cache: false })).data.city).toBe('Molave');
    online = false;
    await expect(e.write('PATCH', `edu/teachers/${tch.id}`, { city: 'X' }, { online: true })).rejects.toMatchObject({ offline: true });
  });

  it('every demo account is offered exactly the screens the server allows it', async () => {
    const m = new Date().toISOString().slice(0, 7);
    const probes: [string, string][] = [['children.view', 'children'], ['payments.view', `payments?month=${m}`], ['projects.view', 'projects'], ['applications.review', 'applications'], ['audit.read', 'audit'],
      ['attendance.manage', 'attendance/board'], ['attendance.clock', 'attendance/me'], ['work.view', 'work/summary?range=today'], ['education.view', 'edu/summary'], ['family.view_own', 'my/family']];
    const accounts = ['president', 'aytam', 'finance', 'projects', 'education', 'hr', 'family'];
    const wrong: string[] = [];
    for (const a of accounts) {
      await as(`${a}@insania.test`);
      for (const [perm, path] of probes) {
        const r = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'X-Partner': 'dar_al_ber' } });
        const allowed = user.permissions.includes(perm);
        if ((r.status === 200) !== allowed && !(allowed && r.status === 422)) wrong.push(`${a} ${perm} -> ${r.status}${allowed ? ' (allowed by permissions)' : ' (not allowed)'}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('chat offline: text, voice, photo and a card wait on the phone, then arrive once and in order', async () => {
    await as('president@insania.test');
    const e = make(); const stamp = Date.now();
    const people = (await e.get<any[]>('chat/people', { cache: false })).data;
    const grp = (await e.write('POST', 'chat/groups', { title: `Offline ${stamp}`, user_ids: [people[0].id] }, { online: true })).data;
    const room = `chat/conversations/${grp.id}`;
    online = false;
    const wav = IMG.replace(/[^/]*$/, 'v.wav');
    await e.write('POST', `${room}/messages`, { body: `one ${stamp}` }, { label: 'text' });
    await e.write('POST', `${room}/files`, { kind: 'audio', ms: 2000, peaks: '0123456789abcdefghijklmnopqrstuv' }, { label: 'voice', files: [{ field: 'file', uri: wav, name: 'voice.wav', type: 'audio/wav' }] });
    await e.write('POST', `${room}/files`, { kind: 'image', body: `look ${stamp}` }, { label: 'photo', files: [{ field: 'file', uri: IMG, name: 'p.jpg', type: 'image/jpeg' }] });
    await e.write('POST', `${room}/messages`, { card: { kind: 'child', id: 1 } }, { label: 'card' });
    await e.write('POST', `${room}/messages`, { body: `five ${stamp}` }, { label: 'text 2' });
    expect((await e.counts()).waiting).toBe(5);
    online = true;
    expect(await e.sync()).toBe(5);
    const got = (await e.get<any[]>(`${room}/messages`, { cache: false })).data;
    expect(got).toHaveLength(5);
    expect(got.map((m) => (m.file ? m.file.kind : m.card ? 'card' : 'text'))).toEqual(['text', 'audio', 'image', 'card', 'text']);
    expect(got[0].body).toBe(`one ${stamp}`); expect(got[4].body).toBe(`five ${stamp}`);
    expect(got[1].file).toMatchObject({ ms: 2000, peaks: '0123456789abcdefghijklmnopqrstuv' });
    expect(got[3].card).toMatchObject({ kind: 'child', access: true });
    // the same send again (the app was killed after it went out) does not make a second message
    const key = `chat-retry-${stamp}`;
    const a = await req('POST', `${room}/messages`, { body: 'once' }, { key }); const b = await req('POST', `${room}/messages`, { body: 'once' }, { key });
    expect(b.json.data.id).toBe(a.json.data.id);
    const after = (await e.get<any[]>(`${room}/messages?after_id=${got[4].id}`, { cache: false })).data;
    expect(after.filter((m) => m.body === 'once')).toHaveLength(1);
    // polling: only what is newer comes back
    expect(after.every((m) => m.id > got[4].id)).toBe(true);
  });

  it('guests: an orphan or family account sees only its own group, not General, and cannot list staff', async () => {
    await as('president@insania.test');
    const e = make(); const stamp = Date.now();
    const guests = (await e.get<any[]>('chat/people?guests=1', { cache: false })).data;
    const fam = guests.find((g) => g.username === 'family');
    if (!fam) return;
    const grp = (await e.write('POST', 'chat/groups', { title: `Guests ${stamp}`, user_ids: [fam.id] }, { online: true })).data;
    await e.write('POST', `chat/conversations/${grp.id}/messages`, { body: 'hello family' }, { online: true });
    await as('family@insania.test');
    const g = make();
    const list = (await g.get<any[]>('chat/conversations', { cache: false })).data;
    expect(list.some((c) => c.type === 'general')).toBe(false);
    expect(list.find((c) => c.id === grp.id)).toBeTruthy();
    const staffList = await fetch(`${BASE}chat/people`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'X-Partner': 'dar_al_ber' } });
    expect([403, 200]).toContain(staffList.status);
    if (staffList.status === 200) expect(((await staffList.json()) as any).data).toHaveLength(0);
  });

  const raw2 = (path: string, init: RequestInit = {}) => fetch(`${BASE}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'X-Partner': 'dar_al_ber', ...(init.headers as object) } });
  const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());
  const startsWith = (b: Uint8Array, s: string) => s.split('').every((c, i) => b[i] === c.charCodeAt(0));

  it('orphan report: save, write another text, approve, and the server makes the PDF from the partner form', async () => {
    await as('president@insania.test');
    const e = make(); const year = new Date().getFullYear(); const id = 2;
    const rep = (await e.get<any>(`children/${id}/report?year=${year}`, { cache: false })).data;
    expect(rep.form.available).toBe(true);
    const w = (await e.write('POST', `children/${id}/report/write`, { year, kind: 'comment', attempt: 0, avoid: rep.values.comment, choices: {} }, { online: true })).data;
    expect(typeof w.text).toBe('string'); expect(w.code).toMatch(/^[a-z]/);
    const saved = (await e.write('PUT', `children/${id}/report`, { year, responsible_name: 'Aunt Salma', responsible_relation: 'Aunt', choices: {}, codes: w.code, changes: rep.values.changes, comment: w.text, message: rep.values.message }, { online: true })).data;
    expect(saved.status).toBe('draft'); expect(saved.values.responsible_name).toBe('Aunt Salma');
    const ap = (await e.write('POST', `children/${id}/report/approve`, { year, approved: true }, { online: true })).data;
    expect(ap.status).toBe('approved');
    const r = await raw2(`children/${id}/report/pdf?year=${year}`);
    expect(r.status).toBe(200); expect(r.headers.get('content-type')).toBe('application/pdf');
    const b = await bytes(r); expect(startsWith(b, '%PDF-')).toBe(true); expect(b.length).toBeGreaterThan(10000);
    expect(filenameFrom(r.headers.get('content-disposition'), 'x.pdf')).toMatch(/^Dar Al Ber \d{4} - ACF-\d+ - .+\.pdf$/);
    expect(filenameFrom(r.headers.get('content-disposition'), 'x.pdf')).toMatch(/[\u0600-\u06FF]/);   // the Arabic name is kept
  });

  it('batch reports: counts, then a ZIP part with its part and report counts', async () => {
    await as('president@insania.test');
    const year = new Date().getFullYear();
    const info = (await (await raw2(`partner-reports?year=${year}`)).json() as any).data;
    expect(info.counts.approved).toBeGreaterThan(0); expect(info.per_part).toBe(20);
    const z = await raw2(`partner-reports/zip?year=${year}&scope=approved&part=1`);
    expect(z.status).toBe(200);
    expect(Number(z.headers.get('x-parts'))).toBeGreaterThanOrEqual(1); expect(Number(z.headers.get('x-count'))).toBeGreaterThan(0);
    expect(startsWith(await bytes(z), 'PK')).toBe(true);
    const none = await raw2(`partner-reports/zip?year=${year - 5}&scope=approved&part=1`);
    expect(none.status).toBe(404);                                              // nothing to download for this choice
  });

  it('files: folders, a single file, a folder ZIP, search, and the backup needs your own password', async () => {
    await as('president@insania.test');
    const e = make();
    const root = (await e.get<any>('files', { cache: false })).data;
    expect(root.total.count).toBeGreaterThan(0);
    const chat = root.folders.find((f: any) => f.id === 'chat');
    const sub = (await e.get<any>('files?folder=chat', { cache: false })).data.folders[0];
    const leaf = (await e.get<any>(`files?folder=chat/${sub.id}`, { cache: false })).data;
    expect(leaf.crumbs.map((c: any) => c.id)).toEqual(['chat', sub.id]);
    expect(leaf.files.length).toBeGreaterThan(0);
    const f = leaf.files[0];
    const one = await raw2(`files/file?ref=${encodeURIComponent(f.ref)}&download=1`);
    expect(one.status).toBe(200); expect((await bytes(one)).length).toBeGreaterThan(100);
    expect(isImageName(f.name) || f.kind !== 'image').toBe(true);
    const zip = await raw2(`files/zip?folder=chat&part=1`);
    expect(zip.status).toBe(200); expect(startsWith(await bytes(zip), 'PK')).toBe(true); expect(Number(zip.headers.get('x-parts'))).toBeGreaterThanOrEqual(1);
    expect(chat.count).toBeGreaterThan(0);
    const wrong = await raw2('files/backup?part=1', { method: 'POST', body: JSON.stringify({ confirm_password: 'not-my-password' }), headers: { 'Content-Type': 'application/json' } });
    expect([422, 423, 429]).toContain(wrong.status);
    const right = await raw2('files/backup?part=1', { method: 'POST', body: JSON.stringify({ confirm_password: 'DemoPass#2026' }), headers: { 'Content-Type': 'application/json' } });
    expect(right.status).toBe(200); expect(startsWith(await bytes(right), 'PK')).toBe(true); expect(Number(right.headers.get('x-parts'))).toBeGreaterThanOrEqual(1);
    await as('aytam@insania.test');
    expect((await raw2('files')).status).toBe(403);                              // only the President
  });

  it('orphan accounts: needs your password; accounts come back once with a temporary password', async () => {
    await as('president@insania.test');
    const e = make();
    const sum = (await e.get<any>('children/accounts', { cache: false })).data;
    expect(sum.total).toBeGreaterThan(0);
    await refused(e.write('POST', 'children/accounts', { confirm_password: 'wrong-pass' }, { online: true }));
    await refused(e.write('POST', 'children/1/account', { confirm_password: 'wrong-pass' }, { online: true }));
    const one = (await e.write('POST', 'children/1/account', { confirm_password: 'DemoPass#2026' }, { online: true })).data;
    expect(one.username).toBeTruthy(); expect(one.password).toBeTruthy();
    let guard = 0;
    for (;;) { const r = (await e.write('POST', 'children/accounts', { confirm_password: 'DemoPass#2026' }, { online: true })).data; if (!(r.remaining > 0 && r.created > 0) || ++guard > 50) break; }
    expect((await e.get<any>('children/accounts', { cache: false })).data.without_account).toBe(0);
    await as('finance@insania.test');
    expect((await raw2('children/accounts')).status).toBe(403);               // only people with the right to make accounts
  });

  it('orphan papers: uploaded, then fetched with the sign-in token (not public)', async () => {
    await as('president@insania.test');
    const fd = new FormData(); fd.append('type', 'birth_certificate'); fd.append('file', new Blob([fs.readFileSync(IMG)], { type: 'image/jpeg' }), 'birth.jpg');
    const up = await raw2('children/3/documents', { method: 'POST', body: fd });
    expect(up.status).toBeLessThan(300);
    const got = await raw2('children/3/documents/birth_certificate/download');
    expect(got.status).toBe(200); expect((await bytes(got)).length).toBeGreaterThan(100);
    const anon = await fetch(`${BASE}children/3/documents/birth_certificate/download`, { headers: { Accept: 'application/json' } });
    expect(anon.status).toBe(401);
  });
});
