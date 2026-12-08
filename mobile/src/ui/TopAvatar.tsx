import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../app/runtime';
import { Icon } from './Icon';
import { color } from './theme';

const dir = () => FileSystem.documentDirectory ?? '';
const nameOf = (id: number | string, v: string) => `${dir()}avatar-${id}-${String(v).replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`;

/** Removes every saved top-bar picture (sign-out). */
export async function clearSavedAvatars() {
  try { for (const f of await FileSystem.readDirectoryAsync(dir())) if (f.startsWith('avatar-')) await FileSystem.deleteAsync(`${dir()}${f}`, { idempotent: true }); } catch { /* nothing saved */ }
}

/**
 * The round picture of the top bar (UPDATE-136): only the picture, never a letter or a name. With no photo, a person icon.
 * The last picture is kept in the app's private folder, keyed by the person and the picture's version number, so it shows at once on every screen and offline;
 * a new version replaces it and the older copies are deleted. It is fetched with the sign-in token and never goes to the gallery.
 */
export function TopAvatar({ id, v, size = 42, ring }: { id?: number | null; v?: string | null; size?: number; ring?: string }) {
  const app = useApp();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!id || !v) { void Promise.resolve().then(() => { if (live) setUri(null); }); return () => { live = false; }; }
    const file = nameOf(id, v);
    (async () => {
      if ((await FileSystem.getInfoAsync(file)).exists) { if (live) setUri(file); return; }
      if (!app.online) return;
      const src = app.privateSource(`avatars/${id}?v=${encodeURIComponent(v)}`);
      const part = `${file}.part`;
      const r = await FileSystem.downloadAsync(src.uri, part, { headers: src.headers });
      if (r.status !== 200) { await FileSystem.deleteAsync(part, { idempotent: true }); return; }
      await FileSystem.moveAsync({ from: part, to: file });
      for (const f of await FileSystem.readDirectoryAsync(dir())) if (f.startsWith('avatar-') && `${dir()}${f}` !== file) await FileSystem.deleteAsync(`${dir()}${f}`, { idempotent: true });   // older copies go
      if (live) setUri(file);
    })().catch(() => undefined);
    return () => { live = false; };
  }, [id, v, app.online, app]);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center', borderWidth: ring ? 2 : 0, borderColor: ring }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name="user" size={Math.round(size * 0.5)} tint={color.muted} />}
    </View>
  );
}
