import type { CacheEntry, OutboxItem } from './types';

/** Everything the offline engine keeps on the phone. Two implementations: SQLite (app) and memory (tests). */
export interface Store {
  cacheGet(userId: number, partner: string, path: string): Promise<CacheEntry | null>;
  cachePut(userId: number, partner: string, path: string, entry: CacheEntry): Promise<void>;
  /** Changes every saved copy of this user whose path starts with `prefix`. fn returns the new payload, or undefined to leave it. */
  cachePatch(userId: number, prefix: string, fn: (payload: CacheEntry['payload'], path: string) => CacheEntry['payload'] | undefined): Promise<void>;
  cacheWipe(): Promise<void>;
  outboxAll(): Promise<OutboxItem[]>;
  outboxAdd(item: OutboxItem): Promise<void>;
  outboxUpdate(id: string, patch: Partial<OutboxItem>): Promise<void>;
  outboxRemove(id: string): Promise<void>;
  outboxClear(): Promise<void>;
  metaGet<T = unknown>(key: string): Promise<T | null>;
  metaSet(key: string, value: unknown): Promise<void>;
}

export class MemoryStore implements Store {
  private cache = new Map<string, CacheEntry>();
  private box: OutboxItem[] = [];
  private meta = new Map<string, unknown>();
  private k = (u: number, p: string, path: string) => `${u}:${p}:${path}`;

  async cacheGet(u: number, p: string, path: string) {
    return this.cache.get(this.k(u, p, path)) ?? null;
  }
  async cachePut(u: number, p: string, path: string, e: CacheEntry) {
    this.cache.set(this.k(u, p, path), e);
  }
  async cachePatch(userId: number, prefix: string, fn: (pl: CacheEntry['payload'], path: string) => CacheEntry['payload'] | undefined) {
    for (const [key, entry] of this.cache) {
      const [u, , ...rest] = key.split(':');
      const path = rest.join(':');
      if (Number(u) !== userId || !path.startsWith(prefix)) continue;
      const out = fn(entry.payload, path);
      if (out !== undefined) this.cache.set(key, { ...entry, payload: out });
    }
  }
  async cacheWipe() {
    this.cache.clear();
  }
  async outboxAll() {
    return this.box.map((o) => ({ ...o }));
  }
  async outboxAdd(item: OutboxItem) {
    this.box.push({ ...item });
  }
  async outboxUpdate(id: string, patch: Partial<OutboxItem>) {
    this.box = this.box.map((o) => (o.id === id ? { ...o, ...patch } : o));
  }
  async outboxRemove(id: string) {
    this.box = this.box.filter((o) => o.id !== id);
  }
  async outboxClear() {
    this.box = [];
  }
  async metaGet<T>(key: string) {
    return (this.meta.has(key) ? (this.meta.get(key) as T) : null);
  }
  async metaSet(key: string, value: unknown) {
    this.meta.set(key, value);
  }
}
