import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from './AppText';
import { color, radius, shadow } from './theme';

type L = (msg: string) => void;
const listeners = new Set<L>();
/** A short message at the bottom ("Saved on this phone. It is sent when you are online."). */
export function toast(msg: string) { listeners.forEach((f) => f(msg)); }

export function ToastHost() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const f: L = (m) => { setMsg(m); if (timer) clearTimeout(timer); timer = setTimeout(() => setMsg(''), 3500); };
    listeners.add(f);
    return () => { listeners.delete(f); if (timer) clearTimeout(timer); };
  }, []);
  if (!msg) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', start: 16, end: 16, bottom: 96, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: color.ink, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 12, ...shadow }}>
        <Text style={{ color: color.white, fontSize: 14 }}>{msg}</Text>
      </View>
    </View>
  );
}
