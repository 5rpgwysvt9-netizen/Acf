import { Image } from 'expo-image';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../app/runtime';
import { Avatar } from './kit';

/**
 * A person's profile photo in a circle, or the first letter of the name when they have none (or it cannot be loaded, e.g. offline).
 * `v` is the photo's version from the server (`avatar` on a person): it changes when the photo changes, so a new photo shows at once.
 * The photo is fetched with the sign-in token and kept in memory only, never on the phone's disk or in the gallery.
 */
export function PersonAvatar({ id, v, name, size = 46 }: { id?: number | null; v?: string | null; name?: string; size?: number }) {
  const app = useApp();
  const [failed, setFailed] = useState(false);
  const show = !!(id && v) && !failed && app.online;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Avatar name={name} size={size} />
      {show ? (
        <Image source={app.privateSource(`avatars/${id}?v=${encodeURIComponent(String(v))}`)} cachePolicy="memory" contentFit="cover" onError={() => setFailed(true)}
          style={{ position: 'absolute', width: size, height: size }} accessibilityIgnoresInvertColors accessible={false} />
      ) : null}
    </View>
  );
}
