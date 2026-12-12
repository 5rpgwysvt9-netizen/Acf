import { Platform } from 'react-native';
const mockPerm = jest.fn(); const mockAsk = jest.fn(); const mockTok = jest.fn(); const mockLast = jest.fn(async () => null);
let tapCb: (r: unknown) => void = () => undefined;
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: () => mockPerm(), requestPermissionsAsync: () => mockAsk(), getExpoPushTokenAsync: () => mockTok(), addNotificationReceivedListener: () => ({ remove: jest.fn() }), clearLastNotificationResponse: jest.fn(),
  setNotificationChannelAsync: jest.fn(), AndroidImportance: { DEFAULT: 3, HIGH: 4 }, setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: (cb: (r: unknown) => void) => { tapCb = cb; return { remove: jest.fn() }; },
  getLastNotificationResponseAsync: () => mockLast(),
}));
import { listenForTaps, PUSH_KEY, registerPush, resetPushSession, unregisterPush, type PushRecord } from '../src/features/notifications/push';   // eslint-disable-line import/first
import { onLink } from '../src/features/notifications/linkBus';   // eslint-disable-line import/first

const T0 = 1_700_000_000_000;
type W = jest.Mock<Promise<unknown>, [string, string, unknown?, unknown?]>;
/** A phone: saved settings that survive a restart, a clock, and a server answer script. */
function phone() {
  const saved = new Map<string, unknown>();
  let clock = T0;
  const answers: (Record<string, unknown> | null)[] = [];
  const write: W = jest.fn(async (..._a: [string, string, unknown?, unknown?]) => { const a = answers.shift(); if (a) throw Object.assign(new Error('x'), a); return { data: {} }; });
  const kv = { get: async <T,>(k: string) => (saved.get(k) as T) ?? null, set: async (k: string, v: unknown) => { saved.set(k, v); } };
  const deps = (userId: number | null = 7) => ({ engine: { write } as any, userId, kv, now: () => clock, version: () => version });
  return { saved, write, answers, deps, kv, tick: (ms: number) => { clock += ms; }, restart: () => resetPushSession() };
}
const tok = (t: string) => async () => `ExponentPushToken[${t}]`;
const posts = (w: W) => w.mock.calls.filter((c) => c[0] === 'POST').length;
let version = '1.0.0';
const setVersion = (v: string) => { version = v; };

beforeEach(() => { jest.clearAllMocks(); Platform.OS = 'android'; resetPushSession(); setVersion('1.0.0'); });

describe('push permission', () => {
  it('asks once, then sends the token to the server; sign-out sends one DELETE and clears the record', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true }); mockAsk.mockResolvedValue({ granted: true }); mockTok.mockResolvedValue({ data: 'ExponentPushToken[tok-1]' });
    const p = phone();
    expect(await registerPush(p.deps())).toBe('ExponentPushToken[tok-1]');
    expect(p.write).toHaveBeenCalledWith('POST', 'me/push-token', expect.objectContaining({ token: 'ExponentPushToken[tok-1]', platform: 'android', provider: 'expo', app_version: '1.0.0' }), { online: true });
    await unregisterPush(p.deps().engine, p.kv);
    expect(p.write).toHaveBeenLastCalledWith('DELETE', 'me/push-token', { token: 'ExponentPushToken[tok-1]' }, { online: true });
    expect(p.write.mock.calls.filter((c) => c[0] === 'DELETE')).toHaveLength(1);
    expect(p.saved.get(PUSH_KEY)).toBeNull();
  });
  it('a refusal by the person means no token and no call', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: false });
    const p = phone(); expect(await registerPush(p.deps())).toBeNull(); expect(p.write).not.toHaveBeenCalled(); expect(mockTok).not.toHaveBeenCalled();
  });
});

describe('push token: calm registration (spec section 8)', () => {
  it('1. opening the app many times sends once', async () => {
    const p = phone();
    for (let i = 0; i < 5; i++) await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(1);
  });
  it('2. a restart with the same token, person and version sends nothing', async () => {
    const p = phone();
    await registerPush(p.deps(), tok('a')); p.restart(); p.tick(3600e3);
    await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(1);
  });
  it('3. a new token is sent', async () => {
    const p = phone();
    await registerPush(p.deps(), tok('a')); await registerPush(p.deps(), tok('b'));
    expect(posts(p.write)).toBe(2);
  });
  it('4. another person on the same phone is sent', async () => {
    const p = phone();
    await registerPush(p.deps(7), tok('a')); await registerPush(p.deps(8), tok('a'));
    expect(posts(p.write)).toBe(2);
  });
  it('5. a new app version is sent', async () => {
    const p = phone();
    await registerPush(p.deps(), tok('a')); setVersion('1.0.1'); await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(2);
  });
  it('6. after 24 hours it is sent again (once)', async () => {
    const p = phone();
    await registerPush(p.deps(), tok('a')); p.restart(); p.tick(25 * 3600e3);
    await registerPush(p.deps(), tok('a')); await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(2);
  });
  it('7. many calls at the same moment make one request', async () => {
    const p = phone();
    await Promise.all([registerPush(p.deps(), tok('a')), registerPush(p.deps(), tok('a')), registerPush(p.deps(), tok('a'))]);
    expect(posts(p.write)).toBe(1);
  });
  it('8. at most 3 sends per app session, whatever happens', async () => {
    const p = phone();
    for (let i = 0; i < 6; i++) { p.answers.push({ status: 500 }); await registerPush(p.deps(), tok('a')); }
    expect(posts(p.write)).toBe(3);
  });
  it('9. 429 with Retry-After: nothing is sent before then, even after restarts', async () => {
    const p = phone();
    p.answers.push({ status: 429, retryAfter: 600 });
    await registerPush(p.deps(), tok('a'));
    expect((p.saved.get(PUSH_KEY) as PushRecord).blockedUntil).toBe(T0 + 600e3);
    for (let i = 0; i < 4; i++) { p.restart(); p.tick(60e3); await registerPush(p.deps(), tok('a')); }
    expect(posts(p.write)).toBe(1);
    p.restart(); p.tick(400e3);
    await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(2);
  });
  it('10. 429 or 503 without Retry-After blocks for one hour', async () => {
    const p = phone();
    p.answers.push({ status: 503 });
    await registerPush(p.deps(), tok('a'));
    expect((p.saved.get(PUSH_KEY) as PushRecord).blockedUntil).toBe(T0 + 3600e3);
  });
  it('11. 422 is never repeated in this session', async () => {
    const p = phone();
    p.answers.push({ status: 422 });
    await registerPush(p.deps(), tok('a')); await registerPush(p.deps(), tok('b'));
    expect(posts(p.write)).toBe(1);
  });
  it('12. 401 is never repeated in this session', async () => {
    const p = phone();
    p.answers.push({ status: 401 });
    await registerPush(p.deps(), tok('a')); await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(1);
  });
  it('13. not signed in: nothing is sent', async () => {
    const p = phone();
    expect(await registerPush(p.deps(null), tok('a'))).toBeNull();
    expect(p.write).not.toHaveBeenCalled();
  });
  it('14. PUSH_NOT_READY is quiet and not repeated for a day; a 404 server does not break the app', async () => {
    const p = phone();
    p.answers.push({ status: 409, code: 'PUSH_NOT_READY' });
    expect(await registerPush(p.deps(), tok('a'))).toBeNull();
    p.restart(); await registerPush(p.deps(), tok('a'));
    expect(posts(p.write)).toBe(1);
    const q = phone(); q.answers.push({ status: 404 });
    expect(await registerPush(q.deps(), tok('a'))).toBeNull();
  });
});

describe('push taps', () => {
  it('a tapped push opens the link inside it', () => {
    const got: string[] = []; const off = onLink((u) => got.push(u));
    const stop = listenForTaps();
    tapCb({ notification: { request: { content: { data: { url: 'room.html?c=3' } } } } });
    tapCb({ notification: { request: { content: { data: {} } } } });
    expect(got).toEqual(['room.html?c=3']); stop(); off();
  });
});
