import React, { useState } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

type Fn = (s: { pressed: boolean }) => StyleProp<ViewStyle>;

/**
 * A Pressable whose look changes while pressed. NativeWind's wrapper loses a style given as a function on a phone
 * (rows lost their side-by-side layout), so the pressed state is kept here and a plain style is passed on.
 */
export function Tap({ style, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> | Fn }) {
  const [pressed, setPressed] = useState(false);
  const flat = typeof style === 'function' ? (style as Fn)({ pressed }) : style;
  return (
    <Pressable {...rest} accessibilityRole={rest.accessibilityRole} style={flat}
      onPressIn={(e: GestureResponderEvent) => { setPressed(true); onPressIn?.(e); }}
      onPressOut={(e: GestureResponderEvent) => { setPressed(false); onPressOut?.(e); }} />
  );
}
