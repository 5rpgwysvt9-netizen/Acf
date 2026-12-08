import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Engine } from '../../data/engine';
import { emitLink } from './linkBus';

/**
 * Push notifications (NOTIFICATIONS-GUIDE, section 5). The phone's Expo push address is sent to the server:
 *   POST   me/push-token   { token, platform: 'ios'|'android', provider: 'expo', device_name, app_version }
 *   DELETE me/push-token   { token }
 * The server sends nothing until the System Admin turns push on; the token waits. Push is only a nudge: the bell list is the truth.
 */
let sent: string | null = null;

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

/**
 * Asks (once) for permission and sends the phone's token to the server. Safe to repeat (the server keeps one row per token).
 * Called after sign-in, once per app start and when the token changes. Never throws. Returns the token sent, or null.
 */
export async function registerPush(engine: Pick<Engine, 'write'>, force = false): Promise<string | null> {
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'ACF', importance: AndroidImportance.HIGH, sound: 'default' });
    let st = await Notifications.getPermissionsAsync();
    if (!st.granted && st.canAskAgain) st = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
    if (!st.granted) return null;   // refused: do not register; Settings shows a short hint
    const tok = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    if (typeof tok !== 'string' || !/^Expo(nent)?PushToken\[.+\]$/.test(tok)) return null;
    if (tok === sent && !force) return tok;
    await engine.write('POST', 'me/push-token', {
      token: tok, platform: Platform.OS === 'ios' ? 'ios' : 'android', provider: 'expo',
      device_name: String(Constants.deviceName ?? (Platform.OS === 'ios' ? 'iPhone' : 'Android')).slice(0, 100),
      app_version: Constants.expoConfig?.version ?? '',
    }, { online: true });
    sent = tok;
    return tok;
  } catch { return null; }
}

/** When the phone's push address changes, send the new one. Returns the way to stop listening. */
export function listenForNewToken(engine: Pick<Engine, 'write'>): () => void {
  const sub = Notifications.addPushTokenListener(() => { void registerPush(engine, true); });
  return () => sub.remove();
}

/** At sign-out, before the session token is dropped: stop alerts for this person on this phone. Best effort. */
export async function unregisterPush(engine: Pick<Engine, 'write'>) {
  const tok = sent; sent = null;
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
