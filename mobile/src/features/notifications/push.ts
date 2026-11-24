import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Engine } from '../../data/engine';
import { emitLink } from './linkBus';

/**
 * Push notifications. The phone's own address for pushes (an FCM token on Android, an APNs token on iPhone) is sent to the server,
 * which then sends the short notices. The server needs two small routes for this (see README, "Push"):
 *   POST   devices/push-token   { token, platform: 'ios'|'android' }
 *   DELETE devices/push-token   { token }
 * Until the server has them the calls are refused and the app simply works without push (the bell still polls while the app is open).
 */
let sent: string | null = null;

export function setupForeground() {
  // while the app is open the bell and chat already update; a banner without sound is enough
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
}

/** Asks (once) for permission and sends the phone's token to the server. Never throws. Returns the token sent, or null. */
export async function registerPush(engine: Pick<Engine, 'write'>): Promise<string | null> {
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'ACF', importance: AndroidImportance.DEFAULT });
    let st = await Notifications.getPermissionsAsync();
    if (!st.granted && st.canAskAgain) st = await Notifications.requestPermissionsAsync();
    if (!st.granted) return null;
    const tok = (await Notifications.getDevicePushTokenAsync()).data;
    if (typeof tok !== 'string' || !tok) return null;
    if (tok === sent) return tok;
    await engine.write('POST', 'devices/push-token', { token: tok, platform: Platform.OS === 'ios' ? 'ios' : 'android' }, { online: true });
    sent = tok;
    return tok;
  } catch { return null; }
}

/** At sign-out: tell the server to stop sending to this phone. Best effort. */
export async function unregisterPush(engine: Pick<Engine, 'write'>) {
  const tok = sent; sent = null;
  if (!tok) return;
  try { await engine.write('DELETE', 'devices/push-token', { token: tok }, { online: true }); } catch { /* the server drops dead tokens by itself */ }
}

const urlOf = (r: Notifications.NotificationResponse | null) => { const u = r?.notification.request.content.data?.url; return typeof u === 'string' ? u : null; };

/** Opens the link of a tapped push (also the one that started the app). Returns the way to stop listening. */
export function listenForTaps(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => { const u = urlOf(r); if (u) emitLink(u); });
  void Notifications.getLastNotificationResponseAsync().then((r) => { const u = urlOf(r); if (u) emitLink(u); }, () => undefined);
  return () => sub.remove();
}
