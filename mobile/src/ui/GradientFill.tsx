import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

let n = 0;
/**
 * A gradient that fills its parent edge to edge (react-native-svg, no extra native code). It is drawn on a fixed 100 × 100 grid stretched over the whole
 * parent, so it never covers only part of it (sizes in per cent left a patch on iPhone). The parent rounds and clips the corners.
 * `angle` is in degrees as in CSS: 135 runs from the top left to the bottom right, 160 from the top, a little to the right, down.
 */
export function GradientFill({ from, to, angle = 135, stop = 1, fromOpacity = 1 }: { from: string; to: string; angle?: number; stop?: number; radius?: number; fromOpacity?: number }) {
  const [id] = React.useState(() => `g${++n}`);
  const a = ((angle - 90) * Math.PI) / 180;   // CSS 90deg = to the right
  const x = Math.cos(a), y = Math.sin(a);
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={50 - x * 50} y1={50 - y * 50} x2={50 + x * 50} y2={50 + y * 50}>
          <Stop offset="0" stopColor={from} stopOpacity={fromOpacity} /><Stop offset={String(stop)} stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={100} fill={`url(#${id})`} />
    </Svg>
  );
}
