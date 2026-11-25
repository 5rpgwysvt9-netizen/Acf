import { choosePartner, partnerName, type Partner } from '../src/data/partners';
import { fixedPaths } from '../src/data/prefetch';
import { Engine } from '../src/data/engine';
import { MemoryStore } from '../src/data/store';
import type { RequestFn } from '../src/data/types';

const P = (code: string, status: string): Partner => ({ code, name_en: code.toUpperCase(), name_ar: `${code}-ar`, status });
const list = [P('dar_al_ber', 'active'), P('sharjah_charity', 'paused'), P('dubai_charity', 'not_setup')];

describe('choosePartner', () => {
  it('keeps a working partner', () => expect(choosePartner([P('a', 'active'), P('b', 'active')], 'b', false)?.code).toBe('b'));
  it('a paused partner gives way to a working one for staff', () => expect(choosePartner(list, 'sharjah_charity', false)?.code).toBe('dar_al_ber'));
  it('the President may stay in a paused partner', () => expect(choosePartner(list, 'sharjah_charity', true)?.code).toBe('sharjah_charity'));
  it('with none working the paused one stays', () => expect(choosePartner([P('dar_al_ber', 'paused')], 'dar_al_ber', false)?.code).toBe('dar_al_ber'));
  it('falls back to Dar Al Ber, then null', () => {
    expect(choosePartner([P('dar_al_ber', 'not_setup')], 'zzz', false)?.code).toBe('dar_al_ber');
    expect(choosePartner([], 'dar_al_ber', false)).toBeNull();
  });
  it('names by language', () => {
    expect(partnerName(list[0], 'ar')).toBe('dar_al_ber-ar');
    expect(partnerName(list[0], 'en')).toBe('DAR_AL_BER');
  });
});

const engs: Engine[] = [];
afterEach(() => { engs.forEach((e) => e.stop()); engs.length = 0; });

describe('offline download', () => {
  it('asks only for pages the person may see', () => {
    expect(fixedPaths(() => false)).toEqual(['dashboard', 'notices', 'partners', 'setup']);
    expect(fixedPaths((p) => p === 'projects.view')).toContain('projects');
  });
  function make(script: ('429' | 'ok' | 'network')[]) {
    let n = 0;
    const calls: string[] = [];
    const request: RequestFn = async (_m, path) => {
      calls.push(path);
      const s = script.shift() ?? 'ok';
      if (s === 'network') { const e: any = new Error('network'); e.network = true; throw e; }
      return s === '429' ? { status: 429, ok: false, json: null, text: '' } : { status: 200, ok: true, json: { data: [path] }, text: '' };
    };
    const engine = new Engine({ store: new MemoryStore(), request, getUser: () => ({ id: 1, permissions: [] }), getPartner: () => 'dar_al_ber', isOnline: () => true, uid: () => `id${++n}abcdefgh`, debounceMs: 1e9 });
    engs.push(engine);
    return { engine, calls };
  }
  it('saves every page and reports progress', async () => {
    const { engine } = make([]);
    const seen: number[] = [];
    const r = await engine.prefetch(['a', 'b', 'c'], 0, (d) => seen.push(d));
    expect(r).toEqual({ saved: 3, stopped: false });
    expect(seen).toEqual([1, 2, 3]);
    expect((await engine.get('b', { forceNet: false })).data).toEqual(['b']);
  });
  it('stops on 429 (rate limit)', async () => {
    const { engine, calls } = make(['ok', '429']);
    const r = await engine.prefetch(['a', 'b', 'c'], 0);
    expect(r).toEqual({ saved: 1, stopped: true });
    expect(calls).toEqual(['a', 'b']);
  });
  it('skips copies newer than maxAge', async () => {
    const { engine, calls } = make([]);
    await engine.prefetch(['a'], 0);
    await engine.prefetch(['a'], 600000);
    expect(calls).toEqual(['a']);
  });
});
