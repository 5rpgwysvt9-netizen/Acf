/**
 * Runs the real offline engine against a STAGING API with fictional demo data.
 * Skipped unless ACF_STAGING_API is set, e.g.  ACF_STAGING_API=http://127.0.0.1:8000/api/ ACF_TEST_IMG=/path/p34.jpg npm test -- live-api
 * (Node cannot send React Native file objects, so multipart is built here from a Blob; the field names are the real ones.)
 */
import fs from 'fs';
import { createRequest } from '../src/api/client';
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
    const name = `Retry Test ${Date.now()}`;
    const body = { child_first_en: name.split(' ')[0], child_father_en: 'Test', gender: 'm', birth_date: '2014-04-04', pay_type: 'cash' };
    const key = `retry-key-${Date.now()}`;
    const r1 = await req('POST', 'children', body, { key });
    const r2 = await req('POST', 'children', body, { key });                 // the same send again
    expect(r1.ok && r2.ok).toBe(true);
    expect(r2.json.data.id).toBe(r1.json.data.id);
    expect(await count(e, `${name.split(' ')[0]} Test`)).toHaveLength(1);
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
});
