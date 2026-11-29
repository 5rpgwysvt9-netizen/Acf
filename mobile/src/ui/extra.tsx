import { Image } from 'expo-image';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TextInput } from './AppText';
import { useApp } from '../app/runtime';
import { isRTL, t } from '../i18n';
import { Icon } from './Icon';
import { Banner, Row, Sheet, BIG, BigText } from './kit';
import { niceTop } from './chartMath';
import { color, radius, shadow, space } from './theme';

/** Back arrow + title + optional action (the PWA's .dp-bar). */
export function BackBar({ title, onBack, action }: { title: string; onBack: () => void; action?: React.ReactNode }) {
  return (
    <View style={s.bar}>
      <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t('back')} onPress={onBack} style={s.circle}>
        <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="back" size={20} /></View>
      </Pressable>
      <Text numberOfLines={1} style={s.barTitle}>{title}</Text>
      <View style={{ minWidth: 42, alignItems: 'flex-end' }}>{action}</View>
    </View>
  );
}

export function SearchBar({ value, onChange, placeholder, onSort, active }: { value: string; onChange: (v: string) => void; placeholder: string; onSort?: () => void; active?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <View style={s.search}>
        <Icon name="search" size={18} tint={color.muted} />
        <TextInput testID="search" value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={color.muted} accessibilityLabel={placeholder}
          autoCorrect={false} autoCapitalize="none" style={{ flex: 1, minHeight: 46, color: color.ink, fontSize: 16, textAlign: isRTL() ? 'right' : 'left' }} />
      </View>
      {onSort ? (
        <Pressable testID="sortBtn" accessibilityRole="button" accessibilityLabel={t('sort_btn')} onPress={onSort} style={s.circle}>
          <Icon name="sliders" size={20} />
          {active ? <View style={s.sdot} /> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

/** Pill tabs (Age | City | Status), the PWA's .mo-seg. */
export function Segmented({ options, value, onChange }: { options: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <View accessibilityRole="tablist" style={s.seg}>
      {options.map((o, i) => (
        <Pressable key={o} accessibilityRole="tab" accessibilityState={{ selected: i === value }} onPress={() => onChange(i)}
          style={[s.segItem, i === value && { backgroundColor: color.ink }]}>
          <Text style={{ color: i === value ? color.white : color.ink, fontWeight: '600', fontSize: 13 }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A row of pill buttons that scrolls sideways (months, scope, areas): the chosen one is black. */
export function PillRow({ items, value, onChange }: { items: { k: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} accessibilityRole="tablist">
      {items.map((i) => (
        <Pressable key={i.k} accessibilityRole="tab" accessibilityState={{ selected: i.k === value }} onPress={() => onChange(i.k)}
          style={[s.pill, i.k === value && { backgroundColor: color.ink }]}>
          <Text style={{ color: i.k === value ? color.white : color.ink, fontWeight: '600', fontSize: 14 }}>{i.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export { niceTop } from './chartMath';

/** Lime bars with a black value bubble on the chosen bar (the PWA's .mo-chart). Tap a bar to see its value. */
export function BarChart({ bars, height = 130 }: { bars: [string, number][]; height?: number }) {
  const [sel, setSel] = useState(-1);
  const max = Math.max(1, ...bars.map((b) => b[1]));
  const top = niceTop(max);
  const pick = sel >= 0 && sel < bars.length ? sel : bars.reduce((bi, b, i, a) => (b[1] > a[bi][1] ? i : bi), 0);
  return (
    <View accessibilityRole="image" accessibilityLabel={bars.map((b) => `${b[0]} ${b[1]}`).join(', ')} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: height + 44, paddingTop: 30 }}>
      {bars.map((b, i) => {
        const h = Math.max(4, (b[1] / top) * height);
        return (
          <Pressable key={`${i}-${b[0]}`} accessibilityRole="button" accessibilityLabel={`${b[0]} ${b[1]}`} onPress={() => setSel(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: height + 14 }}>
            {i === pick ? <View style={s.bubble}><Text style={s.bubbleText}>{b[1]}</Text></View> : null}
            <View style={{ width: '100%', maxWidth: 38, height: h, borderRadius: 10, backgroundColor: i === pick ? color.lime : color.lime2, opacity: i === pick ? 1 : 0.7 }} />
            <Text numberOfLines={1} style={{ fontSize: 11, color: color.muted, marginTop: 6 }}>{b[0]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StatCard({ value, label, onPress, tone }: { value: string; label: string; onPress?: () => void; tone?: 'warn' }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={`${label}: ${value}`}
      style={[s.stat, tone === 'warn' && { backgroundColor: color.accentSoft }]}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: color.ink }}>{value}</Text>
      <Text style={{ fontSize: 13, color: color.muted }} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

export function Loading({ text }: { text?: string }) {
  return <View style={{ padding: space.xl, alignItems: 'center', gap: 8 }}><ActivityIndicator color={color.brand} />{text ? <Text style={{ color: color.muted }}>{text}</Text> : null}</View>;
}

/** Shown on top of a screen when the copy on screen is the saved one. */
export function StaleNote({ stale }: { stale: boolean }) {
  return stale ? <Banner text={t('stale')} /> : null;
}

/** A private picture (orphan photo, application photo): fetched with the token, kept out of the disk cache and the gallery. */
export function PrivateImage({ path, style, fallback }: { path: string | null | undefined; style?: StyleProp<ViewStyle>; fallback?: string }) {
  const app = useApp();
  const [failed, setFailed] = useState(false);
  if (!path || failed || !app.online) return <View style={[style, [s.imgFallback, { backgroundColor: color.lime }]]}>{fallback ? <Text style={{ color: color.onAccent, fontWeight: '700' }}>{fallback}</Text> : null}</View>;
  return <Image source={app.privateSource(path)} style={style as any} contentFit="cover" cachePolicy="none" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />;
}

/** Chooser for a field with options: a row that opens a sheet. */
export function SelectField({ label, value, options, onChange, error }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; error?: string }) {
  const [open, setOpen] = useState(false);
  const big = React.useContext(BigText);
  const cur = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: big ? space.lg : space.md }}>
      <Text style={big ? BIG.label : s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(true)} style={[s.select, big && BIG.input, error ? { borderColor: color.danger } : null]}>
        <Text style={{ flex: 1, color: cur && cur.value ? color.ink : color.muted, fontSize: big ? 22 : 16 }}>{cur?.label || '-'}</Text>
        <Icon name="chev" size={16} tint={color.muted} />
      </Pressable>
      {error ? <Text style={s.err}>{error}</Text> : null}
      <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
        {options.map((o) => <Row key={o.value || '-'} title={o.label || '-'} trailing={o.value === value ? <Icon name="check" size={18} /> : undefined} onPress={() => { onChange(o.value); setOpen(false); }} />)}
      </Sheet>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={{ color: color.muted, textAlign: 'center', padding: space.xl }}>{text}</Text>;
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  barTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: color.ink, textAlign: 'center' },
  circle: { width: 42, height: 42, borderRadius: 21, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center', ...shadow },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.card, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, paddingHorizontal: 16 },
  sdot: { position: 'absolute', top: 8, end: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: color.dot },
  pill: { paddingHorizontal: 16, minHeight: 38, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: color.fill, borderRadius: radius.pill, padding: 3, alignSelf: 'flex-start', gap: 2 },
  segItem: { paddingHorizontal: 14, minHeight: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  bubble: { position: 'absolute', top: 0, backgroundColor: color.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  bubbleText: { color: color.white, fontSize: 12, fontWeight: '700' },
  stat: { flex: 1, minWidth: 140, backgroundColor: color.card, borderRadius: radius.md, padding: space.lg, gap: 4, borderWidth: 1, borderColor: color.cardLine, ...shadow },
  imgFallback: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { fontSize: 14, fontWeight: '600', color: color.ink, marginBottom: 6 },
  select: { minHeight: 48, borderRadius: radius.sm, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  err: { color: color.danger, fontSize: 13, marginTop: 4 },
});
