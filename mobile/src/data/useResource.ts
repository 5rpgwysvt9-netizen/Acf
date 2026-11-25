import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { onRefresh } from './refresh';

export interface Resource<T> {
  data: T | null;
  /** The server's `meta` of the answer (page counts, and for chat the conversation and what can be shared). */
  meta: any;
  /** True when this is the saved copy (offline or the server could not be reached). */
  stale: boolean;
  loading: boolean;
  /** Friendly message, or null. "Nothing is saved on this phone for this page yet." when offline with no copy. */
  error: string | null;
  reload: () => void;
}

/**
 * Reads a path through the offline engine: the server when reachable, else the saved copy (marked stale).
 * `every` fetches every page (per_page=100) so search and filters run on the phone. Reloads when a sync finishes.
 */
export function useResource<T = any>(path: string | null, opts: { every?: boolean; cache?: boolean } = {}): Resource<T> {
  const app = useApp();
  const [s, setS] = useState<{ data: T | null; meta: any; stale: boolean; loading: boolean; error: string | null }>({ data: null, meta: null, stale: false, loading: !!path, error: null });
  const seq = useRef(0);
  const { engine, online, partner } = app;
  const lastSync = app.sync.lastSync;
  const waiting = app.sync.waiting;

  const load = useCallback(async () => {
    if (!path) return;
    const my = ++seq.current;
    try {
      const r = opts.every ? await engine.getEvery<any>(path, { cache: opts.cache }) : await engine.get<T>(path, { cache: opts.cache });
      if (my === seq.current) setS({ data: r.data as T, meta: r.meta, stale: r.stale, loading: false, error: null });
    } catch (e: any) {
      if (my !== seq.current) return;
      // a screen that never keeps a copy (admin pages, the clock, anything the server must answer live) says it needs a connection; the others say nothing was saved yet
      setS((p) => ({ ...p, loading: false, error: e?.offline ? t(opts.cache === false ? 'need_conn' : 'offline_none') : e?.message || 'Something went wrong.' }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, engine, opts.every, opts.cache, partner]);

  useEffect(() => { void load(); }, [load, online, lastSync, waiting]);
  useEffect(() => onRefresh(load), [load]);   // pull down to refresh
  return { ...s, reload: () => { void load(); } };
}
