import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Pattern, Rect } from 'react-native-svg';
import { ICONS } from '../../ui/iconData';
import { parse } from '../../ui/Icon';
import { mix } from '../../ui/brand';
import { color } from '../../ui/theme';

/** Small line pictures the web's chat pattern uses; the ones the app has no icon for are drawn here. */
const EXTRA: Record<string, string> = {
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  plane: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
};
/** Where each picture sits in the 240 × 240 tile: name, x, y, turn (degrees). */
const TILE: [string, number, number, number][] = [
  ['chat', 18, 16, -12], ['heart', 104, 30, 10], ['star', 186, 12, -8], ['moon', 56, 92, 14], ['book', 150, 84, -10],
  ['smile', 14, 168, 8], ['clip', 98, 150, -16], ['sun', 196, 140, 6], ['camera', 52, 206, -6], ['plane', 168, 204, 12],
];
const markup = (n: string) => EXTRA[n] ?? ICONS[n] ?? '';

/**
 * The chat's doodle pattern (UPDATE-157): small line pictures, slightly turned, 25 px, line 1.5, very faint (8.5 %), repeated every 240 × 240.
 * It is drawn behind the messages and scrolls with them. It never sits behind the header or the type bar.
 */
export function Doodle() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="acfDoodle" patternUnits="userSpaceOnUse" width={240} height={240}>
            {TILE.map(([n, x, y, r]) => (
              <G key={n} transform={`translate(${x} ${y}) rotate(${r} 12.5 12.5) scale(${25 / 24})`} fill="none" stroke="#2b3a1f" strokeOpacity={0.085} strokeWidth={1.5 * (24 / 25)} strokeLinecap="round" strokeLinejoin="round">
                {parse(markup(n))}
              </G>
            ))}
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#acfDoodle)" />
      </Svg>
    </View>
  );
}

/** The chat's one background colour: the chat's own colour as a light tint, or 12 % of the foundation's accent over #f7f8f4. */
export const CHAT_TINT: Record<string, string> = { lime: '#f1f1f1', ocean: '#eaf5ff', sunset: '#fff1e6', rose: '#ffeef3', violet: '#f3edff', graphite: '#ecedef' };
export function chatBackground(theme: string | null | undefined): string {
  return (theme && CHAT_TINT[theme]) || mix('#f7f8f4', color.lime, 0.12);
}
