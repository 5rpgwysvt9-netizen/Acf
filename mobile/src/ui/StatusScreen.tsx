import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useApp } from '../app/runtime';
import { t } from '../i18n';
import { Text } from './AppText';
import { useReduceMotion } from './motion';
import { color } from './theme';

/** The orb's states (the web's ORB_CFG): a ring of short strokes, or a ring of dots while waiting for the connection. */
const ORB: Record<'error' | 'waiting' | 'idle', { shape: 'ring' | 'dots'; tint: string; ms: number }> = {
  error: { shape: 'ring', tint: '#d64545', ms: 4500 },
  waiting: { shape: 'dots', tint: '#e0962b', ms: 12000 },
  idle: { shape: 'ring', tint: '#9a9a9a', ms: 12000 },
};

/** The small animated shape made of dots. It stands still when Reduce motion is on. */
export function Orb({ state = 'idle', size = 120 }: { state?: keyof typeof ORB; size?: number }) {
  const cfg = ORB[state];
  const still = useReduceMotion();
  const [spin] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { spin.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: cfg.ms, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, cfg.ms, spin]);
  const c = size / 2, R = size * 0.38, n = cfg.shape === 'ring' ? 64 : 36;
  const marks = Array.from({ length: n }, (_x, i) => {
    const a = (i / n) * Math.PI * 2, op = cfg.shape === 'ring' ? 0.45 + 0.55 * Math.abs(Math.sin(a * 2)) : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(a));
    return cfg.shape === 'ring'
      ? <Line key={i} x1={c + Math.cos(a) * R} y1={c + Math.sin(a) * R} x2={c + Math.cos(a) * (R + size * 0.05)} y2={c + Math.sin(a) * (R + size * 0.05)} stroke={cfg.tint} strokeWidth={size * 0.012} strokeOpacity={op} strokeLinecap="round" />
      : <Circle key={i} cx={c + Math.cos(a) * R} cy={c + Math.sin(a) * R} r={size * 0.014} fill={cfg.tint} fillOpacity={op} />;
  });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, transform: [{ rotate }] }}>
      <Svg width={size} height={size}>{marks}</Svg>
    </Animated.View>
  );
}

/**
 * The centred status screen (the web's stateScreen, UPDATE-120): the orb and one line, no title and no button.
 * It tries again by itself when the connection comes back, and every 8 seconds while it is showing.
 * kind: offline (no connection), saved (offline and nothing saved on this phone yet), error (could not load; the server's words are shown).
 */
export function StatusScreen({ text, kind, onRetry, testID = 'statusScreen' }: { text?: string | null; kind?: 'offline' | 'saved' | 'error'; onRetry?: () => void; testID?: string }) {
  const app = useApp();
  const k = kind ?? (app.online ? 'error' : 'offline');
  const retry = useRef(onRetry);
  useEffect(() => { retry.current = onRetry; });
  const wasOnline = useRef(app.online);
  useEffect(() => {
    if (app.online && !wasOnline.current) retry.current?.();
    wasOnline.current = app.online;
  }, [app.online]);
  useEffect(() => {
    if (!onRetry) return;
    const id = setInterval(() => { if (app.online) retry.current?.(); }, 8000);
    return () => clearInterval(id);
  }, [app.online, onRetry]);
  const line = k === 'error' ? (text || t('ss_error_s')) : k === 'saved' ? (text || t('offline_none')) : (text || t('ss_offline_s'));
  return (
    <View testID={testID} accessibilityRole="text" accessibilityLiveRegion="polite" style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 18 }}>
      <Orb state={k === 'error' ? 'error' : 'waiting'} />
      <Text style={{ fontSize: 16, lineHeight: 24, color: color.text, textAlign: 'center', maxWidth: 320 }}>{line}</Text>
    </View>
  );
}
