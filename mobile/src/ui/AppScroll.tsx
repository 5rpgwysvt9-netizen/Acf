import React, { createContext, useContext, useMemo } from 'react';
import { Animated, ScrollView, View, useWindowDimensions, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color } from './theme';

/**
 * The Beta design's phone layout (UPDATE-143). The shell puts an accent hero and the top bar behind the screen; the screen's own scroll area starts with a gap the height of
 * the top bar and carries its content on a page-coloured sheet with rounded top corners, so the sheet slides up over the hero as the page scrolls.
 * `scrollY` drives the hero (half speed, fading) and the top bar (leaves at normal speed). `null` outside the Beta phone layout: then AppScroll is a plain ScrollView.
 */
export interface ParallaxState { scrollY: Animated.Value; gap: number; onY: (y: number) => void }
export const ParallaxCtx = createContext<ParallaxState | null>(null);

/** A drop-in ScrollView for a main screen. In the Beta phone layout it feeds the parallax and wraps its content in the sheet. */
export function AppScroll({ children, contentContainerStyle, onScroll, ...rest }: ScrollViewProps) {
  const p = useContext(ParallaxCtx);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const ev = useMemo(() => (p ? Animated.event([{ nativeEvent: { contentOffset: { y: p.scrollY } } }], { useNativeDriver: true, listener: (e: any) => p.onY(e.nativeEvent.contentOffset.y) }) : undefined), [p]);
  if (!p) return <ScrollView {...rest} contentContainerStyle={contentContainerStyle} onScroll={onScroll}>{children}</ScrollView>;
  return (
    <Animated.ScrollView {...rest} onScroll={ev} scrollEventThrottle={16} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ height: p.gap }} />
      <View style={[{ flexGrow: 1, minHeight: height, backgroundColor: color.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, shadowColor: '#0B281E', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: -6 }, elevation: 8 }, contentContainerStyle]}>
        {children}
        <View style={{ height: 100 + insets.bottom }} />
      </View>
    </Animated.ScrollView>
  );
}
