import type { HttpResult, Json, RequestExtra } from '../data/types';

export interface HttpDeps {
  base: () => string;
  token: () => string | null;
  deviceToken: () => string;
  partner: () => string;
  fetchImpl?: typeof fetch;
}

/** fetch + the headers the server expects. Never logs bodies. A network failure rejects with `network: true`. */
export function createRequest(d: HttpDeps) {
  return async function request(method: string, path: string, body?: Json, extra?: RequestExtra): Promise<HttpResult> {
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
      return { status: r.status, ok: r.ok, json, text };
    } catch {
      const err: Error & { network?: boolean } = new Error('network');
      err.network = true;
      throw err;
    } finally {
      clearTimeout(to);
    }
  };
}
