import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

let n = 0;
/** A gradient that fills its parent (react-native-svg draws it, so it needs no extra native code). `angle` is in degrees, as in CSS: 135 runs from the top left to the bottom right, 160 from the top, a little to the right, down. */
export function GradientFill({ from, to, angle = 135, stop = 1, radius = 0, fromOpacity = 1 }: { from: string; to: string; angle?: number; stop?: number; radius?: number; fromOpacity?: number }) {
  const [id] = React.useState(() => `g${++n}`);
  const a = ((angle - 90) * Math.PI) / 180;   // CSS 90deg = to the right
  const x = Math.cos(a), y = Math.sin(a);
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs><LinearGradient id={id} x1={String(0.5 - x / 2)} y1={String(0.5 - y / 2)} x2={String(0.5 + x / 2)} y2={String(0.5 + y / 2)}><Stop offset="0" stopColor={from} stopOpacity={fromOpacity} /><Stop offset={String(stop)} stopColor={to} /></LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
    </Svg>
  );
}
