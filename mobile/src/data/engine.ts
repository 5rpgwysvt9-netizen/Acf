import type { Store } from './store';
import { isRetryable, waitMs } from '../api/retry';
import { ApiError, type FileRef, type HttpResult, type Json, type OutboxItem, type ReadResult, type RequestFn, type SyncState, type User } from './types';

export interface EngineDeps {
  store: Store;
  request: RequestFn;
  /** Signed-in user, or null. */
  getUser: () => User | null;
  getPartner: () => string;
  /** True when the server was reachable at last check (NetInfo + probe). */
  isOnline: () => boolean;
  uid: () => string;
  /** Called when an outbox item with files is sent or discarded, so its private copies on the phone are deleted. */
  dropFiles?: (files: FileRef[]) => Promise<void>;
  now?: () => number;
  /** Delay before syncing after a queued write (ms). Tests set 0 or never call schedule. */
  debounceMs?: number;
  maxTries?: number;
}

export const MAX_TRIES = 8;
/** 429/503: the server is overloaded. Said calmly; the app tries again by itself. */
export const BUSY_MESSAGE = 'The system is busy. The app will try again soon.';

/** Server's own message for a failed answer (port of api.js message()). */
export function messageOf(res: Pick<HttpResult, 'json' | 'status' | 'text'> | null): string {
  const j = res?.json;
  if (j?.errors) {
    const f = Object.keys(j.errors)[0];
    if (f && j.errors[f]?.[0]) return j.errors[f][0];
  }
  if (res?.status === 429 || res?.status === 503) return BUSY_MESSAGE;
  if (!j && res?.status === 403 && /cloudflare|firewall|blocked/i.test(res.text || '')) return 'The website\'s protection (Cloudflare or the host) blocked this request.';
  return j?.message || 'Something went wrong.';
}

export function failOf(res: HttpResult): ApiError {
  const e = new ApiError(messageOf(res));
  e.status = res.status;
  e.code = res.json?.code;
  e.errors = res.json?.errors;
  e.retryAfter = res.retryAfter;
  return e;
}

export interface WriteOpts {
  label?: string;
  /** Patches cached lists so a queued change shows at once. */
  optimistic?: () => void | Promise<void>;
  /** Never queued: fails with "This needs an internet connection." when offline. */
  online?: boolean;
  /** Files sent as multipart fields (kept on the phone while they wait). */
  files?: FileRef[];
  /** Outbox id (the `itemId` of an earlier queued write) whose new record id replaces `{id}` in `path`. */
  after?: string;
}

export const DEPENDENCY_FAILED = 'Not sent because the item before it was not saved.';

export class Engine {
  private listeners: ((s: SyncState) => void)[] = [];
  private syncing = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private now: () => number;
  private maxTries: number;

  constructor(private d: EngineDeps) {
    this.now = d.now ?? Date.now;
    this.maxTries = d.maxTries ?? MAX_TRIES;
  }

  /* ---------- state ---------- */
  async mine(): Promise<OutboxItem[]> {
    const u = this.d.getUser();
    return (await this.d.store.outboxAll()).filter((o) => !!u && o.userId === u.id);
  }
  async counts() {
    const m = await this.mine();
    const failed = m.filter((o) => o.status === 'failed').length;
    return { waiting: m.length - failed, failed, total: m.length };
  }
  async state(): Promise<SyncState> {
    const c = await this.counts();
    const meta = (await this.d.store.metaGet<{ lastSync?: number; expired?: boolean }>('sync')) ?? {};
    return { online: this.d.isOnline(), waiting: c.waiting, failed: c.failed, syncing: this.syncing, lastSync: meta.lastSync ?? null, expired: !!meta.expired };
  }
  onChange(f: (s: SyncState) => void) {
    this.listeners.push(f);
    return () => { this.listeners = this.listeners.filter((x) => x !== f); };
  }
  async emit() {
    const s = await this.state();
    this.listeners.forEach((f) => { try { f(s); } catch { /* listener errors never break sync */ } });
  }
  async setMeta(o: { lastSync?: number; expired?: boolean }) {
    const m = (await this.d.store.metaGet<Record<string, unknown>>('sync')) ?? {};
    await this.d.store.metaSet('sync', { ...m, ...o });
  }
  async markExpired(v: boolean) {
    await this.setMeta({ expired: v });
    await this.emit();
  }

  /** Different person, sign-out, or remote sign-out: nothing of the previous user stays on the phone. */
  async wipeAll() {
    for (const o of await this.d.store.outboxAll()) if (o.files) await this.drop(o.files);
    await this.d.store.cacheWipe();
    await this.d.store.outboxClear();
    await this.d.store.metaSet('sync', {});
    await this.d.store.metaSet('resolved', {});
    await this.emit();
  }

  /* ---------- reads ---------- */
  async get<T = any>(path: string, opts: { cache?: boolean; forceNet?: boolean } = {}): Promise<ReadResult<T>> {
    const useCache = opts.cache !== false;
    const u = this.d.getUser();
    const fromCache = async (): Promise<ReadResult<T>> => {
      const c = useCache && u ? await this.d.store.cacheGet(u.id, this.d.getPartner(), path) : null;
      if (c) return { data: c.payload.data, meta: c.payload.meta, stale: true, at: c.at };
      const err = new ApiError('offline');
      err.offline = true;
      throw err;
    };
    if (!this.d.isOnline() && !opts.forceNet) return fromCache();
    let res: HttpResult;
    try {
      res = await this.d.request('GET', path);
    } catch (e: any) {
      if (e?.network) return fromCache();
      throw e;
    }
    if (res.status === 401 && u) await this.markExpired(true);
    if (res.ok && res.json) {
      const payload = { data: res.json.data, meta: res.json.meta || {} };
      if (useCache && u) await this.d.store.cachePut(u.id, this.d.getPartner(), path, { at: this.now(), payload });
      return { data: payload.data, meta: payload.meta, stale: false, at: this.now() };
    }
    throw failOf(res);
  }

  /** Every page of a list (per_page=100, up to 30 pages), merged, so search can run on the phone. */
  async getEvery<T = any>(path: string, opts: { cache?: boolean } = {}): Promise<ReadResult<T[]>> {
    const first = path + (path.includes('?') ? '&' : '?') + 'per_page=100';
    const r = await this.get<T[]>(first, opts);
    const last = r.meta?.last_page || 1;
    let data = r.data.slice();
    let stale = r.stale;
    for (let p = 2; p <= last && p <= 30; p++) {
      const m = await this.get<T[]>(`${first}&page=${p}`, opts);
      data = data.concat(m.data);
      stale = stale || m.stale;
    }
    return { data, meta: r.meta, stale, at: r.at };
  }

  /** Quietly saves pages so they open offline later. Stops on 429. Skips copies newer than maxAge. Reports progress as (done, total). */
  async prefetch(paths: string[], maxAge = 600000, onProgress?: (done: number, total: number) => void, gapMs = 0): Promise<{ saved: number; stopped: boolean }> {
    const u = this.d.getUser();
    let saved = 0;
    if (!u) return { saved, stopped: true };
    let i = 0;
    for (const p of paths) {
      if (!this.d.isOnline()) return { saved, stopped: true };
      const c = await this.d.store.cacheGet(u.id, this.d.getPartner(), p);
      if (!c || this.now() - c.at >= maxAge) {
        try {
          if (gapMs && i > 0) await new Promise((r) => setTimeout(r, gapMs));   // go gently: many pages in a row
          const res = await this.d.request('GET', p);
          if (res.status === 429) return { saved, stopped: true };
          if (res.ok && res.json) { await this.d.store.cachePut(u.id, this.d.getPartner(), p, { at: this.now(), payload: { data: res.json.data, meta: res.json.meta || {} } }); saved++; }
        } catch { /* quiet */ }
      }
      onProgress?.(++i, paths.length);
    }
    return { saved, stopped: false };
  }

  /* ---------- writes ---------- */
  async write(method: string, path: string, body?: Json, opts: WriteOpts = {}): Promise<{ queued: boolean; data?: any; itemId?: string }> {
    const key = this.d.uid();
    const u = this.d.getUser();
    const queue = async () => {
      if (!u) throw new ApiError('Not signed in.');
      const itemId = this.d.uid();
      await this.d.store.outboxAdd({ id: itemId, key, userId: u.id, method, path, body, files: opts.files, after: opts.after, label: opts.label || path, status: 'waiting', tries: 0, at: this.now() });
      if (opts.optimistic) { try { await opts.optimistic(); } catch { /* cosmetic only */ } }
      await this.emit();
      this.schedule();
      return { queued: true, itemId };
    };
    if (opts.online) {
      if (!this.d.isOnline()) { const e = new ApiError('This needs an internet connection.'); e.offline = true; throw e; }
      try {
        const res = await this.d.request(method, path, body, opts.files ? { files: opts.files } : undefined);
        if (!res.ok) throw failOf(res);
        return { queued: false, data: res.json?.data };
      } catch (err: any) {
        if (err?.network) { const e = new ApiError('This needs an internet connection.'); e.offline = true; throw e; }
        throw err;
      }
    }
    // Offline, or other changes already wait: this one waits behind them so the order is kept.
    if (opts.after || !this.d.isOnline() || (await this.counts()).waiting > 0) return queue();
    try {
      const res = await this.d.request(method, path, body, { key, files: opts.files });
      if (res.status === 401 && u) await this.markExpired(true);
      if (!res.ok) throw failOf(res);
      if (opts.optimistic) { try { await opts.optimistic(); } catch { /* cosmetic only */ } }
      if (opts.files) await this.drop(opts.files);
      return { queued: false, data: res.json?.data };
    } catch (err: any) {
      if (err?.network) return queue();
      throw err;
    }
  }

  /* ---------- sync ---------- */
  /** Sends the outbox in order. Returns how many were sent. One sync at a time. */
  async sync(): Promise<number> {
    const u = this.d.getUser();
    if (this.syncing || !this.d.isOnline() || !u) return 0;
    this.syncing = true;
    await this.emit();
    let done = 0;
    let stop = false;
    try {
      while (!stop) {
        const item = (await this.d.store.outboxAll()).find((o) => o.userId === u.id && o.status === 'waiting');
        if (!item) break;
        // the server asked to wait (429/5xx): nothing more is sent before then; the order is kept
        if ((item.nextAt ?? 0) > this.now()) { stop = true; this.scheduleAt(item.nextAt! - this.now()); break; }
        // an item that needs the id of an earlier new record (an orphan, then its photo)
        let path = item.path;
        if (item.after) {
          const all = await this.d.store.outboxAll();
          const resolved = (await this.d.store.metaGet<Record<string, number | string>>('resolved')) ?? {};
          const parentFailed = all.some((o) => o.id === item.after);   // still in the box: it was not sent
          const rid = resolved[item.after];
          if (parentFailed || rid === undefined) {
            await this.d.store.outboxUpdate(item.id, { status: 'failed', error: DEPENDENCY_FAILED });
            continue;
          }
          path = path.replace('{id}', String(rid));
        }
        let res: HttpResult;
        try {
          res = await this.d.request(item.method, path, item.body, { key: item.key, files: item.files });
        } catch { stop = true; break; }
        if (res.ok) {
          const waitingOnIt = (await this.d.store.outboxAll()).some((o) => o.after === item.id);
          if (waitingOnIt && res.json?.data?.id !== undefined) {
            const r = (await this.d.store.metaGet<Record<string, number | string>>('resolved')) ?? {};
            r[item.id] = res.json.data.id;
            await this.d.store.metaSet('resolved', r);
          }
          await this.d.store.outboxRemove(item.id);
          if (item.files) await this.drop(item.files);
          done++;
          continue;
        }
        if (res.status === 401) { await this.setMeta({ expired: true }); stop = true; break; }   // keep everything
        if (res.status === 409 && res.json?.code === 'REQUEST_IN_PROGRESS') { stop = true; break; }
        if (isRetryable(res.status)) {
          // busy or broken for a moment: wait (Retry-After, else 30 s, 60 s, ... with jitter) and stop the queue; after 8 tries it fails (Retry / Discard)
          const tries = item.tries + 1;
          if (tries >= this.maxTries) await this.d.store.outboxUpdate(item.id, { tries, status: 'failed', error: messageOf(res), nextAt: undefined });
          else { const ms = waitMs(tries, res.retryAfter); await this.d.store.outboxUpdate(item.id, { tries, nextAt: this.now() + ms }); this.scheduleAt(ms); }
          stop = true; break;
        }
        await this.d.store.outboxUpdate(item.id, { status: 'failed', error: messageOf(res) });   // other 4xx: continue with the next
      }
    } finally {
      this.syncing = false;
    }
    if (done) await this.setMeta({ lastSync: this.now(), expired: false });
    else if ((await this.counts()).total === 0) await this.setMeta({ lastSync: this.now() });
    await this.emit();
    if (!stop && (await this.counts()).waiting > 0) this.schedule();
    return done;
  }
  schedule() { this.scheduleAt(this.d.debounceMs ?? 1500); }
  private scheduleAt(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; void this.sync(); }, Math.max(0, ms));
  }
  private async drop(files: FileRef[]) { try { await this.d.dropFiles?.(files); } catch { /* a leftover file is harmless */ } }
  /** Changes the saved lists/profiles that start with `prefix`, so a queued change shows at once. */
  async patchCache(prefix: string, fn: (payload: { data: any; meta: any }, path: string) => { data: any; meta: any } | undefined) {
    const u = this.d.getUser();
    if (u) await this.d.store.cachePatch(u.id, prefix, fn);
  }
  async discard(id: string) {
    const it = (await this.d.store.outboxAll()).find((o) => o.id === id);
    await this.d.store.outboxRemove(id);
    if (it?.files) await this.drop(it.files);
    await this.emit();
  }
  async retry(id: string) {
    await this.d.store.outboxUpdate(id, { status: 'waiting', tries: 0, error: undefined, nextAt: undefined });
    await this.emit();
    void this.sync();
  }
  stop() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
}
