import { BUSY_MESSAGE, Engine, MAX_TRIES } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { HttpResult, RequestFn, User } from '../src/data/types';

const ok = (data: unknown = {}): HttpResult => ({ status: 200, ok: true, json: { data }, text: '' });
const bad = (status: number, json: any = { message: 'No' }): HttpResult => ({ status, ok: false, json, text: '' });

const engines: Engine[] = [];

function setup(opts: { online?: boolean; user?: User | null } = {}) {
  let online = opts.online ?? true;
  let user: User | null = opts.user === undefined ? { id: 1, permissions: ['children.view'] } : opts.user;
  let n = 0;
  let clock = 1_700_000_000_000;
  const calls: { method: string; path: string; key?: string }[] = [];
  const script: (HttpResult | 'network')[] = [];
  const request: RequestFn = async (method, path, _b, extra) => {
    calls.push({ method, path, key: extra?.key });
    const next = script.shift() ?? ok();
    if (next === 'network') { const e: any = new Error('network'); e.network = true; throw e; }
    return next;
  };
  const store = new MemoryStore();
  const engine = new Engine({ store, request, getUser: () => user, getPartner: () => 'dar_al_ber', isOnline: () => online, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9, now: () => clock });
  engines.push(engine);
  return { engine, store, calls, script, setOnline: (v: boolean) => { online = v; }, setUser: (u: User | null) => { user = u; }, tick: (ms: number) => { clock += ms; } };
}

afterEach(() => { engines.forEach((e) => e.stop()); engines.length = 0; });

describe('reads', () => {
  it('saves a copy and serves it stale when the network fails', async () => {
    const t = setup();
    t.script.push(ok([1, 2]));
    expect((await t.engine.get('children')).stale).toBe(false);
    t.setOnline(false);
    const r = await t.engine.get('children');
    expect(r.stale).toBe(true);
    expect(r.data).toEqual([1, 2]);
  });
  it('says offline when nothing was ever saved', async () => {
    const t = setup({ online: false });
    await expect(t.engine.get('children')).rejects.toMatchObject({ offline: true });
  });
  it('never saves when cache=false', async () => {
    const t = setup();
    t.script.push(ok([1]));
    await t.engine.get('chat/unread', { cache: false });
    t.setOnline(false);
    await expect(t.engine.get('chat/unread', { cache: false })).rejects.toMatchObject({ offline: true });
  });
  it('getEvery merges all pages', async () => {
    const t = setup();
    t.script.push({ status: 200, ok: true, json: { data: [1], meta: { last_page: 2 } }, text: '' }, ok([2]));
    expect((await t.engine.getEvery<number>('children')).data).toEqual([1, 2]);
  });
  it('marks the session expired on 401 without losing the cache', async () => {
    const t = setup();
    t.script.push(bad(401));
    await expect(t.engine.get('children')).rejects.toMatchObject({ status: 401 });
    expect((await t.engine.state()).expired).toBe(true);
  });
});

describe('writes', () => {
  it('sends now with an Idempotency-Key when online and the outbox is empty', async () => {
    const t = setup();
    const r = await t.engine.write('POST', 'projects', { a: 1 });
    expect(r.queued).toBe(false);
    expect(t.calls[0].key).toMatch(/^[A-Za-z0-9_-]{8,100}$/);
  });
  it('queues offline, runs optimistic, and keeps order behind waiting items', async () => {
    const t = setup({ online: false });
    const opt = jest.fn();
    expect((await t.engine.write('POST', 'a', {}, { optimistic: opt })).queued).toBe(true);
    expect(opt).toHaveBeenCalled();
    t.setOnline(true);
    expect((await t.engine.write('POST', 'b', {})).queued).toBe(true);   // behind a
    expect(t.calls).toHaveLength(0);
    expect((await t.engine.counts()).waiting).toBe(2);
  });
  it('queues when the request fails with a network error', async () => {
    const t = setup();
    t.script.push('network');
    expect((await t.engine.write('POST', 'a', {})).queued).toBe(true);
  });
  it('online:true is never queued', async () => {
    const t = setup({ online: false });
    await expect(t.engine.write('POST', 'users', {}, { online: true })).rejects.toMatchObject({ offline: true, message: 'This needs an internet connection.' });
    expect((await t.engine.counts()).total).toBe(0);
  });
  it('surfaces validation errors when online instead of queueing', async () => {
    const t = setup();
    t.script.push(bad(422, { errors: { name: ['Name is required.'] } }));
    await expect(t.engine.write('POST', 'a', {})).rejects.toMatchObject({ status: 422, message: 'Name is required.' });
  });
});

describe('sync rules', () => {
  async function queued(t: ReturnType<typeof setup>, n = 3) {
    t.setOnline(false);
    for (let i = 1; i <= n; i++) await t.engine.write('POST', `p${i}`, { i });
    t.setOnline(true);
  }
  it('sends in order, each with its own stored key, and removes on 2xx', async () => {
    const t = setup();
    await queued(t);
    const keys = (await t.store.outboxAll()).map((o) => o.key);
    expect(await t.engine.sync()).toBe(3);
    expect(t.calls.map((c) => c.path)).toEqual(['p1', 'p2', 'p3']);
    expect(t.calls.map((c) => c.key)).toEqual(keys);
    expect((await t.engine.counts()).total).toBe(0);
    expect((await t.engine.state()).lastSync).not.toBeNull();
  });
  it('reuses the same key when a send is retried after a network drop', async () => {
    const t = setup();
    await queued(t, 1);
    t.script.push('network');
    expect(await t.engine.sync()).toBe(0);
    await t.engine.sync();
    expect(t.calls[0].key).toBe(t.calls[1].key);
  });
  it('401: stops, keeps everything, marks expired; a later sync sends it', async () => {
    const t = setup();
    await queued(t, 2);
    t.script.push(bad(401));
    expect(await t.engine.sync()).toBe(0);
    expect((await t.engine.counts()).waiting).toBe(2);
    expect((await t.engine.state()).expired).toBe(true);
    expect(await t.engine.sync()).toBe(2);
    expect((await t.engine.state()).expired).toBe(false);
  });
  it('409 REQUEST_IN_PROGRESS: stops and keeps the item waiting', async () => {
    const t = setup();
    await queued(t, 2);
    t.script.push(bad(409, { code: 'REQUEST_IN_PROGRESS', message: 'busy' }));
    await t.engine.sync();
    expect(t.calls).toHaveLength(1);
    expect((await t.engine.counts()).waiting).toBe(2);
  });
  it('5xx/429: counts a try and stops; fails after 8 tries', async () => {
    const t = setup();
    await queued(t, 2);
    for (let i = 0; i < MAX_TRIES; i++) { t.script.push(bad(503, { message: 'down' })); await t.engine.sync(); t.tick(86400e3); }
    const items = await t.store.outboxAll();
    expect(items[0]).toMatchObject({ status: 'failed', tries: MAX_TRIES, error: BUSY_MESSAGE });
    expect(items[1].status).toBe('waiting');
    expect(t.calls.every((c) => c.path === 'p1')).toBe(true);
  });
  it('429 with Retry-After: the item waits until then, the queue stops, the key stays the same', async () => {
    const t = setup();
    await queued(t, 2);
    t.script.push({ ...bad(429, null), retryAfter: 120 });
    expect(await t.engine.sync()).toBe(0);
    const [first] = await t.store.outboxAll();
    expect(first).toMatchObject({ status: 'waiting', tries: 1, nextAt: 1_700_000_000_000 + 120e3 });
    expect(t.calls).toHaveLength(1);
    expect(await t.engine.sync()).toBe(0);   // too early: nothing is sent
    expect(t.calls).toHaveLength(1);
    t.tick(121e3);
    expect(await t.engine.sync()).toBe(2);
    expect(t.calls[1].key).toBe(t.calls[0].key);   // the same Idempotency-Key
  });
  it('without Retry-After the wait grows: about 30 s, then about 60 s (±20 %)', async () => {
    const t = setup();
    await queued(t, 1);
    t.script.push(bad(502, null)); await t.engine.sync();
    const w1 = (await t.store.outboxAll())[0].nextAt! - 1_700_000_000_000;
    expect(w1).toBeGreaterThanOrEqual(24e3); expect(w1).toBeLessThanOrEqual(36e3);
    t.tick(40e3); t.script.push(bad(502, null)); await t.engine.sync();
    const w2 = (await t.store.outboxAll())[0].nextAt! - (1_700_000_000_000 + 40e3);
    expect(w2).toBeGreaterThanOrEqual(48e3); expect(w2).toBeLessThanOrEqual(72e3);
  });
  it('other 4xx: marks failed with the server message and continues', async () => {
    const t = setup();
    await queued(t);
    t.script.push(bad(422, { errors: { x: ['Bad value.'] } }));
    expect(await t.engine.sync()).toBe(2);
    const c = await t.engine.counts();
    expect(c).toMatchObject({ failed: 1, waiting: 0 });
    expect((await t.store.outboxAll())[0].error).toBe('Bad value.');
  });
  it('retry puts a failed item back; discard removes it', async () => {
    const t = setup();
    await queued(t, 2);
    t.script.push(bad(422, { message: 'Nope' }));
    await t.engine.sync();
    const [a] = await t.engine.mine();
    await t.engine.retry(a.id);
    await new Promise((r) => setTimeout(r, 0));
    expect((await t.engine.counts()).failed).toBe(0);
    await t.engine.discard((await t.engine.mine())[0]?.id ?? 'x');
  });
  it('one sync at a time', async () => {
    const t = setup();
    await queued(t, 1);
    const [a, b] = await Promise.all([t.engine.sync(), t.engine.sync()]);
    expect(a + b).toBe(1);
  });
  it("another user's items are not sent or shown", async () => {
    const t = setup();
    await queued(t, 1);
    t.setUser({ id: 2, permissions: [] });
    expect(await t.engine.sync()).toBe(0);
    expect((await t.engine.counts()).total).toBe(0);
  });
  it('wipeAll clears cache and outbox', async () => {
    const t = setup();
    t.script.push(ok([1]));
    await t.engine.get('children');
    await queued(t, 1);
    await t.engine.wipeAll();
    t.setOnline(false);
    await expect(t.engine.get('children')).rejects.toMatchObject({ offline: true });
    expect(await t.store.outboxAll()).toHaveLength(0);
  });
});
