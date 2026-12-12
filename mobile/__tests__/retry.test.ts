import { createRequest } from '../src/api/client';
import { Backoff, isRetryable, once, parseRetryAfter, serverBusy, waitMs, withRetry } from '../src/api/retry';
import { BUSY_MESSAGE, messageOf } from '../src/data/engine';

const res = (status: number, retryAfter?: number) => ({ status, retryAfter });

afterEach(() => serverBusy.reset());

describe('retry rules', () => {
  it('only network errors and 408/425/429/500/502/503/504/520/522/524 are repeated', () => {
    for (const s of [408, 425, 429, 500, 502, 503, 504, 520, 522, 524]) expect(isRetryable(s)).toBe(true);
    for (const s of [400, 401, 403, 404, 409, 422, 501]) expect(isRetryable(s)).toBe(false);
    expect(isRetryable(null, true)).toBe(true);
  });
  it('waits Retry-After, else 30 s × 2^(n−1) with ±20 % jitter, never over 15 minutes', () => {
    expect(waitMs(1, 90)).toBe(90e3);
    expect(waitMs(1, undefined, () => 0.5)).toBe(30e3);
    expect(waitMs(2, undefined, () => 0.5)).toBe(60e3);
    expect(waitMs(1, undefined, () => 0)).toBe(24e3);
    expect(waitMs(1, undefined, () => 1)).toBe(36e3);
    expect(waitMs(20, undefined, () => 0.5)).toBe(15 * 60e3);
  });
  it('reads Retry-After as seconds or as a date', () => {
    expect(parseRetryAfter('120')).toBe(120);
    expect(parseRetryAfter(new Date(1_000_000 + 30e3).toUTCString(), 1_000_000)).toBe(30);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter('soon')).toBeUndefined();
  });
  it('at most 5 attempts, with the waits between them; 401 and 422 stop at once', async () => {
    const waits: number[] = [];
    const sleep = async (ms: number) => { waits.push(ms); };
    let n = 0;
    const r = await withRetry(async () => { n++; return res(503); }, { sleep, rand: () => 0.5 });
    expect(n).toBe(5); expect(r.status).toBe(503); expect(waits).toEqual([30e3, 60e3, 120e3, 240e3]);
    n = 0; await withRetry(async () => { n++; return res(401); }, { sleep }); expect(n).toBe(1);
    n = 0; await withRetry(async () => { n++; return res(422); }, { sleep }); expect(n).toBe(1);
    n = 0; waits.length = 0;
    await withRetry(async () => { n++; return n === 1 ? res(429, 7) : res(200); }, { sleep });
    expect(n).toBe(2); expect(waits).toEqual([7e3]);
  });
  it('the wait is on the wall clock: time spent in the background counts', async () => {
    let clock = 0; const timers: (() => void)[] = [];
    jest.useFakeTimers();
    try {
      let n = 0;
      const p = withRetry(async () => { n++; return n === 1 ? res(503) : res(200); }, { rand: () => 0.5, now: () => clock });
      await Promise.resolve(); await Promise.resolve();
      clock += 60e3;   // the phone slept for a minute: the 30 s wait is already over
      jest.advanceTimersByTime(5000);
      await expect(p).resolves.toEqual(res(200));
    } finally { jest.useRealTimers(); timers.length = 0; }
  });
  it('one identical request at a time', async () => {
    let n = 0; let release: () => void = () => undefined;
    const run = () => new Promise<number>((r) => { n++; release = () => r(n); });
    const a = once('k', run); const b = once('k', run);
    release();
    expect(await a).toBe(1); expect(await b).toBe(1); expect(n).toBe(1);
  });
  it('a backoff blocks until its time and clears on success', () => {
    let clock = 0; const b = new Backoff(() => clock, () => 0.5);
    b.fail(); expect(b.blocked()).toBe(true); clock += 31e3; expect(b.blocked()).toBe(false);
    b.fail(); expect(b.until).toBe(clock + 60e3); b.ok(); expect(b.blocked()).toBe(false);
  });
});

describe('API client', () => {
  const make = (status: number, headers: Record<string, string> = {}) => {
    const fetchImpl = jest.fn(async () => ({ status, ok: status < 300, text: async () => '{}', headers: { get: (k: string) => headers[k] ?? null } }));
    return { fetchImpl, request: createRequest({ base: () => 'https://x.test/api/', token: () => 't', deviceToken: () => '', partner: () => 'p', fetchImpl: fetchImpl as any }) };
  };
  it('a 429 hands over Retry-After and marks the server busy; a good answer clears it', async () => {
    const a = make(429, { 'Retry-After': '45' });
    expect((await a.request('POST', 'x', {})).retryAfter).toBe(45);
    expect(serverBusy.blocked()).toBe(true);
    await make(200).request('POST', 'x', {});
    expect(serverBusy.blocked()).toBe(false);
  });
  it('two identical reads at the same time make one call', async () => {
    const a = make(200);
    await Promise.all([a.request('GET', 'notices/count'), a.request('GET', 'notices/count')]);
    expect(a.fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('messages', () => {
  it('429 and 503 say the system is busy; a firewall 403 says so', () => {
    expect(messageOf({ status: 429, json: null, text: '' })).toBe(BUSY_MESSAGE);
    expect(messageOf({ status: 503, json: { message: 'x' }, text: '' })).toBe(BUSY_MESSAGE);
    expect(messageOf({ status: 403, json: null, text: 'Cloudflare firewall' })).toMatch(/blocked/);
  });
});
