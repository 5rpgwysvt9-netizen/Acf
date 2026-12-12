import { Engine, DEPENDENCY_FAILED } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { FileRef, HttpResult, RequestFn } from '../src/data/types';

const ok = (data: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { data }, text: '' });
const bad = (status: number): HttpResult => ({ status, ok: false, json: { message: 'No' }, text: '' });
const photo: FileRef = { field: 'photo', uri: 'file:///private/p1.jpg', name: 'photo.jpg', type: 'image/jpeg' };

const engines: Engine[] = [];
afterEach(() => { engines.forEach((e) => e.stop()); engines.length = 0; });

function setup(online = false) {
  let on = online; let n = 0; let clock = 1_700_000_000_000;
  const calls: { method: string; path: string; key?: string; files?: FileRef[] }[] = [];
  const script: HttpResult[] = [];
  const dropped: FileRef[][] = [];
  const request: RequestFn = async (method, path, _b, extra) => { calls.push({ method, path, key: extra?.key, files: extra?.files }); return script.shift() ?? ok(); };
  const store = new MemoryStore();
  const engine = new Engine({ store, request, getUser: () => ({ id: 1, permissions: [] }), getPartner: () => 'dar_al_ber', isOnline: () => on, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9, now: () => clock, dropFiles: async (f) => { dropped.push(f); } });
  engines.push(engine);
  return { engine, store, calls, script, dropped, setOnline: (v: boolean) => { on = v; }, tick: (ms: number) => { clock += ms; } };
}

describe('orphan then photo, queued offline', () => {
  it('sends the orphan, then the photo to the new orphan id, each once, in order', async () => {
    const t = setup(false);
    const a = await t.engine.write('POST', 'children', { child_first_en: 'Sami' }, { label: 'Add orphan' });
    const b = await t.engine.write('POST', 'children/{id}/photos', {}, { label: 'Photo', files: [photo], after: a.itemId });
    expect(a.queued && b.queued).toBe(true);
    t.setOnline(true);
    t.script.push(ok({ id: 77 }), ok({}));
    await t.engine.sync();
    expect(t.calls.map((c) => c.path)).toEqual(['children', 'children/77/photos']);
    expect(t.calls[1].files).toEqual([photo]);
    expect((await t.engine.counts()).total).toBe(0);
    expect(t.dropped).toEqual([[photo]]);                 // private copy deleted after sending
    expect(t.calls[0].key).not.toBe(t.calls[1].key);
  });
  it('keeps the new id if the app stops between the two sends', async () => {
    const t = setup(false);
    const a = await t.engine.write('POST', 'children', {}, {});
    await t.engine.write('POST', 'children/{id}/photos', {}, { files: [photo], after: a.itemId });
    t.setOnline(true);
    t.script.push(ok({ id: 5 }), { status: 503, ok: false, json: null, text: '' });
    await t.engine.sync();                                  // orphan sent, photo hit a server error
    expect((await t.engine.counts()).total).toBe(1);
    await t.engine.sync();                                  // too soon: the server asked the app to wait
    expect(t.calls).toHaveLength(2);
    t.tick(60e3);
    t.script.push(ok({}));
    await t.engine.sync();
    expect(t.calls.map((c) => c.path)).toEqual(['children', 'children/5/photos', 'children/5/photos']);
  });
  it('does not send the photo when the orphan was rejected', async () => {
    const t = setup(false);
    const a = await t.engine.write('POST', 'children', {}, { label: 'Add orphan' });
    await t.engine.write('POST', 'children/{id}/photos', {}, { files: [photo], after: a.itemId });
    t.setOnline(true);
    t.script.push(bad(422));
    await t.engine.sync();
    const items = await t.engine.mine();
    expect(items.map((i) => i.status)).toEqual(['failed', 'failed']);
    expect(items[1].error).toBe(DEPENDENCY_FAILED);
    expect(t.calls.map((c) => c.path)).toEqual(['children']);
  });
  it('discarding an item deletes its private files', async () => {
    const t = setup(false);
    const w = await t.engine.write('POST', 'children/9/photos', {}, { files: [photo] });
    await t.engine.discard(w.itemId!);
    expect(t.dropped).toEqual([[photo]]);
  });
  it('a different user signing in wipes the files too', async () => {
    const t = setup(false);
    await t.engine.write('POST', 'children/9/photos', {}, { files: [photo] });
    await t.engine.wipeAll();
    expect(t.dropped).toEqual([[photo]]);
    expect((await t.engine.counts()).total).toBe(0);
  });
  it('patchCache changes saved lists so a queued change shows at once', async () => {
    const t = setup(true);
    t.script.push(ok([{ id: 1 }]));
    await t.engine.get('children?per_page=100');
    await t.engine.patchCache('children?', (p) => ({ ...p, data: p.data.concat([{ id: -1, _pending: true }]) }));
    t.setOnline(false);
    expect((await t.engine.get('children?per_page=100')).data).toHaveLength(2);
  });
});
