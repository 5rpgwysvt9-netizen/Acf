/**
 * Voice messages as phones really record them: M4A from an iPhone (Apple "M4A " brand), M4A from Android (plain MP4), WebM from a browser.
 *   ACF_STAGING_API=http://127.0.0.1:8000/api/ ACF_TEST_AUDIO_DIR=/path/with/voice-ios.m4a,voice-android.m4a,voice-web.webm npm run test:live -- live-voice
 */
import fs from 'fs';
import path from 'path';
import { extFor } from '../src/features/chat/voice';

const BASE = process.env.ACF_STAGING_API;
const DIR = process.env.ACF_TEST_AUDIO_DIR ?? '';
const d = BASE && DIR ? describe : describe.skip;

d('live voice messages', () => {
  let token = '';
  const call = async (method: string, p: string, body?: unknown, form?: FormData) => {
    const r = await fetch(`${BASE}${p}`, { method, body: form ?? (body === undefined ? undefined : JSON.stringify(body)), headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(form ? {} : { 'Content-Type': 'application/json' }) } });
    return r;
  };
  beforeAll(async () => {
    const r = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: 'aytam@insania.test', password: 'DemoPass#2026', device_name: 'jest' }) });
    token = ((await r.json()) as any).data.token;
  });
  const room = async () => { const list: any = await (await call('GET', 'chat/conversations')).json(); return list.data.find((c: any) => c.type === 'general')?.id ?? list.data[0].id; };

  for (const [file, mime, want] of [['voice-ios.m4a', 'audio/mp4', 'm4a'], ['voice-android.m4a', 'audio/mp4', 'm4a'], ['voice-web.webm', 'audio/webm', 'webm']] as const) {
    it(`${file}: accepted, and served back with a type the app maps to .${want}`, async () => {
      const cid = await room();
      const fd = new FormData();
      fd.append('kind', 'audio'); fd.append('ms', '2000'); fd.append('peaks', 'abcdefghijklmnopqrstuv0123456789');
      fd.append('file', new Blob([fs.readFileSync(path.join(DIR, file))], { type: mime }), file.replace(/^voice-\w+/, 'voice'));
      const up = await call('POST', `chat/conversations/${cid}/files`, undefined, fd);
      const j: any = await up.json();
      expect(up.status).toBe(201);
      expect(j.data.file).toMatchObject({ kind: 'audio', ms: 2000 });
      const got = await call('GET', `chat/conversations/${cid}/messages/${j.data.id}/file`);
      expect(got.status).toBe(200);
      expect(extFor(got.headers.get('content-type'))).toBe(want);
      expect((await got.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    });
  }
  it('a file that is not a recording is refused with a clear message', async () => {
    const cid = await room();
    const fd = new FormData(); fd.append('kind', 'audio'); fd.append('file', new Blob(['hello'], { type: 'audio/mp4' }), 'voice.m4a');
    const up = await call('POST', `chat/conversations/${cid}/files`, undefined, fd);
    expect(up.status).toBe(422);
  });
});
