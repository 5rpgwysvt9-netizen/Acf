import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Stop } from 'react-native-svg';
import { isRTL } from '../i18n';
import { Text } from './AppText';
import { Icon } from './Icon';
import { mix } from './brand';
import { isBeta } from './design';
import { color, radius, shadow, space, cardSkin } from './theme';
import { Tap } from './Tap';

const W = 300, H = 150;

/** A smooth curve through the points (Catmull-Rom turned into Bezier), as the web's line chart. */
export function curve(pts: [number, number][], floor = Infinity): string {
  const cl = (v: number) => Math.min(floor, v);   // the line never goes below the zero line
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${cl(p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${cl(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/**
 * The web's top card for the President: a centred title, one line, an "Open" button, and under it a grey area with the big figure,
 * a small label pill and a smooth line chart of the week (the accent line over a pale accent fill).
 */
export function LineCard({ title, sub, openLabel, onOpen, big, unit, pill, points, details, empty }: {
  title: string; sub: string; openLabel: string; onOpen: () => void; big: string; unit: string; pill: string; points: [string, number][]; details?: string[]; empty?: string;
}) {
  const [sel, setSel] = useState(-1);
  const top = Math.max(3, Math.ceil(Math.max(1, ...points.map((p) => p[1])) / 3) * 3);   // three equal steps from zero
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * W : W / 2);
  const y = (v: number) => H - 4 - (v / top) * (H - 8);
  const xy = points.map((p, i) => [x(i), y(p[1])] as [number, number]);
  const line = curve(xy, H - 4);
  const best = points.reduce((bi, p, i, a) => (p[1] > a[bi][1] ? i : bi), 0);
  const ticks = [top, (top * 2) / 3, top / 3, 0];
  return (
    <View style={{ backgroundColor: color.card, borderRadius: radius.lg, ...cardSkin(), overflow: 'hidden' }}>
      <View style={{ alignItems: 'center', padding: space.xl, paddingBottom: space.lg, gap: 8 }}>
        <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '800', letterSpacing: -0.6, color: color.ink, textAlign: 'center' }}>{title}</Text>
        <Text style={{ fontSize: 15, lineHeight: 22, color: color.muted, textAlign: 'center' }}>{sub}</Text>
        <Pressable testID="lineOpen" accessibilityRole="button" onPress={onOpen} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 20, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, marginTop: 6 }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: color.ink }}>{openLabel}</Text>
          <Icon name="chev" size={16} />
        </Pressable>
      </View>
      <View style={{ backgroundColor: '#f6f6f7', borderTopWidth: 1, borderTopColor: color.line, padding: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={{ fontSize: 40, fontWeight: '800', color: color.ink, letterSpacing: -1.5 }}>{big}</Text>
            <Text style={{ fontSize: 17, fontWeight: '600', color: color.muted }}>{unit}</Text>
          </View>
          <View style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, justifyContent: 'center' }}>
            <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1, color: color.text, textTransform: 'uppercase' }}>{pill}</Text>
          </View>
        </View>
        <View accessibilityLabel={points.map((p) => `${p[0]} ${p[1]}`).join(', ')} style={{ marginTop: space.md, flexDirection: 'row', gap: 6 }}>
          <View style={{ height: H, justifyContent: 'space-between' }}>
            {ticks.map((v, i) => <Text key={i} style={{ fontSize: 12, color: color.muted, lineHeight: 14 }}>{v}</Text>)}
          </View>
          <View style={{ flex: 1 }}>
            <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
              <Defs><LinearGradient id="area" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={mix(color.lime, '#ffffff', 0.55)} stopOpacity="0.9" /><Stop offset="1" stopColor={mix(color.lime, '#ffffff', 0.85)} stopOpacity="0.4" /></LinearGradient></Defs>
              {[0, 1, 2, 3].map((i) => <Line key={i} x1="0" x2={W} y1={4 + (i / 3) * (H - 8)} y2={4 + (i / 3) * (H - 8)} stroke="rgba(0,0,0,0.08)" strokeWidth="1" />)}
              {line ? <Path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#area)" /> : null}
              {line ? <Path d={line} stroke={isBeta() ? color.lime : mix(color.lime, '#000000', 0.25)} strokeWidth="2.5" fill="none" /> : null}
              {points.length && top > 0 && points[best][1] > 0 ? <Circle cx={xy[best][0]} cy={xy[best][1]} r="5" fill={isBeta() ? color.lime : mix(color.lime, '#000000', 0.25)} /> : null}
            </Svg>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              {points.map((p, i) => <Pressable key={i} testID={`day-${i}`} accessibilityRole="button" accessibilityLabel={details?.[i] ?? p[0]} onPress={() => setSel(sel === i ? -1 : i)} hitSlop={6}><Text numberOfLines={1} style={{ fontSize: 12, fontWeight: sel === i ? '800' : '600', letterSpacing: 0.6, color: sel === i ? color.ink : color.muted, textTransform: 'uppercase' }}>{p[0]}</Text></Pressable>)}
            </View>
            {sel >= 0 && details?.[sel] ? <Text testID="dayInfo" style={{ marginTop: 8, fontSize: 14, fontWeight: '600', color: color.ink }}>{details[sel]}</Text> : null}
            {empty && points.every((p) => p[1] === 0) ? <Text style={{ marginTop: 8, fontSize: 14, color: color.muted }}>{empty}</Text> : null}
          </View>
        </View>
      </View>
    </View>
  );
}

/** One row of the President's summary (the web's bento row): an icon tile, a label, the figure, a note and a chevron. */
export function StatRow({ icon, label, value, sub, onPress, testID }: { icon: string; label: string; value: string; sub?: string; onPress: () => void; testID?: string }) {
  return (
    <Tap testID={testID} accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.lg, ...cardSkin(), backgroundColor: color.card, opacity: pressed ? 0.85 : 1, ...shadow })}>
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: '#f1f1f2', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.muted }}>{label}</Text>
        <Text style={{ fontSize: 34, fontWeight: '800', color: color.ink, letterSpacing: -1, lineHeight: 40 }}>{value}</Text>
        {sub ? <Text style={{ fontSize: 14, color: color.muted }}>{sub}</Text> : null}
      </View>
      <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="chev" size={18} tint={color.muted} /></View>
    </Tap>
  );
}
