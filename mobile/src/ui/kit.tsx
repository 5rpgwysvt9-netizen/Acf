import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput } from './AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t, isRTL } from '../i18n';
import { BrandLogo } from './BrandLogo';
import { mix } from './brand';
import { useDesign } from './design';
import { GradientFill } from './GradientFill';
import { Icon } from './Icon';
import { color, onAccentWeight, radius, shadow, space, cardSkin } from './theme';

const arabic = () => isRTL();

/**
 * Big text for forms a person fills in for the foundation (the web's UPDATE-125 add-orphan form and report): questions at 17 pt,
 * answer boxes 61 pt tall with 22 pt text, buttons 59 pt. Wrap the form in <BigText.Provider value>.
 */
export const BigText = React.createContext(false);
export const BIG = {
  label: { fontSize: 17, fontWeight: '600' as const, color: color.ink, marginBottom: 8 },
  input: { minHeight: 61, fontSize: 22, paddingHorizontal: 18, borderRadius: 18 },
};

export function Screen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <SafeAreaView style={[s.screen, { backgroundColor: color.bg }, style]} edges={['top', 'left', 'right']}>{children}</SafeAreaView>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, cardSkin(), style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={[s.h1, arabic() && { letterSpacing: 0 }]}>{children}</Text>;
}
export function Body({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[s.body, muted && { color: color.muted }, style]}>{children}</Text>;
}

type BtnKind = 'main' | 'ghost' | 'danger';
export function Button({ title, onPress, kind = 'main', busy, disabled, testID }: { title: string; onPress: () => void; kind?: BtnKind; busy?: boolean; disabled?: boolean; testID?: string }) {
  const big = React.useContext(BigText);
  const beta = useDesign() === 'beta';
  const bg = kind === 'main' ? color.lime : kind === 'danger' ? color.danger : color.card;
  const fg = kind === 'danger' ? color.white : kind === 'main' ? color.onAccent : color.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [s.btn, big && { minHeight: 59, borderRadius: 16 }, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, kind === 'ghost' && s.btnGhost]}>
      {beta && kind === 'main' ? <GradientFill from={mix(color.lime, '#ffffff', 0.35)} to={color.lime} angle={135} radius={24} /> : null}
      {busy ? <ActivityIndicator color={fg} /> : <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.btnText, big && { fontSize: 18 }, { color: fg }, kind === 'main' && { fontWeight: onAccentWeight }]}>{title}</Text>}
    </Pressable>
  );
}

export function CircleButton({ icon, onPress, label, dot, badge, testID }: { icon: string; onPress: () => void; label: string; dot?: boolean; badge?: number; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.circle}>
      <Icon name={icon} size={20} />
      {dot && !badge ? <View style={s.dot} /> : null}
      {badge ? <CountBadge n={badge} /> : null}
    </Pressable>
  );
}

/** The form's header (the web's wz-brand): the foundation's round logo and its name. */
export function FormHead() {
  return (
    <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 4 }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, overflow: 'hidden', backgroundColor: color.white, borderWidth: 1, borderColor: color.line }}>
        <BrandLogo size={52} />
      </View>
      <Text style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.ink }}>{t('brand')}</Text>
    </View>
  );
}

/** Red count pill (99+ above 99), as the PWA's .nbadge. */
export function CountBadge({ n, style }: { n: number; style?: StyleProp<ViewStyle> }) {
  if (!n) return null;
  return <View style={[s.badge, style]}><Text style={s.badgeText}>{n > 99 ? '99+' : String(n)}</Text></View>;
}

export function Field({ label, error, ...rest }: { label: string; error?: string } & TextInputProps) {
  const big = React.useContext(BigText);
  return (
    <View style={{ marginBottom: big ? space.lg : space.md }}>
      <Text style={big ? BIG.label : s.label}>{label}</Text>
      <TextInput {...rest} accessibilityLabel={label} placeholderTextColor={color.muted}
        style={[s.input, big && BIG.input, big && rest.multiline && { minHeight: 128, paddingTop: 14, textAlignVertical: 'top' }, { textAlign: isRTL() ? 'right' : 'left' }, error ? { borderColor: color.danger } : null]} />
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

export function PasswordField({ label, error, ...rest }: { label: string; error?: string } & TextInputProps) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={s.label}>{label}</Text>
      <View>
        <TextInput {...rest} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label}
          style={[s.input, { paddingEnd: 48, textAlign: isRTL() ? 'right' : 'left' }, error ? { borderColor: color.danger } : null]} />
        <Pressable accessibilityRole="button" accessibilityLabel={show ? t('pw_hide') : t('pw_show')} onPress={() => setShow((v) => !v)} style={s.eye}>
          <Icon name={show ? 'eye-off' : 'eye'} size={20} tint={color.muted} />
        </Pressable>
      </View>
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

export function Chip({ text, kind = 'default', icon, onPress, testID }: { text: string; kind?: 'default' | 'bad' | 'off' | 'wait' | 'ok'; icon?: string; onPress?: () => void; testID?: string }) {
  const bg = kind === 'off' ? color.ink : kind === 'bad' ? '#fde8e8' : kind === 'ok' ? color.accentSoft : color.fill;
  const fg = kind === 'off' ? color.white : kind === 'bad' ? color.badText : color.ink;
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'} style={[s.chip, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={14} tint={fg} /> : null}
      <Text style={[s.chipText, { color: fg }]}>{text}</Text>
    </Pressable>
  );
}

export function Banner({ text, kind = 'info' }: { text: string; kind?: 'info' | 'bad' }) {
  return (
    <View accessibilityRole="alert" style={[s.banner, { backgroundColor: kind === 'bad' ? '#fde8e8' : color.accentSoft }]}>
      <Text style={[s.bannerText, kind === 'bad' && { color: color.badText }]}>{text}</Text>
    </View>
  );
}

export function Avatar({ name, size = 40, neutral }: { name?: string; size?: number; neutral?: boolean }) {
  const ch = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: neutral ? '#efefef' : color.lime, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: neutral ? color.ink : color.onAccent, fontWeight: '700', fontSize: size * 0.42 }}>{ch}</Text>
    </View>
  );
}

/**
 * A list row, as in Apple's lists: an optional picture or icon at the leading end, a short title, a secondary line, and at the trailing end either a
 * checkmark (`selected`, for choosing options), your own control (`trailing`), or a disclosure chevron when the row opens something.
 * At least 52 points tall; the row highlights while it is pressed.
 */
export function Row({ title, subtitle, onPress, icon, left, trailing, selected, testID }: { title: string; subtitle?: string; onPress?: () => void; icon?: string; left?: React.ReactNode; trailing?: React.ReactNode; selected?: boolean; testID?: string }) {
  const choosing = selected !== undefined;
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole={choosing ? 'checkbox' : onPress ? 'button' : undefined} accessibilityState={choosing ? { checked: !!selected } : undefined}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: color.fill }]}>
      {left ?? (icon ? <Icon name={icon} size={20} /> : null)}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={s.rowTitle}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} style={s.rowSub}>{subtitle}</Text> : null}
      </View>
      {trailing}
      {choosing ? (selected ? <Icon name="check" size={22} tint={color.brand} /> : null) : onPress ? <View style={{ transform: [{ scaleX: isRTL() ? -1 : 1 }] }}><Icon name="chev" size={18} tint={color.muted} /></View> : null}
    </Pressable>
  );
}

/** A grouped list: rows in one rounded container, with a thin line between them, an optional header above and a footnote below (Apple's "grouped" list style). */
export function Group({ children, header, footer, style }: { children: React.ReactNode; header?: string; footer?: string; style?: StyleProp<ViewStyle> }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (items.length === 0) return null;
  return (
    <View style={[{ gap: 6 }, style]}>
      {header ? <Text accessibilityRole="header" style={s.groupHead}>{header}</Text> : null}
      <View style={s.group}>
        {items.map((c, i) => <React.Fragment key={i}>{i > 0 ? <View style={s.sep} /> : null}{c}</React.Fragment>)}
      </View>
      {footer ? <Text style={s.groupFoot}>{footer}</Text> : null}
    </View>
  );
}

/** Bottom sheet with a grab handle and a title. */
/**
 * A sheet that slides up from the bottom (Apple's sheet): a grabber, a Cancel button at the leading end and the title in the middle.
 * Close it with Cancel, by tapping the dimmed area, by pulling the top of the sheet down, or with the phone's Back. One sheet at a time.
 */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const pull = React.useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_e, g) => { if (g.dy > 70 || g.vy > 0.8) onClose(); },
  }), [onClose]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* the sheet moves up with the keyboard (iPhone), and its content scrolls when the keyboard leaves less room, so no field or button is hidden */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={s.scrim} onPress={onClose} accessibilityRole="none" accessibilityElementsHidden importantForAccessibility="no" />
        <SafeAreaView edges={['bottom']} style={[s.sheet, useDesign() === 'beta' && { borderTopLeftRadius: 30, borderTopRightRadius: 30 }]}>
          <View {...pull.panHandlers} style={{ paddingBottom: space.sm }}>
            <View style={s.handle} />
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
              <Pressable testID="sheetCancel" accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} hitSlop={8} style={{ minWidth: 72, minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ fontSize: 17, color: color.brand }}>{t('cancel')}</Text>
              </Pressable>
              <Text accessibilityRole="header" numberOfLines={1} style={s.sheetTitle}>{title}</Text>
              <View style={{ minWidth: 72 }} />
            </View>
          </View>
          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg },
  h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5, color: color.ink, marginBottom: space.sm },
  body: { fontSize: 16, lineHeight: 24, color: color.text },
  btn: { minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, overflow: 'hidden' },
  btnGhost: { borderWidth: 1, borderColor: color.line },
  btnText: { fontSize: 16, fontWeight: '700' },
  circle: { width: 42, height: 42, borderRadius: 21, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center', ...shadow },
  dot: { position: 'absolute', top: 8, end: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: color.dot },
  badge: { position: 'absolute', top: -2, end: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: color.dot, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: color.white, fontSize: 11, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '600', color: color.ink, marginBottom: 6 },
  input: { minHeight: 48, borderRadius: radius.sm, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: 14, fontSize: 16, color: color.ink },
  err: { color: color.danger, fontSize: 13, marginTop: 4 },
  eye: { position: 'absolute', end: 6, top: 0, bottom: 0, width: 40, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 32, borderRadius: radius.pill },
  chipText: { fontSize: 13, fontWeight: '600' },
  banner: { borderRadius: radius.sm, paddingVertical: 10, paddingHorizontal: 14 },
  bannerText: { fontSize: 14, color: color.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  group: { backgroundColor: color.card, borderRadius: 22, paddingHorizontal: space.lg, overflow: 'hidden', borderWidth: 1, borderColor: color.line },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.15)' },
  groupHead: { fontSize: 13, fontWeight: '600', color: color.muted, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: space.lg },
  groupFoot: { fontSize: 13, color: color.muted, paddingHorizontal: space.lg },
  rowTitle: { fontSize: 16, fontWeight: '600', color: color.ink },
  rowSub: { fontSize: 14, color: color.muted, marginTop: 2 },
  scrim: { flex: 1, minHeight: 40, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: color.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg, maxHeight: '85%', flexShrink: 1 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: color.line, marginBottom: space.md },
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: color.ink, textAlign: 'center' },
});
