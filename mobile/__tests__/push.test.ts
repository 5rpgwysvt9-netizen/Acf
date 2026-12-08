import { Platform } from 'react-native';
const mockPerm = jest.fn(); const mockAsk = jest.fn(); const mockTok = jest.fn(); const mockLast = jest.fn(async () => null);
let tapCb: (r: unknown) => void = () => undefined;
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: () => mockPerm(), requestPermissionsAsync: () => mockAsk(), getExpoPushTokenAsync: () => mockTok(), addNotificationReceivedListener: () => ({ remove: jest.fn() }), clearLastNotificationResponse: jest.fn(),
  setNotificationChannelAsync: jest.fn(), AndroidImportance: { DEFAULT: 3, HIGH: 4 }, setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: (cb: (r: unknown) => void) => { tapCb = cb; return { remove: jest.fn() }; },
  getLastNotificationResponseAsync: () => mockLast(),
}));
import { listenForTaps, registerPush, unregisterPush } from '../src/features/notifications/push';   // eslint-disable-line import/first
import { onLink } from '../src/features/notifications/linkBus';   // eslint-disable-line import/first

const engine = () => { const write = jest.fn(async () => ({ data: {} })); return { write } as any; };
beforeEach(() => { jest.clearAllMocks(); Platform.OS = 'android'; });

describe('push', () => {
  it('asks once, then sends the token to the server', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: true }); mockAsk.mockResolvedValue({ granted: true }); mockTok.mockResolvedValue({ data: 'ExponentPushToken[tok-1]' });
    const e = engine();
    expect(await registerPush(e)).toBe('ExponentPushToken[tok-1]');
    expect(e.write).toHaveBeenCalledWith('POST', 'me/push-token', expect.objectContaining({ token: 'ExponentPushToken[tok-1]', platform: 'android', provider: 'expo' }), { online: true });
    await registerPush(e); expect(e.write).toHaveBeenCalledTimes(1);   // not sent twice
    await unregisterPush(e);
    expect(e.write).toHaveBeenLastCalledWith('DELETE', 'me/push-token', { token: 'ExponentPushToken[tok-1]' }, { online: true });
  });
  it('a refusal by the person means no token and no call', async () => {
    mockPerm.mockResolvedValue({ granted: false, canAskAgain: false });
    const e = engine(); expect(await registerPush(e)).toBeNull(); expect(e.write).not.toHaveBeenCalled(); expect(mockTok).not.toHaveBeenCalled();
  });
  it('a server without the routes (404) does not break the app', async () => {
    mockPerm.mockResolvedValue({ granted: true }); mockTok.mockResolvedValue({ data: 'ExponentPushToken[tok-2]' });
    const e = { write: jest.fn(async () => { throw Object.assign(new Error('Not found'), { status: 404 }); }) } as any;
    expect(await registerPush(e)).toBeNull();
  });
  it('a tapped push opens the link inside it', () => {
    const got: string[] = []; const off = onLink((u) => got.push(u));
    const stop = listenForTaps();
    tapCb({ notification: { request: { content: { data: { url: 'room.html?c=3' } } } } });
    tapCb({ notification: { request: { content: { data: {} } } } });
    expect(got).toEqual(['room.html?c=3']); stop(); off();
  });
});
