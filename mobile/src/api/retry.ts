/**
 * One set of rules for "try again later" (MOBILE-APP-FIX-PUSH-TOKEN-AND-RETRIES, section 4).
 * - Only these answers are worth repeating: no network, 408, 425, 429, 500, 502, 503, 504, 520, 522, 524.
 * - Wait what the server asks (Retry-After), else 30 s, 60 s, 120 s, ... at most 15 minutes, with ±20 % jitter.
 * - At most 5 attempts. 401 stops at once (the person signs in again; nothing is lost).
 * - While the server said "busy" (429/5xx), background work (polls, the outbox, push) waits: `serverBusy`.
 */
export const RETRY_STATUSES: ReadonlySet<number> = new Set([408, 425, 429, 500, 502, 503, 504, 520, 522, 524]);
export const MAX_ATTEMPTS = 5;
const BASE_MS = 30_000;
const CAP_MS = 15 * 60_000;

export const isRetryable = (status: number | null | undefined, network = false) => network || (status != null && RETRY_STATUSES.has(status));
/** Answers that mean "the server is overloaded": everything in the background slows down. */
export const isBusy = (status: number | null | undefined) => status === 429 || (status != null && status >= 500 && RETRY_STATUSES.has(status));

/** Retry-After as seconds: a number ("120") or an HTTP date. Undefined when missing or nonsense. */
export function parseRetryAfter(v: string | null | undefined, now = Date.now()): number | undefined {
  if (!v) return undefined;
  const s = v.trim();
  if (/^\d+$/.test(s)) return Number(s);
  const at = Date.parse(s);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - now) / 1000));
}

/** How long to wait before attempt `attempt + 1` (attempt counts from 1). */
export function waitMs(attempt: number, retryAfterSec?: number, rand: () => number = Math.random): number {
  if (retryAfterSec !== undefined && retryAfterSec > 0) return Math.min(retryAfterSec, 24 * 3600) * 1000;
  const base = Math.min(BASE_MS * 2 ** Math.max(0, attempt - 1), CAP_MS);
  return Math.round(base * (0.8 + 0.4 * rand()));
}

/** A "not before" time that grows with each failure and clears on success. */
export class Backoff {
  until = 0;
  fails = 0;
  constructor(private now: () => number = Date.now, private rand: () => number = Math.random) {}
  blocked() { return this.now() < this.until; }
  fail(retryAfterSec?: number) { this.fails++; this.until = this.now() + waitMs(this.fails, retryAfterSec, this.rand); }
  ok() { this.fails = 0; this.until = 0; }
  reset() { this.ok(); }
}

/** Shared by the whole app: set by the API client when the server answers 429/5xx, cleared by the next good answer. */
export const serverBusy = new Backoff();

/** The same request (same key) never runs twice at once: the second caller gets the first one's answer. */
const inflight = new Map<string, Promise<unknown>>();
export function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const cur = inflight.get(key) as Promise<T> | undefined;
  if (cur) return cur;
  const p = run().finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

export interface RetryResult { status: number; retryAfter?: number }
/**
 * Repeats `run` by the rules above: only retryable answers, waits between attempts, at most `max` attempts, stops on 401.
 * The wait is measured on the wall clock, so after the phone wakes from the background the remaining wait still applies
 * (nothing is fired all at once on resume).
 */
export async function withRetry<T extends RetryResult>(run: () => Promise<T>, o: { max?: number; sleep?: (ms: number) => Promise<void>; rand?: () => number; now?: () => number } = {}): Promise<T> {
  const max = o.max ?? MAX_ATTEMPTS;
  const now = o.now ?? Date.now;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => {
    const end = now() + ms;
    const tick = () => { const left = end - now(); if (left <= 0) r(); else setTimeout(tick, Math.min(left, 5000)); };
    tick();
  }));
  for (let attempt = 1; ; attempt++) {
    let res: T | undefined; let err: unknown;
    try { res = await run(); } catch (e) { err = e; }
    const network = !!(err as { network?: boolean } | undefined)?.network;
    if (err && !network) throw err;
    if (res && (res.status === 401 || !isRetryable(res.status))) return res;
    if (attempt >= max) { if (res) return res; throw err; }
    await sleep(waitMs(attempt, res?.retryAfter, o.rand));
  }
}
