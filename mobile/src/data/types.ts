export type Json = unknown;

export interface HttpResult {
  status: number;
  ok: boolean;
  json: any | null;
  text: string;
  /** Retry-After from the server, in seconds (429/503). */
  retryAfter?: number;
}

/** A file kept on the phone (private app storage) that is sent as one multipart field. */
export interface FileRef { field: string; uri: string; name: string; type: string }

export interface RequestExtra {
  key?: string;
  timeout?: number;
  /** Sends multipart/form-data: `body` fields as text plus these files. */
  files?: FileRef[];
}

/** Sends one request. Rejects with an Error whose `network` is true when the server cannot be reached. */
export type RequestFn = (method: string, path: string, body?: Json, extra?: RequestExtra) => Promise<HttpResult>;

export type OutboxStatus = 'waiting' | 'failed';

export interface OutboxItem {
  id: string;
  key: string;
  userId: number;
  method: string;
  path: string;
  body?: Json;
  /** Files for a multipart upload (photos, documents, voice). */
  files?: FileRef[];
  /** Outbox id of an earlier item whose result (the new record's id) replaces `{id}` in `path`. */
  after?: string;
  label: string;
  status: OutboxStatus;
  tries: number;
  /** Not sent again before this time (ms), after a busy answer (429/5xx). */
  nextAt?: number;
  error?: string;
  at: number;
}

export interface CacheEntry {
  at: number;
  payload: { data: any; meta: any };
}

export interface User {
  id: number;
  name?: string;
  role?: string;
  permissions: string[];
  avatar?: string | null;
  preferences?: Record<string, unknown>;
  [k: string]: unknown;
}

export interface ReadResult<T = any> {
  data: T;
  meta: any;
  stale: boolean;
  at: number;
}

export interface SyncState {
  online: boolean;
  waiting: number;
  failed: number;
  syncing: boolean;
  lastSync: number | null;
  expired: boolean;
}

export class ApiError extends Error {
  status?: number;
  code?: string;
  errors?: Record<string, string[]>;
  network?: boolean;
  offline?: boolean;
  /** Seconds the server asked to wait (Retry-After). */
  retryAfter?: number;
}
