import { Image } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg from 'react-native-svg';
import { useApp } from '../../app/runtime';
import { getLang, isRTL, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Text } from '../../ui/AppText';
import { brandAcf, mix, onBrandChange } from '../../ui/brand';
import { GradientFill } from '../../ui/GradientFill';
import { parse } from '../../ui/Icon';
import { useReduceMotion } from '../../ui/motion';
import { color } from '../../ui/theme';
import { openTarget } from '../notifications/NotificationsScreen';
import { targetFor } from '../notifications/links';
import {
  ACF_ICONS, acfLetters, acfName, badgeCount, cleanPos, dragClamp, pageFor, placeOf, releasePos, welcomeText,
  type AcfAnswer, type AcfList, type AcfRow, type Bounds, type FabPos,
} from './acf';

const SIZE = 60;
const POS_KEY = 'acf_fab_pos', SEEN_KEY = 'acf_intro';

/** ACF's branding, redrawn when the branding changes (a new picture or name shows at once). */
function useAcfBrand() {
  const [, bump] = useState(0);
  useEffect(() => onBrandChange(() => bump((n) => n + 1)), []);
  return brandAcf();
}

function Glyph({ name, size = 20, tint = color.ink, stroke = 2 }: { name?: string; size?: number; tint?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {parse(ACF_ICONS[name ?? ''] ?? ACF_ICONS.help)}
    </Svg>
  );
}

/** ACF's face: the picture the System Admin chose, or the accent circle with the letters. No badge, no star, no ring. */
export function AcfFace({ size }: { size: number }) {
  const acf = useAcfBrand();
  const name = acfName(acf?.intro);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: color.lime }}>
      {acf?.avatar ? <Image source={{ uri: acf.avatar }} style={{ width: size, height: size }} contentFit="cover" accessibilityIgnoresInvertColors /> : (
        <>
          <GradientFill from={mix(color.lime, '#ffffff', 0.35)} to={color.lime} angle={135} />
          <Text numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: color.onAccent, fontWeight: '800', fontSize: Math.round(size * (name.length <= 3 ? 0.32 : 0.26)) }}>{acfLetters(name)}</Text>
        </>
      )}
    </View>
  );
}

/**
 * The round ACF button that floats over the staff screens. Drag it anywhere: it snaps to the nearest side. Push it past the edge and it tucks
 * away to a thin line (a quiet pulse every 4.2 s); tap the line to open ACF, drag it out to bring the circle back. Its place is kept on this phone.
 */
export function AcfButton({ section, barTop, topBar, hidden }: { section: string; barTop: number; topBar: number; hidden?: boolean }) {
  const app = useApp();
  const reduce = useReduceMotion();
  const win = useWindowDimensions();
  const b: Bounds = useMemo(() => ({ w: SIZE, screenW: win.width, screenH: win.height, minY: topBar, maxY: barTop - 12 - SIZE }), [win.width, win.height, topBar, barTop]);
  const [pos, setPos] = useState<FabPos | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const xy = useState(() => new Animated.ValueXY(placeOf(null, b)))[0];
  const scale = useState(() => new Animated.Value(1))[0];      // 1.06 while dragging
  const face = useState(() => new Animated.Value(1))[0];       // 0 when tucked (only the line shows)
  const pulse = useState(() => new Animated.Value(0))[0];      // the idle ring of the line
  const ping = useState(() => new Animated.Value(0))[0];       // the ring when the line is tapped
  const drag = useRef({ moving: false, x0: 0, y0: 0, until: 0, tuck: false });
  const tucked = !!pos?.tuck;

  useEffect(() => {
    let live = true;
    void app.getPref(POS_KEY).then((v) => {
      if (!live) return;
      const p = cleanPos(v);
      setPos(p); xy.setValue(placeOf(p, b)); face.setValue(p?.tuck ? 0 : 1); setReady(true);
    }, () => { if (live) setReady(true); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read the saved place once
  }, []);
  useEffect(() => { if (ready && !drag.current.moving) xy.setValue(placeOf(pos, b)); }, [b, pos, ready, xy]);

  // the number on the button: today's count from the Home group of the questions
  const { engine, lang } = app;
  useEffect(() => {
    let live = true;
    engine.get<AcfList>(`acf/questions?page=${encodeURIComponent(pageFor(section))}&lang=${lang}`).then((r) => { if (live) setCount(badgeCount(r.data)); }, () => undefined);
    return () => { live = false; };
  }, [engine, lang, section]);

  // the idle pulse of the tucked line: first after 1.2 s, then every 4.2 s (none with Reduce motion)
  useEffect(() => {
    if (!tucked || reduce) { pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }), Animated.delay(2800)]));
    const start = setTimeout(() => loop.start(), 1200);
    return () => { clearTimeout(start); loop.stop(); pulse.setValue(0); };
  }, [tucked, reduce, pulse]);

  const openAcf = useCallback(() => {
    if (Date.now() < drag.current.until) return;   // a tap right after a drag does nothing
    if (tucked) {
      if (reduce) { setOpen(true); return; }
      ping.setValue(0);
      Animated.timing(ping, { toValue: 1, duration: 550, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      setTimeout(() => setOpen(true), 230);        // a ring spreads from the line, then ACF opens
      return;
    }
    setOpen(true);
  }, [tucked, reduce, ping]);

  // the handlers run on touches, never while drawing
  // eslint-disable-next-line react-hooks/refs
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) >= 8,
    onPanResponderGrant: () => {
      const cur = (xy as unknown as { x: { _value: number }; y: { _value: number } });
      drag.current = { ...drag.current, moving: false, x0: cur.x._value, y0: cur.y._value, tuck: tucked };
    },
    onPanResponderMove: (_e, g) => {
      if (!drag.current.moving && Math.abs(g.dx) + Math.abs(g.dy) < 8) return;   // a small wobble is still a tap
      if (!drag.current.moving) {
        drag.current.moving = true;
        Animated.timing(scale, { toValue: 1.06, duration: reduce ? 0 : 120, useNativeDriver: false }).start();
        if (drag.current.tuck) {   // the line grows back into the circle
          if (reduce) face.setValue(1);
          else { face.setValue(0.45); Animated.timing(face, { toValue: 1, duration: 380, easing: Easing.bezier(0.2, 1.25, 0.4, 1), useNativeDriver: false }).start(); }
          setPos((p) => (p ? { ...p, tuck: 0 } : p));
        }
      }
      xy.setValue(dragClamp(drag.current.x0 + g.dx, drag.current.y0 + g.dy, b));
    },
    onPanResponderRelease: (_e, g) => {
      if (!drag.current.moving) { openAcf(); return; }
      // eslint-disable-next-line react-hooks/purity -- runs on release, not while drawing
      drag.current.moving = false; drag.current.until = Date.now() + 350;
      const at = dragClamp(drag.current.x0 + g.dx, drag.current.y0 + g.dy, b);
      const p = releasePos(at.x, at.y, b);
      setPos(p); void app.setPref(POS_KEY, p);
      Animated.timing(scale, { toValue: 1, duration: reduce ? 0 : 120, useNativeDriver: false }).start();
      Animated.timing(face, { toValue: p.tuck ? 0 : 1, duration: reduce ? 0 : 200, useNativeDriver: false }).start();
      Animated.timing(xy, { toValue: placeOf(p, b), duration: reduce ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();   // it slides to the side
    },
    onPanResponderTerminate: () => { drag.current.moving = false; scale.setValue(1); },
  }), [xy, b, scale, face, reduce, tucked, openAcf, app]);

  if (!ready || hidden) return open ? <AcfPanel section={section} onClose={() => setOpen(false)} /> : null;
  // the line sits 7 px from the screen edge, centred on where the button was
  const lineLeft = pos?.side === 'left' ? Math.round(SIZE * 0.62) + 7 : Math.round(SIZE * 0.38) - 12;
  return (
    <>
      <Animated.View testID="acfFab" {...pan.panHandlers} accessible accessibilityRole="button" accessibilityLabel={t('acf_open')} onAccessibilityTap={() => setOpen(true)}
        style={{ position: 'absolute', zIndex: 20, left: 0, top: 0, width: SIZE, height: SIZE, transform: [{ translateX: xy.x }, { translateY: xy.y }, { scale }] }}>
        {tucked ? (
          <View pointerEvents="none" style={{ position: 'absolute', left: lineLeft, top: (SIZE - 46) / 2, width: 5, height: 46, alignItems: 'center', justifyContent: 'center' }}>
            {reduce ? null : <Animated.View style={{ position: 'absolute', width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: color.lime, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.7] }) }] }} />}
            {reduce ? null : <Animated.View style={{ position: 'absolute', width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: color.lime, opacity: ping.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.85, 0] }), transform: [{ scale: ping.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.6] }) }] }} />}
            <View testID="acfLine" style={{ width: 5, height: 46, borderRadius: 3, backgroundColor: 'rgba(17,17,17,0.72)' }} />
          </View>
        ) : null}
        <Animated.View pointerEvents="none" style={{ opacity: face, transform: [{ scale: face }], width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', backgroundColor: color.white,
          shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 6, alignItems: 'center', justifyContent: 'center' }}>
          <AcfFace size={SIZE - 6} />
        </Animated.View>
        {count && !tucked ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: -2, end: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>{count > 99 ? '99+' : String(count)}</Text>
          </View>
        ) : null}
      </Animated.View>
      {open ? <AcfPanel section={section} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The ACF sheet: the welcome card (until Got it), the questions in groups, and an answer with its numbers, rows, a link and more questions. */
export function AcfPanel({ section, onClose }: { section: string; onClose: () => void }) {
  const app = useApp();
  const nav = useNav();
  const acf = useAcfBrand();
  const lang = getLang() === 'ar' ? 'ar' : 'en';
  const name = acfName(acf?.intro);
  const [listRes, setListRes] = useState<{ data: AcfList; stale: boolean; at: number } | null>(null);
  const [answer, setAnswer] = useState<AcfAnswer | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState<boolean | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { engine, getPref, setPref } = app;

  useEffect(() => {
    let live = true;
    void getPref<string>(SEEN_KEY).then((v) => { if (live) setSeen(v === '1'); }, () => { if (live) setSeen(false); });
    engine.get<AcfList>(`acf/questions?page=${encodeURIComponent(pageFor(section))}&lang=${lang}`).then(
      (r) => { if (live) { setListRes({ data: r.data, stale: r.stale, at: r.at }); setBusy(false); } },
      () => { if (live) { setFailed(true); setBusy(false); } });
    return () => { live = false; };
  }, [engine, getPref, section, lang]);

  function ask(key: string) {
    setTrail((tr) => [...tr, key]); setBusy(true); setFailed(false);
    engine.get<AcfAnswer>(`acf/answer/${encodeURIComponent(key)}?lang=${lang}`).then((r) => { setAnswer(r.data); setBusy(false); scroll.current?.scrollTo({ y: 0, animated: false }); }, () => { setFailed(true); setBusy(false); });
  }
  function back() {
    const tr = trail.slice(0, -1); const prev = tr[tr.length - 1];
    if (prev) { setTrail(tr.slice(0, -1)); ask(prev); } else { setTrail([]); setAnswer(null); setFailed(false); }
  }
  function go(url?: string) {
    const target = targetFor(url);
    if (!target) return;
    onClose();
    openTarget(nav, target, app.user?.permissions ?? []);
  }
  const gotIt = () => { setSeen(true); void setPref(SEEN_KEY, '1'); };
  const help = () => { setSeen(false); void setPref(SEEN_KEY, null); setTrail([]); setAnswer(null); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const w = welcomeText(acf?.intro, lang, 'staff');
  const round = 'w-[38px] h-[38px] rounded-full bg-fill items-center justify-center active:opacity-70';
  const rtl = isRTL();

  const welcome = (
    <View testID="acfWelcome" style={{ backgroundColor: '#ffffff', borderRadius: 20, borderWidth: 1, borderColor: '#e5e7e3', padding: 16, gap: 12, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <AcfFace size={46} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{w.hi}</Text>
          <Text style={{ fontSize: 13.5, lineHeight: 19, color: '#44483f' }}>{w.msg}</Text>
        </View>
      </View>
      {w.steps.map((s, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 12, fontWeight: '700', color: color.onAccent }}>{i + 1}</Text></View>
          <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 20, color: color.ink }}>{s}</Text>
        </View>
      ))}
      <Pressable testID="acfGot" accessibilityRole="button" onPress={gotIt} className="h-12 rounded-full items-center justify-center active:opacity-80" style={{ backgroundColor: '#111111' }}>
        <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 16 }}>{t('acf_got')}</Text>
      </Pressable>
    </View>
  );

  const qRow = (key: string, icon: string | undefined, text: string, cnt?: number | string | null) => (
    <Pressable key={key} testID={`acfQ-${key}`} accessibilityRole="button" onPress={() => ask(key)} className="flex-row items-center gap-3 px-3 min-h-[54px] active:bg-fill">
      <View className="w-9 h-9 rounded-xl bg-accent-soft items-center justify-center"><Glyph name={icon} size={19} tint={color.brand} /></View>
      <Text style={{ flex: 1, fontSize: 15.5, color: color.ink }}>{text}</Text>
      {cnt === null || cnt === undefined ? null : (
        <View style={{ minWidth: 26, height: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: Number(cnt) ? color.lime : color.fill }}>
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: Number(cnt) ? color.onAccent : color.muted }}>{String(cnt)}</Text>
        </View>
      )}
      <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Glyph name="chev" size={16} tint={color.muted} /></View>
    </Pressable>
  );

  let body: React.ReactNode;
  if (busy) body = <Text testID="acfWait" style={{ color: color.muted, textAlign: 'center', padding: 24 }}>{t('loading')}</Text>;
  else if (failed) body = <Text testID="acfFail" style={{ color: color.muted, textAlign: 'center', padding: 24 }}>{t('acf_fail')}</Text>;
  else if (answer) {
    body = (
      <View style={{ gap: 12 }}>
        <Pressable testID="acfBack" accessibilityRole="button" onPress={back} className="flex-row items-center gap-1.5 self-start active:opacity-70">
          <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Glyph name="back" size={18} tint={color.brand} /></View>
          <Text style={{ color: color.brand, fontWeight: '600' }}>{t('acf_all')}</Text>
        </Pressable>
        <View style={{ backgroundColor: '#ffffff', borderRadius: 20, borderWidth: 1, borderColor: '#e5e7e3', padding: 16, gap: 10 }}>
          {answer.source ? <Text style={{ fontSize: 12, color: '#9a9d96' }}>{answer.source}{answer.at ? ` · ${answer.at}` : ''}</Text> : null}
          <Text testID="acfTitle" accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{answer.title}</Text>
          {answer.kpis?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {answer.kpis.map((k, i) => (
                <View key={i} style={{ flexGrow: 1, flexBasis: '30%', backgroundColor: color.fill, borderRadius: 14, padding: 10 }}>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: color.ink }}>{String(k.n)}</Text>
                  <Text style={{ fontSize: 12, color: color.muted }}>{k.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {answer.rows?.length ? <View style={{ borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: color.line }}>{answer.rows.map((r, i) => <AnswerRow key={i} r={r} onAsk={ask} onGo={go} />)}</View> : null}
          {answer.empty ? <Text style={{ color: color.muted }}>{answer.empty}</Text> : null}
          {answer.link && targetFor(answer.link.url) ? (
            <Pressable testID="acfLink" accessibilityRole="button" onPress={() => go(answer.link?.url)} className="h-11 rounded-full items-center justify-center active:opacity-80" style={{ backgroundColor: color.lime }}>
              <Text style={{ color: color.onAccent }}>{answer.link.label} ›</Text>
            </Pressable>
          ) : null}
        </View>
        {answer.next?.length ? (
          <>
            <Text style={{ fontSize: 13, fontWeight: '700', color: color.muted }}>{t('acf_next')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {answer.next.map((n) => (
                <Pressable key={n.key} testID={`acfNext-${n.key}`} accessibilityRole="button" onPress={() => ask(n.key)} className="px-3.5 min-h-[36px] rounded-full bg-card border border-line items-center justify-center active:bg-fill">
                  <Text style={{ color: color.ink, fontSize: 14 }}>{n.text}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </View>
    );
  } else {
    const groups = listRes?.data?.groups ?? [];
    body = (
      <View style={{ gap: 8 }}>
        {seen === false ? welcome : null}
        {listRes?.stale && listRes.at ? <Text style={{ fontSize: 12.5, color: color.muted }}>{t('acf_offline', { t: new Date(listRes.at).toLocaleTimeString(lang === 'ar' ? 'ar' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) })}</Text> : null}
        {!groups.length ? <Text testID="acfNone" style={{ color: color.muted, textAlign: 'center', padding: 24 }}>{t('acf_none')}</Text> : groups.map((g) => (
          <View key={g.group} style={{ gap: 6, marginBottom: 6 }}>
            <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: '700', color: color.muted, marginTop: 4 }}>{g.here ? `${t('acf_here')} · ` : ''}{g.label}</Text>
            <View style={{ backgroundColor: '#ffffff', borderRadius: 20, borderWidth: 1, borderColor: '#e5e7e3', overflow: 'hidden' }}>{g.items.map((i) => qRow(i.key, i.icon, i.text, i.count))}</View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, minHeight: 60, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose} accessibilityRole="none" accessibilityElementsHidden importantForAccessibility="no" />
      <SafeAreaView edges={['bottom']} testID="acfPanel" accessibilityViewIsModal style={{ maxHeight: '88%', backgroundColor: '#f6f7f4', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', direction: lang === 'ar' ? 'rtl' : 'ltr' } as object}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#ecedea' }}>
          <AcfFace size={40} />
          <View style={{ flex: 1 }}>
            <Text testID="acfName" numberOfLines={1} style={{ fontSize: 17, fontWeight: '800', color: color.ink }}>{name}</Text>
            <Text numberOfLines={1} style={{ fontSize: 12.5, color: color.muted }}>{t('acf_sub')}</Text>
          </View>
          <Pressable testID="acfHelp" accessibilityRole="button" accessibilityLabel={t('acf_guide')} onPress={help} className={round}><Glyph name="help" size={20} /></Pressable>
          <Pressable testID="acfClose" accessibilityRole="button" accessibilityLabel={t('acf_close')} onPress={onClose} className={round}><Glyph name="x" size={20} /></Pressable>
        </View>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">{body}</ScrollView>
        <Text testID="acfFoot" style={{ fontSize: 12, color: '#9a9d96', textAlign: 'center', paddingVertical: 10 }}>{t('acf_foot')}</Text>
      </SafeAreaView>
    </Modal>
  );
}

function AnswerRow({ r, onAsk, onGo }: { r: AcfRow; onAsk: (key: string) => void; onGo: (url?: string) => void }) {
  const tap = r.ask ? () => onAsk(r.ask as string) : r.url && targetFor(r.url) ? () => onGo(r.url) : undefined;
  const tone = /bad|red|late|danger/.test(r.tone ?? '') ? color.danger : /ok|good|green|done/.test(r.tone ?? '') ? color.brand : /warn|wait|amber/.test(r.tone ?? '') ? '#b45309' : color.ink;
  return (
    <Pressable disabled={!tap} onPress={tap} accessibilityRole={tap ? 'button' : 'text'} className="flex-row items-center gap-3 px-3 py-2.5 active:bg-fill">
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontWeight: '700', color: color.brand }}>{(r.av ?? r.title ?? '?').toString().slice(0, 2)}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '600', color: color.ink }}>{r.title}</Text>
        {r.sub ? <Text style={{ fontSize: 13, color: color.muted }}>{r.sub}</Text> : null}
      </View>
      {r.value !== undefined && r.value !== null && r.value !== '' ? <Text style={{ fontWeight: '700', color: tone }}>{String(r.value)}</Text> : null}
    </Pressable>
  );
}
