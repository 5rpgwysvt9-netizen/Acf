import { fixedPaths, prepareOffline } from '../src/data/prefetch';

type Call = string;
function fakeEngine(opts: { tooMany?: boolean; offline?: boolean } = {}) {
  const calls: Call[] = []; const saved: string[] = [];
  const data: Record<string, any> = {
    'applications': { items: [{ id: 11 }, { id: 12 }], counts: {} },
    'edu/teachers': [{ id: 21 }], 'edu/institutions': [{ id: 31 }], 'edu/curricula': [{ id: 41 }],
    'chat/conversations': [{ id: 51 }, { id: 52 }],
  };
  const engine: any = {
    get: jest.fn(async (p: string) => { calls.push(`get ${p}`); return { data: data[p] ?? [], meta: {}, stale: false }; }),
    getEvery: jest.fn(async (p: string) => { calls.push(`every ${p}`); return { data: [{ id: 1 }, { id: 2 }, { id: 3 }], meta: {}, stale: false }; }),
    prefetch: jest.fn(async (paths: string[], _age: number, _cb: unknown, gap: number) => {
      for (const p of paths) { if (opts.offline) return { saved: saved.length, stopped: true }; if (opts.tooMany && saved.length >= 3) return { saved: saved.length, stopped: true }; saved.push(p); }
      void gap; return { saved: saved.length, stopped: false };
    }),
  };
  return { engine, calls, saved };
}
const all = () => true;
const only = (...perms: string[]) => (p: string) => perms.includes(p);

describe('what is saved for offline', () => {
  it('fixed pages follow the role: nothing extra for someone with no rights', () => {
    expect(fixedPaths(() => false)).toEqual(['dashboard', 'notices', 'partners', 'setup']);
    expect(fixedPaths(only('applications.review'))).toContain('applications');
    expect(fixedPaths(only('education.view'))).toEqual(expect.arrayContaining(['edu/summary', 'edu/teachers', 'edu/institutions', 'edu/curricula']));
    expect(fixedPaths(only('chat.guest'))).toContain('chat/conversations');
  });
  it('payments for the last four months for Finance and Reports', () => {
    const p = fixedPaths(only('payments.view'), 4, new Date(2026, 10, 25)).filter((x) => x.startsWith('payments'));
    expect(p).toEqual(['payments?month=2026-11', 'payments?month=2026-10', 'payments?month=2026-09', 'payments?month=2026-08']);
  });
});

describe('prepare for offline', () => {
  it('saves the lists, then the pages inside them (orphans, applications, teachers, places, curricula, chats)', async () => {
    const { engine, saved, calls } = fakeEngine();
    const ok = await prepareOffline(engine, { can: all });
    expect(ok).toBe(true);
    expect(calls).toContain('every children');   // every page of the orphans list, so search works offline
    for (const p of ['children/1', 'children/3', 'applications/11', 'edu/teachers/21', 'edu/institutions/31', 'edu/curricula/41', 'chat/conversations/51/messages', 'chat/conversations/52/info']) expect(saved).toContain(p);
  });
  it('a person who may not see orphans, applications, education or chat gets none of their pages', async () => {
    const { engine, saved, calls } = fakeEngine();
    await prepareOffline(engine, { can: only('projects.view') });
    expect(saved).toEqual(['dashboard', 'notices', 'partners', 'setup', 'projects']);
    expect(calls.filter((c) => c.startsWith('every') || c.startsWith('get'))).toEqual([]);
  });
  it('profiles are capped, so a very large list does not take forever', async () => {
    const { engine, saved } = fakeEngine();
    engine.getEvery = jest.fn(async () => ({ data: Array.from({ length: 500 }, (_, i) => ({ id: i + 1 })), meta: {}, stale: false }));
    await prepareOffline(engine, { can: only('children.view'), maxProfiles: 50 });
    expect(saved.filter((p) => /^children\/\d+$/.test(p))).toHaveLength(50);
  });
  it('goes gently: a short pause between requests', async () => {
    const { engine } = fakeEngine();
    await prepareOffline(engine, { can: only('projects.view') });
    expect(engine.prefetch.mock.calls.every((c: unknown[]) => typeof c[3] === 'number' && (c[3] as number) > 0)).toBe(true);
  });
  it('stops at once when the server says "too many requests", and reports it did not finish', async () => {
    const { engine, saved } = fakeEngine({ tooMany: true });
    expect(await prepareOffline(engine, { can: all })).toBe(false);
    expect(saved.some((p) => p.startsWith('edu/teachers/'))).toBe(false);   // the later stages were not started
  });
  it('with no connection it reports it did not finish and saves nothing', async () => {
    const { engine, saved } = fakeEngine({ offline: true });
    expect(await prepareOffline(engine, { can: all })).toBe(false); expect(saved).toEqual([]);
  });
  it('reports progress up to the full total', async () => {
    const { engine } = fakeEngine();
    engine.prefetch = jest.fn(async (paths: string[], _a: number, cb?: (d: number, t: number) => void) => { paths.forEach((_p, i) => cb?.(i + 1, paths.length)); return { saved: paths.length, stopped: false }; });
    const seen: [number, number][] = [];
    await prepareOffline(engine, { can: only('projects.view') }, (d, t) => seen.push([d, t]));
    expect(seen[seen.length - 1][0]).toBe(seen[seen.length - 1][1]);
  });
});
