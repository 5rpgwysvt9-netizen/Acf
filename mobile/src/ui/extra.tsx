import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TextInput } from './AppText';
import { useApp } from '../app/runtime';
import { isRTL, t } from '../i18n';
import { useDesign } from './design';
import { Icon } from './Icon';
import { Banner, Row, Sheet, BIG, BigText } from './kit';
import { niceTop } from './chartMath';
import { color, radius, shadow, space, cardSkin } from './theme';
import { useReduceMotion } from './motion';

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

/** The web's page tabs: an icon and a label each, the open one bold with an underline in the ink colour. Scrolls sideways when they do not fit. */
export function UnderTabs({ items, value, onChange }: { items: { k: string; label: string; icon: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.line }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ gap: 18, paddingHorizontal: space.sm }}>
        {items.map((x) => {
          const on = x.k === value;
          return (
            <Pressable key={x.k} testID={`tab-${x.k}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(x.k)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderBottomWidth: 2, borderBottomColor: on ? color.ink : 'transparent', marginBottom: -1 }}>
              <Icon name={x.icon} size={20} tint={on ? color.ink : color.muted} />
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: on ? '700' : '600', color: on ? color.ink : color.muted }}>{x.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** The web's breadcrumb bar: a round back button, a home icon, the places above this page, and this page in bold. */
export function Crumbs({ here, trail, onBack, onHome }: { here: string; trail: { label: string; onPress: () => void }[]; onBack: () => void; onHome: () => void }) {
  const chev = <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="chev" size={14} tint={color.muted} /></View>;
  return (
    <View style={s.bar}>
      <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t('back')} onPress={onBack} style={s.circle}>
        <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="back" size={20} /></View>
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
        <Pressable testID="crumbHome" accessibilityRole="button" accessibilityLabel={t('n_home')} onPress={onHome} hitSlop={8}><Icon name="home" size={19} tint={color.muted} /></Pressable>
        {trail.map((x) => (
          <React.Fragment key={x.label}>{chev}<Pressable accessibilityRole="button" onPress={x.onPress} hitSlop={8} style={{ flexShrink: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontSize: 15, color: color.muted, maxWidth: 110 }}>{x.label}</Text></Pressable></React.Fragment>
        ))}
        {chev}
        <Text numberOfLines={1} accessibilityRole="header" style={{ fontSize: 15, fontWeight: '700', color: color.ink, flexShrink: 0 }}>{here}</Text>
      </View>
    </View>
  );
}

/** "Rows per page 10", "1 - 10 of 26" and the page numbers with arrows (the web's table footer). Tap the rows box to change the page size. */
export function Pager({ page, pages, size, total, sizes = [10, 25, 50], onPage, onSize }: { page: number; pages: number; size: number; total: number; sizes?: number[]; onPage: (p: number) => void; onSize: (n: number) => void }) {
  const from = total ? page * size + 1 : 0, to = Math.min(total, (page + 1) * size);
  const nums = Array.from({ length: pages }, (_x, i) => i).filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1);
  const flip = { transform: [{ scaleX: isRTL() ? -1 : 1 }] };
  return (
    <View style={{ gap: space.md, paddingVertical: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: color.ink }}>{t('rows_per_page')}</Text>
        <Pressable testID="pageSize" accessibilityRole="button" accessibilityLabel={`${t('rows_per_page')}: ${size}`} onPress={() => onSize(sizes[(sizes.indexOf(size) + 1) % sizes.length])}
          style={{ minWidth: 56, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18, fontWeight: '600', color: color.ink }}>{size}</Text></Pressable>
        <Text style={{ flex: 1, textAlign: 'right', color: color.muted }}>{t('range_of', { a: from, b: to, n: total })}</Text>
      </View>
      {pages > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Pressable testID="pagePrev" accessibilityRole="button" accessibilityLabel={t('back')} disabled={page === 0} onPress={() => onPage(page - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: page === 0 ? 0.3 : 1 }}><View style={[{ transform: [{ rotate: '180deg' }] }, isRTL() && { transform: [{ rotate: '0deg' }] }]}><Icon name="chev" size={18} /></View></Pressable>
          {nums.map((i, k) => (
            <React.Fragment key={i}>
              {k > 0 && i - nums[k - 1] > 1 ? <Text style={{ color: color.muted }}>…</Text> : null}
              <Pressable testID={`page-${i + 1}`} accessibilityRole="button" accessibilityState={{ selected: i === page }} onPress={() => onPage(i)} style={{ minWidth: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: i === page ? color.fill : 'transparent' }}>
                <Text style={{ fontSize: 17, fontWeight: i === page ? '700' : '500', color: color.ink }}>{i + 1}</Text>
              </Pressable>
            </React.Fragment>
          ))}
          <Pressable testID="pageNext" accessibilityRole="button" accessibilityLabel={t('wz_next')} disabled={page >= pages - 1} onPress={() => onPage(page + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: page >= pages - 1 ? 0.3 : 1 }}><View style={flip}><Icon name="chev" size={18} /></View></Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function SearchBar({ value, onChange, placeholder, onSort, active }: { value: string; onChange: (v: string) => void; placeholder: string; onSort?: () => void; active?: boolean }) {
  const beta = useDesign() === 'beta';
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <View style={[s.search, beta && { backgroundColor: color.white, borderColor: focus ? 'rgba(17,24,39,0.38)' : color.line }]}>
        <Icon name="search" size={18} tint={color.muted} />
        <TextInput testID="search" value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={color.muted} accessibilityLabel={placeholder} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          autoCorrect={false} autoCapitalize="none" style={{ flex: 1, minHeight: 46, color: color.ink, fontSize: 16, textAlign: isRTL() ? 'right' : 'left', borderWidth: 0, backgroundColor: 'transparent', outlineWidth: 0 } as object} />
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
      style={[s.stat, cardSkin(), tone === 'warn' && { backgroundColor: color.accentSoft }]}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: color.ink }}>{value}</Text>
      <Text style={{ fontSize: 13, color: color.muted }} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

/**
 * Loading (UPDATE-44): grey skeleton shapes that shimmer, in the shape of a list of cards.
 * With Reduce motion they stay still. Screen readers hear "Loading…".
 */
export function Loading({ text, rows = 4 }: { text?: string; rows?: number }) {
  const reduce = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);
  const opacity = reduce ? 0.8 : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });
  const bar = (w: string | number, h = 12) => <View style={{ width: w as any, height: h, borderRadius: h / 2, backgroundColor: color.soft }} />;
  return (
    <View testID="skeleton" accessible accessibilityRole="progressbar" accessibilityLabel={text || t('loading')} style={{ paddingVertical: space.md, gap: space.md }}>
      <Animated.View style={{ opacity, gap: space.md }}>
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 18, backgroundColor: color.card, borderWidth: 1, borderColor: color.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color.soft }} />
            <View style={{ flex: 1, gap: 8 }}>{bar(i % 2 ? '55%' : '70%', 14)}{bar(i % 2 ? '35%' : '45%', 10)}</View>
          </View>
        ))}
      </Animated.View>
      {text ? <Text style={{ color: color.muted, textAlign: 'center' }}>{text}</Text> : null}
    </View>
  );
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
export function SelectField({ label, value, options, onChange, error, hideLabel }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; error?: string; hideLabel?: boolean }) {
  const [open, setOpen] = useState(false);
  const big = React.useContext(BigText);
  const cur = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: big ? space.lg : space.md }}>
      {hideLabel ? null : <Text style={big ? BIG.label : s.label}>{label}</Text>}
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
  stat: { flex: 1, minWidth: 140, backgroundColor: color.card, borderRadius: radius.md, padding: space.lg, gap: 4 },
  imgFallback: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { fontSize: 14, fontWeight: '600', color: color.ink, marginBottom: 6 },
  select: { minHeight: 48, borderRadius: radius.sm, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  err: { color: color.danger, fontSize: 13, marginTop: 4 },
});
