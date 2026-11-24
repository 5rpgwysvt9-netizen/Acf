import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { ApiError } from './types';

import { filenameFrom, isImageName, mimeOf, safeName } from './names';
export { filenameFrom, isImageName, mimeOf, safeName };

export interface Downloaded { uri: string; name: string; size: number; parts: number; count: number; mime: string }
export interface DownloadOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Name when the server does not send one. */
  fallbackName: string;
  /** Folder under the app's private storage: "saved" is kept (listed under Settings), "tmp" is the cache that the system may clear. */
  where?: 'saved' | 'tmp';
}

const dirFor = (where: 'saved' | 'tmp') => new Directory(where === 'saved' ? Paths.document : Paths.cache, where === 'saved' ? 'saved' : 'acf-tmp');

/**
 * Streams a private file (a PDF, a ZIP, a document) straight to the app's own storage (never the gallery or a shared folder),
 * with the sign-in headers. Rejects with the server's own message; a failed connection rejects with `offline`.
 */
export async function downloadFile(src: { uri: string; headers: Record<string, string> }, o: DownloadOptions): Promise<Downloaded> {
  let res: Awaited<ReturnType<typeof fetch>>;
  try {
    res = await fetch(src.uri, {
      method: o.method ?? 'GET',
      headers: { ...src.headers, ...(o.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    });
  } catch {
    const e = new ApiError('This needs an internet connection.'); e.offline = true; e.network = true; throw e;
  }
  if (!res.ok) {
    let j: any = null;
    try { j = JSON.parse(await res.text()); } catch { /* not JSON (a protection page) */ }
    const e = new ApiError(j?.message || 'The download did not work.');
    e.status = res.status; e.code = j?.code; e.errors = j?.errors;
    throw e;
  }
  const name = filenameFrom(res.headers.get('Content-Disposition'), o.fallbackName);
  const dir = dirFor(o.where ?? 'saved');
  if (!dir.exists) dir.create({ intermediates: true });
  let file = new File(dir, name);
  for (let i = 1; file.exists; i++) file = new File(dir, name.replace(/(\.[^.]*)?$/, ` (${i})$1`));   // never overwrite another file
  file.create();
  if (res.body) await res.body.pipeTo(file.writableStream());
  return { uri: file.uri, name: file.name, size: file.size ?? 0, parts: parseInt(res.headers.get('X-Parts') ?? '1', 10) || 1, count: parseInt(res.headers.get('X-Count') ?? '0', 10) || 0, mime: mimeOf(file.name) };
}

/** Removes the temporary downloads (documents opened once, credentials lists). */
export function clearTmp() { try { const d = dirFor('tmp'); if (d.exists) d.delete(); } catch { /* nothing to clear */ } }
export function clearSaved() { try { const d = dirFor('saved'); if (d.exists) d.delete(); } catch { /* nothing to clear */ } }
export function removeFile(uri: string) { try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* already gone */ } }
