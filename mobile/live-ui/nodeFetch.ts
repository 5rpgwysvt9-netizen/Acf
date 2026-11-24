/** A small fetch over Node's http module (the React Native test setup replaces the global fetch with a stub). Text bodies only. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const http = require('http');

export function nodeFetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: init.method ?? 'GET', headers: init.headers ?? {} }, (res: any) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, headers: { get: (k: string) => res.headers[k.toLowerCase()] ?? null }, text: async () => buf.toString('utf8') });
      });
    });
    req.on('error', reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}
