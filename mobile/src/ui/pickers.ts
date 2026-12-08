import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';
import { t } from '../i18n';
import { toast } from './toast';

/**
 * Safe file, photo and camera pickers. One picker at a time (iOS refuses a second one while one is open), errors are shown instead of
 * failing silently, and when the camera is switched off for the app the person is told and offered the phone's Settings.
 * Each returns the picked file, or null when nothing was picked.
 */
let open = false;
async function once<T>(f: () => Promise<T | null>): Promise<T | null> {
  if (open) return null;
  open = true;
  try { return await f(); } catch { toast(t('pick_fail')); return null; } finally { open = false; }
}

/** "Access is off": a short explanation with a button to the app's page in the phone's Settings. */
export function askSettings(text: string) {
  Alert.alert(text, '', [{ text: t('cancel'), style: 'cancel' }, { text: t('open_settings'), onPress: () => { void Linking.openSettings(); } }]);
}

export type PickedFile = { uri: string; name: string; mimeType?: string; size?: number };
export type PickedImage = { uri: string; width: number; height: number };

export function pickDocument(type: string | string[]): Promise<PickedFile | null> {
  return once(async () => {
    const r = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
    const a = r && !r.canceled ? r.assets?.[0] : undefined;
    return a ? { uri: a.uri, name: a.name, mimeType: a.mimeType ?? undefined, size: a.size ?? undefined } : null;
  });
}

export function pickImage(quality = 1): Promise<PickedImage | null> {
  // the system photo picker needs no photo-library permission
  return once(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality, allowsEditing: false });
    const a = r && !r.canceled ? r.assets?.[0] : undefined;
    return a ? { uri: a.uri, width: a.width, height: a.height } : null;
  });
}

export function shootImage(o: { front?: boolean; quality?: number } = {}): Promise<PickedImage | null> {
  return once(async () => {
    let p = await ImagePicker.getCameraPermissionsAsync();
    if (!p.granted && p.canAskAgain) p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) { askSettings(t('cam_off')); return null; }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: o.quality ?? 1, allowsEditing: false, ...(o.front ? { cameraType: ImagePicker.CameraType.front } : {}) });
    const a = r && !r.canceled ? r.assets?.[0] : undefined;
    return a ? { uri: a.uri, width: a.width, height: a.height } : null;
  });
}

/** Several photos at once (up to limit), from the system photo picker. */
export function pickImages(limit: number): Promise<PickedImage[] | null> {
  return once(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false, allowsMultipleSelection: limit > 1, selectionLimit: Math.max(1, limit) });
    const list = r && !r.canceled ? (r.assets ?? []).slice(0, Math.max(1, limit)).map((a) => ({ uri: a.uri, width: a.width, height: a.height })) : [];
    return list.length ? list : null;
  });
}
