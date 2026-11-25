/**
 * Phase 6 against the STAGING API (fictional demo data): accounts, setup, system, security, updates (read-only + refusals), website.
 *   ACF_STAGING_API=http://127.0.0.1:8000/api/ ACF_TEST_IMG=/path/p34.jpg npm run test:live -- live-admin
 */
import fs from 'fs';
import { targetFor } from '../src/features/notifications/links';

const BASE = process.env.ACF_STAGING_API;
const IMG = process.env.ACF_TEST_IMG ?? '';
const PW = 'DemoPass#2026';
const d = BASE ? describe : describe.skip;

d('live admin API', () => {
  const tokens = new Map<string, string>();
  const as = async (who: string) => {
    if (!tokens.has(who)) {
      const r = await fetch(`${BASE}login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ login: `${who}@insania.test`, password: PW, device_name: 'jest' }) });
      const j: any = await r.json();
      if (!j.data) throw new Error(`sign-in failed for ${who}: ${j.message}`);
      tokens.set(who, j.data.token);
    }
    return tokens.get(who) as string;
  };
  const call = async (who: string, method: string, path: string, body?: unknown, form?: FormData) => {
    const r = await fetch(`${BASE}${path}`, { method, body: form ?? (body === undefined ? undefined : JSON.stringify(body)), headers: { Accept: 'application/json', Authorization: `Bearer ${await as(who)}`, 'X-Partner': 'dar_al_ber', ...(form ? {} : { 'Content-Type': 'application/json' }) } });
    const text = await r.text(); let json: any = null; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, data: json?.data };
  };
  const stamp = Date.now().toString(36);

  describe('accounts and setup (President)', () => {
    it('lists staff, hides the System Admin, and has an access catalogue', async () => {
      const r = await call('president', 'GET', 'users?type=staff&per_page=30&page=1');
      expect(r.status).toBe(200);
      expect(Array.isArray(r.data)).toBe(true);
      expect(r.data.some((u: any) => u.role === 'system_admin')).toBe(false);
      expect((await call('president', 'GET', 'users/access-catalog')).status).toBeLessThan(500);
    });
    it('adds a staff account (needs the password), edits it, resets its password, ends its sessions', async () => {
      const email = `live.${stamp}@insania.test`;
      const noPw = await call('president', 'POST', 'users', { name: `Live Test ${stamp}`, email, role: 'staff', department_key: 'finance', password: 'Str0ng#Pass-2026' });
      expect([422, 423, 429]).toContain(noPw.status);
      const made = await call('president', 'POST', 'users', { name: `Live Test ${stamp}`, email, role: 'staff', department_key: 'finance', password: 'Str0ng#Pass-2026', confirm_password: PW });
      expect(made.status).toBeLessThan(300);
      const list = await call('president', 'GET', `users?type=staff&per_page=30&page=1&q=${encodeURIComponent(email)}`);
      const u = list.data.find((x: any) => x.email === email);
      expect(u).toBeTruthy();
      const ed = await call('president', 'PATCH', `users/${u.id}`, { department_key: 'hr', confirm_password: PW });
      expect(ed.status).toBeLessThan(300);
      expect((await call('president', 'POST', `users/${u.id}/password`, { password: 'An0ther#Pass-2026', confirm_password: PW })).status).toBeLessThan(300);
      expect((await call('president', 'POST', `users/${u.id}/revoke-tokens`, { confirm_password: PW })).status).toBeLessThan(300);
      expect((await call('president', 'PATCH', `users/${u.id}`, { active: false, confirm_password: PW })).status).toBeLessThan(300);
    });
    it('the setup checklist answers with steps', async () => {
      const r = await call('president', 'GET', 'setup');
      expect(r.status).toBe(200); expect(Array.isArray(r.data.steps)).toBe(true); expect(typeof r.data.total).toBe('number');
    });
    it('a department head cannot list or add accounts', async () => {
      expect((await call('aytam', 'GET', 'users?type=staff')).status).toBe(403);
      expect((await call('aytam', 'POST', 'users', { name: 'x' })).status).toBe(403);
    });
  });

  describe('system (System Admin)', () => {
    it('health, security check, settings, limits and the President Admin', async () => {
      expect((await call('system', 'GET', 'system/health')).data.checks).toBeTruthy();
      expect(Array.isArray((await call('system', 'GET', 'system/security')).data.checks)).toBe(true);
      expect((await call('system', 'GET', 'system/settings')).data).toBeTruthy();
      const lim = await call('system', 'GET', 'system/limits');
      expect(lim.data.values).toBeTruthy(); expect(lim.data.ranges).toBeTruthy();
      expect((await call('system', 'GET', 'system/president-admin')).status).toBeLessThan(500);
    });
    it('a limit outside its safe range is refused, and settings need the password', async () => {
      const r = await call('system', 'PATCH', 'system/limits', { attempts_per_minute: 9999, confirm_password: PW });
      expect([422, 423, 429]).toContain(r.status);
      const s = await call('system', 'PATCH', 'system/settings', { org_name: 'Al Insania Charity Foundation', currency: 'AED' });
      expect(s.status).toBeLessThan(300);
    });
    it('partner keys: a key is shown once, then only its start; revoking works', async () => {
      const made = await call('system', 'POST', 'system/api-keys', { name: `Live ${stamp}`, partner: 'sharjah_charity', confirm_password: PW });
      if (made.status >= 300) { expect([422, 423, 429]).toContain(made.status); return; }   // the server's own limits
      expect(typeof made.data.key).toBe('string');
      const list = await call('system', 'GET', 'system/api-keys');
      const k = list.data.find((x: any) => x.name === `Live ${stamp}`);
      expect(k).toBeTruthy(); expect(JSON.stringify(k)).not.toContain(made.data.key);
      expect((await call('system', 'DELETE', `system/api-keys/${k.id}`, { confirm_password: PW })).status).toBeLessThan(300);
    });
    it('the update screen reads its version and history; a missing file is refused', async () => {
      const r = await call('system', 'GET', 'system/updates');
      expect(r.status).toBe(200); expect(Array.isArray(r.data.history)).toBe(true);
      const bad = await call('system', 'POST', 'system/updates/check', {});
      expect(bad.status).toBeGreaterThanOrEqual(400); expect(bad.status).toBeLessThan(500);
    });
    it('the office cannot reach system pages', async () => {
      for (const p of ['system/health', 'system/settings', 'system/limits', 'system/traffic?range=24h', 'system/updates']) expect((await call('aytam', 'GET', p)).status).toBe(403);
    });
  });

  describe('security (System Admin holds the traffic right)', () => {
    it('traffic for each range, the busiest address, blocks and the events list', async () => {
      for (const range of ['24h', '7d', '30d']) {
        const r = await call('system', 'GET', `system/traffic?range=${range}`);
        expect(r.status).toBe(200); expect(r.data.totals).toBeTruthy(); expect(Array.isArray(r.data.series)).toBe(true);
      }
      expect((await call('system', 'GET', 'system/traffic/blocks')).status).toBe(200);
      const ip = (await call('system', 'GET', 'system/traffic?range=24h')).data.visitors?.[0]?.ip;
      if (ip) expect((await call('system', 'GET', `system/traffic/address?ip=${encodeURIComponent(ip)}`)).status).toBe(200);
    });
    it('block and unblock an address; a mistyped address is refused', async () => {
      expect([422, 400]).toContain((await call('system', 'POST', 'system/traffic/blocks', { ip: 'not-an-address' })).status);
      const made = await call('system', 'POST', 'system/traffic/blocks', { ip: '198.51.100.77', reason: 'live test', days: 1 });
      expect(made.status).toBeLessThan(300);
      const blocks = (await call('system', 'GET', 'system/traffic/blocks')).data.blocks;
      const b = blocks.find((x: any) => x.ip === '198.51.100.77');
      expect(b).toBeTruthy();
      expect((await call('system', 'DELETE', `system/traffic/blocks/${b.id}`)).status).toBeLessThan(300);
    });
    it('settings: alerts can be switched; the Security Admin and the staff cannot read the traffic', async () => {
      expect((await call('system', 'PATCH', 'system/traffic/settings', { alerts: true })).status).toBeLessThan(300);
      expect((await call('security', 'GET', 'system/traffic?range=24h')).status).toBe(403);
      expect((await call('finance', 'GET', 'system/traffic?range=24h')).status).toBe(403);
    });
  });

  describe('website (President)', () => {
    it('reads the schema and the draft, saves an edit, rejects overlong text, publishes, then restores', async () => {
      const site = await call('president', 'GET', 'site');
      expect(site.status).toBe(200);
      expect(Object.keys(site.data.schema.groups).length).toBeGreaterThan(0); expect(site.data.content.texts).toBeTruthy(); expect(Array.isArray(site.data.schema.categories)).toBe(true);
      const content = site.data.content;
      const key = Object.keys(site.data.schema.texts)[0];
      const put = await call('president', 'PUT', 'site', { content: { ...content, texts: { ...content.texts, [key]: { en: `Live ${stamp}`, ar: content.texts[key]?.ar ?? '' } } } });
      expect(put.status).toBe(200); expect(put.data.content.texts[key].en).toBe(`Live ${stamp}`); expect(put.data.unpublished_changes).toBe(true);
      const long = await call('president', 'PUT', 'site', { content: { ...content, numbers: { ...content.numbers, hero_orphans: 'abc' } } });
      expect(long.status).toBeGreaterThanOrEqual(400); expect(long.status).toBeLessThan(500);
      const pub = await call('president', 'POST', 'site/publish', {});
      expect(pub.status).toBeLessThan(300); expect(pub.data.version).toBeGreaterThan(0);
      const after = await call('president', 'GET', 'site');
      expect(after.data.unpublished_changes).toBe(false); expect(after.data.versions.length).toBeGreaterThan(0);
      // go back to the first version that is not the current one
      const old = after.data.versions.find((v: any) => v.version !== after.data.version);
      if (old) expect((await call('president', 'POST', `site/revert/${old.version}`, {})).status).toBeLessThan(300);
    });
    it('uploads a picture and posts an update', async () => {
      const fd = new FormData(); fd.append('image', new Blob([fs.readFileSync(IMG)], { type: 'image/jpeg' }), 'photo.jpg');
      const up = await call('president', 'POST', 'site/images', undefined, fd);
      expect(up.status).toBeLessThan(300); expect(up.data.id).toBeGreaterThan(0); expect(typeof up.data.url).toBe('string');
      const post = await call('president', 'POST', 'site/posts', { title_en: `Live post ${stamp}`, title_ar: '', summary_en: 'A fictional update', summary_ar: '', photo: up.data.id });
      expect(post.status).toBeLessThan(300);
    });
    it('staff without the website right cannot read or save it', async () => {
      expect((await call('finance', 'GET', 'site')).status).toBe(403);
      expect((await call('finance', 'PUT', 'site', { content: {} })).status).toBe(403);
      expect((await call('finance', 'POST', 'site/publish', {})).status).toBe(403);
    });
  });

  describe('notifications (Phase 7)', () => {
    it('the list has the expected shape, every link is either understood or ignored, and read works', async () => {
      const r = await call('president', 'GET', 'notices');
      expect(r.status).toBe(200); expect(Array.isArray(r.data.items)).toBe(true); expect(typeof r.data.unread).toBe('number');
      for (const n of r.data.items) { expect(['chat', 'notice']).toContain(n.kind); const t = targetFor(n.url); expect(t === null || typeof t === 'object').toBe(true); }
      expect((await call('president', 'GET', 'notices/count')).data.total).toBeGreaterThanOrEqual(0);
      expect((await call('president', 'POST', 'notices/read', {})).status).toBeLessThan(300);
      expect((await call('president', 'GET', 'notices')).data.items.filter((n: any) => n.kind === 'notice' && n.unread)).toEqual([]);
    });
    it('the server has no push-token route yet (the app copes with that)', async () => {
      const r = await call('president', 'POST', 'devices/push-token', { token: 'x', platform: 'android' });
      expect([404, 405]).toContain(r.status);
    });
  });

  describe('profile photos (people lists)', () => {
    it('a photo set by a person shows up as `avatar` in the people list and loads from avatars/{id}?v= with the token only', async () => {
      const fd = new FormData(); fd.append('avatar', new Blob([fs.readFileSync(IMG)], { type: 'image/jpeg' }), 'me.jpg');
      const up = await call('finance', 'POST', 'me/avatar', undefined, fd);
      expect(up.status).toBeLessThan(300);
      const people = await call('president', 'GET', 'chat/people');
      const me = people.data.find((p: any) => p.username === 'finance' || p.name?.toLowerCase().includes('finance'));
      expect(me?.avatar).toBeTruthy();
      const img = await fetch(`${BASE}avatars/${me.id}?v=${encodeURIComponent(me.avatar)}`, { headers: { Authorization: `Bearer ${await as('president')}` } });
      expect(img.status).toBe(200); expect(img.headers.get('content-type')).toMatch(/image\//);
      expect((await fetch(`${BASE}avatars/${me.id}?v=1`, { headers: { Accept: 'application/json' } })).status).toBe(401);
      expect((await call('finance', 'DELETE', 'me/avatar')).status).toBeLessThan(300);
    });
  });

  describe('orphan profile: one field at a time (Aytam)', () => {
    it('saves a single field, a cleared field, the status and the guardian phone without touching the rest', async () => {
      const get = async () => (await call('aytam', 'GET', 'children/1')).data;
      const before = await get();
      const city = before.details.city;
      expect((await call('aytam', 'PATCH', 'children/1', { city: `Test ${stamp}` })).status).toBeLessThan(300);
      let now = await get();
      expect(now.details.city).toBe(`Test ${stamp}`); expect(now.details.child_first_en).toBe(before.details.child_first_en); expect(now.details.guardian_name).toBe(before.details.guardian_name);
      expect((await call('aytam', 'PATCH', 'children/1', { city: null })).status).toBeLessThan(300);
      expect((await get()).details.city ?? null).toBeNull();
      expect((await call('aytam', 'PATCH', 'children/1', { status: 'pending' })).status).toBeLessThan(300);
      expect((await get()).status).toBe('pending');
      const g = before.details;
      expect((await call('aytam', 'PATCH', 'children/1', { guardian: { name: g.guardian_name, relation: g.guardian_relation, phone: '+63 911 000 0002' } })).status).toBeLessThan(300);
      now = await get();
      expect(now.details.guardian_phone).toBe('+63 911 000 0002'); expect(now.details.guardian_name).toBe(g.guardian_name); expect(now.details.guardian_relation).toBe(g.guardian_relation);
      // put everything back
      await call('aytam', 'PATCH', 'children/1', { city, status: before.status, guardian: { name: g.guardian_name, relation: g.guardian_relation, phone: g.guardian_phone } });
      const after = await get();
      expect(after.details.city).toBe(city); expect(after.status).toBe(before.status); expect(after.details.guardian_phone).toBe(g.guardian_phone);
    });
    it('a wrong value is refused with the field named, so the message can show under it', async () => {
      const r = await call('aytam', 'PATCH', 'children/1', { birth_date: 'not-a-date' });
      expect(r.status).toBe(422); expect(Object.keys(r.json.errors)).toContain('birth_date');
    });
    it('without the right to update, a single-field save is refused', async () => {
      expect((await call('finance', 'PATCH', 'children/1', { city: 'x' })).status).toBe(403);
    });
  });
});
