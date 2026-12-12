import type { HttpResult, Json, RequestExtra } from '../data/types';
import { isBusy, once, parseRetryAfter, serverBusy } from './retry';

export interface HttpDeps {
  base: () => string;
  token: () => string | null;
  deviceToken: () => string;
  partner: () => string;
  fetchImpl?: typeof fetch;
}

/** fetch + the headers the server expects. Never logs bodies. A network failure rejects with `network: true`. */
export function createRequest(d: HttpDeps) {
  const send = async (method: string, path: string, body?: Json, extra?: RequestExtra): Promise<HttpResult> => {
    const f = d.fetchImpl ?? fetch;
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = setTimeout(() => ctl?.abort(), extra?.timeout ?? (extra?.files?.length ? 60000 : 9000));
    const headers: Record<string, string> = { Accept: 'application/json' };
    const tok = d.token();
    if (tok) headers.Authorization = `Bearer ${tok}`;
    if (d.deviceToken()) headers['X-Device-Token'] = d.deviceToken();
    if (d.partner()) headers['X-Partner'] = d.partner();
    let payload: any;
    if (extra?.files?.length) {
      // multipart: the platform sets the Content-Type with its boundary
      const fd = new FormData();
      for (const [k, v] of Object.entries((body as Record<string, unknown>) ?? {})) if (v !== undefined && v !== null) fd.append(k, String(v));
      for (const f of extra.files) fd.append(f.field, { uri: f.uri, name: f.name, type: f.type } as any);
      payload = fd;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (extra?.key) headers['Idempotency-Key'] = extra.key;
    try {
      const r = await f(d.base().replace(/\/?$/, '/') + path.replace(/^\//, ''), {
        method, headers, body: payload, signal: ctl?.signal,
      });
      const text = await r.text();
      let json: any = null;
      try { json = JSON.parse(text); } catch { /* non-JSON answer (CDN/WAF page) */ }
      const retryAfter = parseRetryAfter(r.headers?.get?.('Retry-After'));
      // the server says it is overloaded: background work waits (polls, outbox, push); a good answer clears it
      if (isBusy(r.status)) serverBusy.fail(retryAfter); else if (r.status < 500) serverBusy.ok();
      return { status: r.status, ok: r.ok, json, text, retryAfter };
    } catch {
      const err: Error & { network?: boolean } = new Error('network');
      err.network = true;
      throw err;
    } finally {
      clearTimeout(to);
    }
  };
  // one identical read at a time: a second caller waits for the first answer instead of asking again
  return function request(method: string, path: string, body?: Json, extra?: RequestExtra): Promise<HttpResult> {
    if (method === 'GET' && !extra?.files?.length) return once(`GET ${d.base()}|${d.partner()}|${d.token() ?? ''}|${path}`, () => send(method, path, body, extra));
    return send(method, path, body, extra);
  };
}
