import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { t } from '../i18n';
import { mix } from './brand';
import { isBeta } from './design';
import { niceTop } from './chartMath';
import { color, radius, shadow, space, cardSkin } from './theme';

export interface ChartSet { label: string; bars: [string, number][] }
const PLOT = 190;            // height of the bars area
const HEAD = 34;             // room above the tallest bar for the value bubble
const fmt = (n: number) => Number(n || 0).toLocaleString('en-US');

/** One bar, drawn rounded; the chosen bar has the lime gradient, the others are pale grey. */
function Bar({ h, on }: { h: number; on: boolean }) {
  if (!on) return <View style={{ width: '100%', maxWidth: 44, height: h, borderRadius: 16, backgroundColor: mix(color.lime, '#ffffff', 0.78) }} />;
  return (
    <View style={{ width: '100%', maxWidth: 44, height: h }}>
      <Svg width="100%" height={h}>
        <Defs><LinearGradient id="g" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={isBeta() ? mix(color.lime, '#ffffff', 0.35) : color.lime} /><Stop offset="1" stopColor={isBeta() ? color.lime : mix(color.lime, '#000000', 0.42)} /></LinearGradient></Defs>
        <Rect x="0" y="0" width="100%" height={h} rx="16" ry="16" fill="url(#g)" />
      </Svg>
    </View>
  );
}

/**
 * The home page's chart card, as on the website: a title and the total, an "All records" button, tabs for the different views,
 * a scale on the side and rounded bars. Tap a bar to see its number; the tallest bar is chosen at first.
 */
export function ChartCard({ title, total, sets, onAll, empty }: { title: string; total: number; sets: ChartSet[]; onAll?: () => void; empty?: string }) {
  const [tab, setTab] = useState(0);
  const [sel, setSel] = useState(-1);
  const set = sets[Math.min(tab, Math.max(sets.length - 1, 0))];
  const header = (
    <View style={s.head}>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        {!empty ? <Text style={s.total}>{fmt(total)}</Text> : null}
      </View>
      {onAll ? <Pressable testID="chartAll" accessibilityRole="button" onPress={onAll} style={s.all}><Text style={s.allText}>{t('c_all')}</Text></Pressable> : null}
    </View>
  );
  if (empty || !set) return <View style={[s.card, cardSkin()]}>{header}<Text style={{ color: color.muted, marginTop: space.md }}>{empty ?? ''}</Text></View>;

  const vals = set.bars.map((b) => b[1]);
  const top = niceTop(Math.max(1, ...vals));
  const hi = vals.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0);
  const pick = sel >= 0 && sel < set.bars.length ? sel : hi;
  const ticks = [top, top * 0.75, top * 0.5, top * 0.25, 0].map((v) => Math.round(v));
  return (
    <View style={[s.card, cardSkin()]}>
      {header}
      {sets.length > 1 ? (
        <View accessibilityRole="tablist" style={s.tabs}>
          {sets.map((x, i) => (
            <Pressable key={x.label} accessibilityRole="tab" accessibilityState={{ selected: i === tab }} onPress={() => { setTab(i); setSel(-1); }} style={[s.tab, i === tab && s.tabOn]}>
              <Text style={[s.tabText, i === tab && { color: color.ink, fontWeight: '700' }]}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View accessibilityLabel={set.bars.map((b) => `${b[0]} ${b[1]}`).join(', ')} style={{ marginTop: space.lg, height: HEAD + PLOT + 44 }}>
        {ticks.map((v, i) => (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', start: 0, end: 0, top: HEAD + (i / 4) * PLOT - 9, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.tick}>{v}</Text>
            <View style={{ flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: '#e4e5e0' }} />
          </View>
        ))}
        <View style={{ position: 'absolute', start: 48, end: 0, top: 0, bottom: 0, flexDirection: 'row', gap: 8 }}>
          {set.bars.map((b, i) => {
            const h = b[1] ? Math.max(6, (b[1] / top) * PLOT) : 0;
            const on = i === pick;
            return (
              <Pressable key={`${i}-${b[0]}`} testID={`bar-${i}`} accessibilityRole="button" accessibilityLabel={`${b[0]}: ${b[1]}`} onPress={() => setSel(i)} style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ height: HEAD + PLOT, justifyContent: 'flex-end', alignItems: 'center', width: '100%' }}>
                  {on && b[1] ? <View style={s.bubble}><Text style={s.bubbleText}>{fmt(b[1])}</Text></View> : null}
                  {h ? <Bar h={h} on={on} /> : null}
                </View>
                <Text numberOfLines={2} style={[s.label, on && { color: color.ink, fontWeight: '800' }]}>{b[0]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: 28, padding: space.lg + 4 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { fontSize: 18, fontWeight: '600', color: color.ink },
  total: { fontSize: 40, fontWeight: '800', color: color.ink, letterSpacing: -1, marginTop: 2 },
  all: { minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  allText: { fontSize: 13, fontWeight: '700', color: color.ink, letterSpacing: 1.2, textTransform: 'uppercase' },
  tabs: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: color.fill, borderRadius: radius.pill, padding: 4, marginTop: space.md },
  tab: { minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: color.white, ...shadow },
  tabText: { fontSize: 16, fontWeight: '600', color: color.muted },
  tick: { width: 48, fontSize: 14, color: '#8d9088' },
  label: { fontSize: 11, fontWeight: '600', color: '#8d9088', marginTop: 12, letterSpacing: 0.8, textTransform: 'uppercase', textAlign: 'center' },
  bubble: { backgroundColor: color.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 6 },
  bubbleText: { color: color.white, fontSize: 15, fontWeight: '800' },
});
