import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Engine } from '../../data/engine';
import type { ApiError } from '../../data/types';
import { emitLink } from './linkBus';

/**
 * Push notifications (NOTIFICATIONS-GUIDE, section 5). The phone's Expo push address is sent to the server:
 *   POST   me/push-token   { token, platform: 'ios'|'android', provider: 'expo', device_name, app_version }
 *   DELETE me/push-token   { token }
 * The server sends nothing until the System Admin turns push on; the token waits. Push is only a nudge: the bell list is the truth.
 *
 * Calm by design (MOBILE-APP-FIX-PUSH-TOKEN-AND-RETRIES): the token is sent only when something changed (new token, new person,
 * new app version) or the last send is older than 24 hours. One send at a time, at most 3 per app session, never repeated after
 * 401 or 422, and after 429/503 nothing is sent before the server's Retry-After (default 1 hour), even across restarts.
 */
export const PUSH_KEY = 'push_registration_v1';
export const PUSH_FRESH_MS = 24 * 3600e3;
export const PUSH_SESSION_CAP = 3;
const BLOCK_DEFAULT_S = 3600;

/** What was last sent, kept on the phone. */
export interface PushRecord { token?: string; userId?: number; appVersion?: string; at?: number; blockedUntil?: number }
/** Small saved-settings store (the app's preferences). */
export interface PushKv { get: <T>(key: string) => Promise<T | null>; set: (key: string, value: unknown) => Promise<void> }
export interface PushDeps { engine: Pick<Engine, 'write'>; userId: number | null | undefined; kv: PushKv; now?: () => number; version?: () => string }

let calls = 0;              // sends in this app session
let stopped = false;        // 401/422 this session: do not try again until the next start
let pending: Promise<string | null> | null = null;
/** Tests only: a fresh app session. */
export function resetPushSession() { calls = 0; stopped = false; pending = null; }

const appVersion = () => String(Constants.expoConfig?.version ?? '');

const projectId = (): string | undefined => {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId;
};

/** While the app is open: show the banner (a tap opens the link), and refresh the bell when a push arrives. */
export function setupForeground(onArrive?: () => void): () => void {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  const sub = Notifications.addNotificationReceivedListener(() => onArrive?.());
  return () => sub.remove();
}

/** Whether this phone lets the app show notifications: 'on', 'off' (refused) or 'ask' (not asked yet). */
export async function pushPermission(): Promise<'on' | 'off' | 'ask'> {
  try { const st = await Notifications.getPermissionsAsync(); return st.granted ? 'on' : st.canAskAgain ? 'ask' : 'off'; } catch { return 'off'; }
}

/** Whether the saved record already covers this token for this person and this app version (and is recent). */
export function pushUpToDate(rec: PushRecord | null, token: string, userId: number, version: string, now: number): boolean {
  return !!rec && rec.token === token && rec.userId === userId && rec.appVersion === version && now - (rec.at ?? 0) < PUSH_FRESH_MS;
}

/** The phone's Expo push address, after asking for permission once. Null when refused or unavailable. */
async function phoneToken(): Promise<string | null> {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'ACF', importance: AndroidImportance.HIGH, sound: 'default' });
  let st = await Notifications.getPermissionsAsync();
  if (!st.granted && st.canAskAgain) st = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
  if (!st.granted) return null;   // refused: do not register; Settings shows a short hint
  const tok = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
  return typeof tok === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(tok) ? tok : null;
}

/**
 * Sends the phone's token to the server when needed (see the rules at the top). Called after sign-in, when the token changes
 * and when the app comes to the front; most calls end on the phone without any request. Never throws, never shows an error.
 * Returns the token the server has, or null.
 */
export function registerPush(d: PushDeps, getToken: () => Promise<string | null> = phoneToken): Promise<string | null> {
  if (pending) return pending;
  pending = (async () => {
    const now = d.now ?? Date.now;
    try {
      if (!d.userId || stopped || calls >= PUSH_SESSION_CAP) return null;
      const rec = await d.kv.get<PushRecord>(PUSH_KEY);
      if ((rec?.blockedUntil ?? 0) > now()) return null;
      const tok = await getToken();
      if (!tok) return null;
      const version = (d.version ?? appVersion)();
      if (pushUpToDate(rec, tok, d.userId, version, now())) return tok;
      calls++;
      try {
        await d.engine.write('POST', 'me/push-token', {
          token: tok, platform: Platform.OS === 'ios' ? 'ios' : 'android', provider: 'expo',
          device_name: String(Constants.deviceName ?? (Platform.OS === 'ios' ? 'iPhone' : 'Android')).slice(0, 100),
          app_version: version,
        }, { online: true });
        await d.kv.set(PUSH_KEY, { token: tok, userId: d.userId, appVersion: version, at: now() } satisfies PushRecord);
        return tok;
      } catch (e) {
        const err = e as ApiError;
        if (err?.code === 'PUSH_NOT_READY') {   // the server keeps nothing yet: quiet, and not again for a day
          await d.kv.set(PUSH_KEY, { token: tok, userId: d.userId, appVersion: version, at: now() } satisfies PushRecord);
          return null;
        }
        if (err?.status === 429 || err?.status === 503) {
          await d.kv.set(PUSH_KEY, { ...(rec ?? {}), blockedUntil: now() + (err.retryAfter && err.retryAfter > 0 ? err.retryAfter : BLOCK_DEFAULT_S) * 1000 } satisfies PushRecord);
        } else if (err?.status === 401 || err?.status === 422) {
          stopped = true;
        }
        return null;
      }
    } catch { return null; } finally { pending = null; }
  })();
  return pending;
}

/** When the phone's push address changes, send the new one (the rules above still apply). Returns the way to stop listening. */
export function listenForNewToken(deps: () => PushDeps): () => void {
  const sub = Notifications.addPushTokenListener(() => { void registerPush(deps()); });
  return () => sub.remove();
}

/** At sign-out, before the session token is dropped: stop alerts for this person on this phone. One request, best effort; the record is cleared. */
export async function unregisterPush(engine: Pick<Engine, 'write'>, kv: PushKv) {
  let tok: string | undefined;
  try { tok = (await kv.get<PushRecord>(PUSH_KEY))?.token; } catch { /* nothing saved */ }
  try { await kv.set(PUSH_KEY, null); } catch { /* ignore */ }
  resetPushSession();
  if (!tok) return;
  try { await engine.write('DELETE', 'me/push-token', { token: tok }, { online: true }); } catch { /* offline: the server forgets a phone that no longer exists */ }
}

/** The app icon's number = the bell's total (the server does not send a badge). */
export function setBadge(n: number) { void Notifications.setBadgeCountAsync(Math.max(0, n)).catch(() => undefined); }

const urlOf = (r: Notifications.NotificationResponse | null) => { const u = r?.notification.request.content.data?.url; return typeof u === 'string' ? u : null; };

/** Opens the link of a tapped push (also the one that started the app, after sign-in). Returns the way to stop listening. */
export function listenForTaps(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => { const u = urlOf(r); if (u) emitLink(u); });
  void Notifications.getLastNotificationResponseAsync().then((r) => { const u = urlOf(r); if (u) emitLink(u); try { Notifications.clearLastNotificationResponse(); } catch { /* older module */ } }, () => undefined);
  return () => sub.remove();
}
