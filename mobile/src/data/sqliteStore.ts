import * as SQLite from 'expo-sqlite';
import type { Store } from './store';
import type { CacheEntry, OutboxItem } from './types';

/** SQLite-backed store. Tables: resource_cache, outbox, meta (see handoff/docs/06-offline-architecture.md). */
export class SqliteStore implements Store {
  private db!: SQLite.SQLiteDatabase;

  static async open(name = 'acf.db'): Promise<SqliteStore> {
    const s = new SqliteStore();
    s.db = await SQLite.openDatabaseAsync(name);
    await s.db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS resource_cache (
        user_id INTEGER NOT NULL, partner TEXT NOT NULL, path TEXT NOT NULL,
        payload_json TEXT NOT NULL, saved_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, partner, path)
      );
      CREATE TABLE IF NOT EXISTS outbox (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE, key TEXT NOT NULL, user_id INTEGER NOT NULL,
        method TEXT NOT NULL, path TEXT NOT NULL, body_json TEXT, label TEXT NOT NULL,
        status TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, error TEXT, created_at INTEGER NOT NULL,
        files_json TEXT, after_id TEXT
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
    `);
    // older installs: add the two columns once
    const cols = await s.db.getAllAsync<{ name: string }>('PRAGMA table_info(outbox)');
    if (!cols.some((c) => c.name === 'files_json')) await s.db.execAsync('ALTER TABLE outbox ADD COLUMN files_json TEXT');
    if (!cols.some((c) => c.name === 'after_id')) await s.db.execAsync('ALTER TABLE outbox ADD COLUMN after_id TEXT');
    if (!cols.some((c) => c.name === 'next_at')) await s.db.execAsync('ALTER TABLE outbox ADD COLUMN next_at INTEGER');
    return s;
  }

  async cacheGet(userId: number, partner: string, path: string): Promise<CacheEntry | null> {
    const r = await this.db.getFirstAsync<{ payload_json: string; saved_at: number }>(
      'SELECT payload_json, saved_at FROM resource_cache WHERE user_id=? AND partner=? AND path=?', userId, partner, path);
    return r ? { at: r.saved_at, payload: JSON.parse(r.payload_json) } : null;
  }
  async cachePut(userId: number, partner: string, path: string, e: CacheEntry) {
    await this.db.runAsync('INSERT OR REPLACE INTO resource_cache (user_id, partner, path, payload_json, saved_at) VALUES (?,?,?,?,?)',
      userId, partner, path, JSON.stringify(e.payload), e.at);
  }
  async cachePatch(userId: number, prefix: string, fn: (p: CacheEntry['payload'], path: string) => CacheEntry['payload'] | undefined) {
    const rows = await this.db.getAllAsync<{ partner: string; path: string; payload_json: string }>(
      "SELECT partner, path, payload_json FROM resource_cache WHERE user_id=? AND substr(path,1,?)=?", userId, prefix.length, prefix);
    for (const r of rows) {
      const out = fn(JSON.parse(r.payload_json), r.path);
      if (out !== undefined) {
        await this.db.runAsync('UPDATE resource_cache SET payload_json=? WHERE user_id=? AND partner=? AND path=?',
          JSON.stringify(out), userId, r.partner, r.path);
      }
    }
  }
  async cacheWipe() {
    await this.db.runAsync('DELETE FROM resource_cache');
  }

  private row(r: any): OutboxItem {
    return { id: r.id, key: r.key, userId: r.user_id, method: r.method, path: r.path,
      body: r.body_json == null ? undefined : JSON.parse(r.body_json), label: r.label,
      status: r.status, tries: r.tries, error: r.error ?? undefined, at: r.created_at,
      files: r.files_json ? JSON.parse(r.files_json) : undefined, after: r.after_id ?? undefined, nextAt: r.next_at ?? undefined };
  }
  async outboxAll() {
    return (await this.db.getAllAsync<any>('SELECT * FROM outbox ORDER BY seq ASC')).map((r) => this.row(r));
  }
  async outboxAdd(o: OutboxItem) {
    await this.db.runAsync('INSERT INTO outbox (id,key,user_id,method,path,body_json,label,status,tries,error,created_at,files_json,after_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      o.id, o.key, o.userId, o.method, o.path, o.body === undefined ? null : JSON.stringify(o.body), o.label, o.status, o.tries, o.error ?? null, o.at,
      o.files ? JSON.stringify(o.files) : null, o.after ?? null);
  }
  async outboxUpdate(id: string, patch: Partial<OutboxItem>) {
    const cur = (await this.outboxAll()).find((o) => o.id === id);
    if (!cur) return;
    const n = { ...cur, ...patch };
    await this.db.runAsync('UPDATE outbox SET status=?, tries=?, error=?, path=?, next_at=? WHERE id=?', n.status, n.tries, n.error ?? null, n.path, n.nextAt ?? null, id);
  }
  async outboxRemove(id: string) {
    await this.db.runAsync('DELETE FROM outbox WHERE id=?', id);
  }
  async outboxClear() {
    await this.db.runAsync('DELETE FROM outbox');
  }
  async metaGet<T>(key: string): Promise<T | null> {
    const r = await this.db.getFirstAsync<{ value_json: string }>('SELECT value_json FROM meta WHERE key=?', key);
    return r ? (JSON.parse(r.value_json) as T) : null;
  }
  async metaSet(key: string, value: unknown) {
    await this.db.runAsync('INSERT OR REPLACE INTO meta (key, value_json) VALUES (?,?)', key, JSON.stringify(value));
  }
}
