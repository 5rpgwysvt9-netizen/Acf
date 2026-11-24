export type Json = unknown;

export interface HttpResult {
  status: number;
  ok: boolean;
  json: any | null;
  text: string;
}

export interface RequestExtra {
  key?: string;
  timeout?: number;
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
  label: string;
  status: OutboxStatus;
  tries: number;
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
}
