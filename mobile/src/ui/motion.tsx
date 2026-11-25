import React, { useEffect, useState } from 'react';
import { useA11y } from './a11y';
import { AccessibilityInfo, Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';

/** True when the phone's "Reduce Motion" setting or the app's own Reduce motion switch is on: then nothing moves, things simply appear. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  const inApp = useA11y().motion;   // the switch in Settings > Accessibility
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (live) setReduce(!!v); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReduce(!!v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return reduce || inApp;
}

/**
 * Fades its content in while it slides up a little (and optionally grows from a smaller size, e.g. a button swapping).
 * `animate={false}` shows it at once (messages that were already there when the chat opened).
 */
export function Appear({ children, animate = true, delay = 0, rise = 14, from = 1, style }: { children: React.ReactNode; animate?: boolean; delay?: number; rise?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const go = animate && !reduce;
  const [v] = useState(() => new Animated.Value(animate ? 0 : 1));
  useEffect(() => {
    if (!go) { v.setValue(1); return; }
    const a = Animated.timing(v, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [go, delay, v]);
  if (reduce) return <View style={style}>{children}</View>;   // Reduce Motion: no fade, no sliding
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A soft heartbeat (the red dot while recording). */
export function Pulse({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduce, v]);
  if (reduce) return <View style={style}>{children}</View>;
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }] }]}>{children}</Animated.View>;
}
