import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Text } from './AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, AlertText } from '../components/ui/alert';
import { Avatar as GAvatar } from '../components/ui/avatar';
import { Button as GButton, ButtonSpinner, ButtonText } from '../components/ui/button';
import { Card as GCard } from '../components/ui/card';
import { FormControl, FormControlError, FormControlErrorText, FormControlLabel, FormControlLabelText } from '../components/ui/form-control';
import { Heading } from '../components/ui/heading';
import { HStack } from '../components/ui/hstack';
import { Input, InputField, InputSlot } from '../components/ui/input';
import { Switch as GSwitch } from '../components/ui/switch';
import { VStack } from '../components/ui/vstack';
import { t, isRTL } from '../i18n';
import { BrandLogo } from './BrandLogo';
import { mix } from './brand';
import { useDesign } from './design';
import { GradientFill } from './GradientFill';
import { Icon } from './Icon';
import { color, onAccentWeight, space, cardSkin } from './theme';

/**
 * The app's building blocks, drawn with Gluestack UI (v3, NativeWind classes). The accent colours come from Branding at run time through the
 * Tailwind variables set in GluestackUIProvider (bg-accent, text-on-accent, …), so a new accent still repaints every screen.
 */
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
  return <SafeAreaView style={[{ flex: 1, backgroundColor: color.bg }, style]} edges={['top', 'left', 'right']}>{children}</SafeAreaView>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <GCard className="rounded-3xl bg-card p-5" style={[cardSkin(), style]}>{children}</GCard>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Heading className="text-ink text-[26px] leading-[32px] mb-2" style={arabic() ? { letterSpacing: 0 } : { letterSpacing: -0.5 }}>{children}</Heading>;
}
export function Body({ children, muted, style }: { children: React.ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[{ fontSize: 16, lineHeight: 24, color: muted ? color.muted : color.text }, style]}>{children}</Text>;
}

type BtnKind = 'main' | 'ghost' | 'danger';
const BTN: Record<BtnKind, string> = { main: '', ghost: 'border border-line', danger: '' };
export function Button({ title, onPress, kind = 'main', busy, disabled, testID }: { title: string; onPress: () => void; kind?: BtnKind; busy?: boolean; disabled?: boolean; testID?: string }) {
  const big = React.useContext(BigText);
  const beta = useDesign() === 'beta';
  const fg = kind === 'danger' ? color.white : kind === 'main' ? color.onAccent : color.ink;
  const bg = kind === 'main' ? color.lime : kind === 'danger' ? color.danger : color.card;   // straight from Branding, so a new accent shows at once
  return (
    <GButton testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }} onPress={onPress} isDisabled={disabled || busy}
      className={`${BTN[kind]} rounded-full px-6 overflow-hidden data-[active=true]:opacity-85 ${big ? 'h-[59px] rounded-2xl' : 'h-12'}`} style={{ backgroundColor: bg, opacity: disabled ? 0.5 : undefined }}>
      {beta && kind === 'main' ? <GradientFill from={mix(color.lime, '#ffffff', 0.35)} to={color.lime} angle={135} /> : null}
      {busy ? <ButtonSpinner color={fg} /> : (
        <ButtonText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
          style={{ color: fg, fontSize: big ? 18 : 16, fontWeight: kind === 'main' ? onAccentWeight : '700' }}>{title}</ButtonText>
      )}
    </GButton>
  );
}

export function CircleButton({ icon, onPress, label, dot, badge, testID }: { icon: string; onPress: () => void; label: string; dot?: boolean; badge?: number; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      className="w-[42px] h-[42px] rounded-full bg-card border border-line items-center justify-center shadow-soft-1 active:bg-fill">
      <Icon name={icon} size={20} />
      {dot && !badge ? <View className="absolute top-2 end-[9px] w-[9px] h-[9px] rounded-full" style={{ backgroundColor: color.dot }} /> : null}
      {badge ? <CountBadge n={badge} /> : null}
    </Pressable>
  );
}

/** The app's on/off switch (Gluestack): the accent when on, light grey when off, a white knob. */
export function Toggle({ value, onValueChange, testID, accessibilityLabel, disabled }: { value: boolean; onValueChange: (v: boolean) => void; testID?: string; accessibilityLabel?: string; disabled?: boolean }) {
  return (
    <GSwitch testID={testID} accessibilityLabel={accessibilityLabel} value={value} onValueChange={onValueChange} disabled={disabled} size="md"
      trackColor={{ true: color.lime, false: '#e2e2e2' }} thumbColor="#ffffff" ios_backgroundColor="#e2e2e2" {...({ activeThumbColor: '#ffffff' } as object)} />
  );
}

/** A round button with one icon (back, close, camera…): a soft grey circle that darkens while pressed. */
export function IconButton({ icon, onPress, label, testID, size = 42, tint, disabled, children }: { icon: string; onPress?: () => void; label: string; testID?: string; size?: number; tint?: string; disabled?: boolean; children?: React.ReactNode }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} hitSlop={4}
      className="rounded-full bg-fill items-center justify-center active:opacity-70" style={{ width: size, height: size, opacity: disabled ? 0.45 : 1 }}>
      <Icon name={icon} size={Math.round(size * 0.47)} tint={tint} />
      {children}
    </Pressable>
  );
}

/** The form's header (the web's wz-brand): the foundation's round logo and its name. */
export function FormHead() {
  return (
    <HStack accessibilityRole="header" className="items-center gap-3 pb-1">
      <View className="w-[54px] h-[54px] rounded-full overflow-hidden bg-white border border-line"><BrandLogo size={52} /></View>
      <Text style={{ flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.ink }}>{t('brand')}</Text>
    </HStack>
  );
}

/** Red count pill (99+ above 99), as the PWA's .nbadge. */
export function CountBadge({ n, style }: { n: number; style?: StyleProp<ViewStyle> }) {
  if (!n) return null;
  return (
    <View className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] rounded-full px-1 items-center justify-center" style={[{ backgroundColor: color.dot }, style]}>
      <Text style={{ color: color.white, fontSize: 11, fontWeight: '700' }}>{n > 99 ? '99+' : String(n)}</Text>
    </View>
  );
}

/** The look of every answer box: a soft grey box that turns white with an accent edge while you type in it. */
const BOX = 'rounded-2xl bg-fill border-2 border-transparent data-[focus=true]:border-accent data-[focus=true]:bg-card data-[hover=true]:border-transparent';
const BOX_BAD = 'rounded-2xl bg-bad-bg border-2 border-danger';

export function Field({ label, error, ...rest }: { label: string; error?: string } & TextInputProps) {
  const big = React.useContext(BigText);
  const multi = !!rest.multiline;
  return (
    <FormControl isInvalid={!!error} className={big ? 'mb-4' : 'mb-3'}>
      <FormControlLabel className="mb-1.5"><FormControlLabelText style={big ? BIG.label : { fontSize: 14, fontWeight: '600', color: color.ink }}>{label}</FormControlLabelText></FormControlLabel>
      <Input className={`${error ? BOX_BAD : BOX} ${multi ? 'h-auto' : big ? 'h-[61px]' : 'h-12'}`} style={big ? { borderRadius: 18 } : undefined}>
        <InputField {...rest} accessibilityLabel={label} placeholderTextColor={color.muted}
          style={[{ fontSize: big ? 22 : 16, color: color.ink, paddingHorizontal: big ? 18 : 14, textAlign: isRTL() ? 'right' : 'left' }, multi && { minHeight: big ? 128 : 96, paddingTop: 12, textAlignVertical: 'top' }]} />
      </Input>
      {error ? <FormControlError><FormControlErrorText style={{ color: color.danger, fontSize: 13, marginTop: 4 }}>{error}</FormControlErrorText></FormControlError> : null}
    </FormControl>
  );
}

export function PasswordField({ label, error, ...rest }: { label: string; error?: string } & TextInputProps) {
  const [show, setShow] = useState(false);
  return (
    <FormControl isInvalid={!!error} className="mb-3">
      <FormControlLabel className="mb-1.5"><FormControlLabelText style={{ fontSize: 14, fontWeight: '600', color: color.ink }}>{label}</FormControlLabelText></FormControlLabel>
      <Input className={`${error ? BOX_BAD : BOX} h-12`}>
        <InputField {...rest} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label}
          style={{ fontSize: 16, color: color.ink, paddingHorizontal: 14, textAlign: isRTL() ? 'right' : 'left' }} />
        <InputSlot className="pe-3">
          <Pressable accessibilityRole="button" accessibilityLabel={show ? t('pw_hide') : t('pw_show')} onPress={() => setShow((v) => !v)} hitSlop={8} className="w-9 h-10 items-center justify-center">
            <Icon name={show ? 'eye-off' : 'eye'} size={20} tint={color.muted} />
          </Pressable>
        </InputSlot>
      </Input>
      {error ? <FormControlError><FormControlErrorText style={{ color: color.danger, fontSize: 13, marginTop: 4 }}>{error}</FormControlErrorText></FormControlError> : null}
    </FormControl>
  );
}

const CHIP = { default: 'bg-fill', bad: 'bg-bad-bg', off: 'bg-ink', wait: 'bg-fill', ok: 'bg-accent-soft' } as const;
export function Chip({ text, kind = 'default', icon, onPress, testID }: { text: string; kind?: 'default' | 'bad' | 'off' | 'wait' | 'ok'; icon?: string; onPress?: () => void; testID?: string }) {
  const fg = kind === 'off' ? color.white : kind === 'bad' ? color.badText : color.ink;
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'}
      className={`flex-row items-center gap-1.5 px-3 min-h-[30px] rounded-full ${CHIP[kind]} active:opacity-80`}>
      {icon ? <Icon name={icon} size={14} tint={fg} /> : null}
      <Text style={{ fontSize: 13, fontWeight: '600', color: fg }}>{text}</Text>
    </Pressable>
  );
}

export function Banner({ text, kind = 'info' }: { text: string; kind?: 'info' | 'bad' }) {
  const bad = kind === 'bad';
  return (
    <Alert accessibilityRole="alert" className={`rounded-2xl px-4 py-3 gap-2.5 items-start ${bad ? 'bg-bad-bg' : 'bg-accent-soft'}`}>
      <Icon name={bad ? 'alert' : 'info'} size={18} tint={bad ? color.badText : color.brand} />
      <AlertText style={{ flex: 1, fontSize: 14, lineHeight: 20, color: bad ? color.badText : color.ink }}>{text}</AlertText>
    </Alert>
  );
}

export function Avatar({ name, size = 40, neutral }: { name?: string; size?: number; neutral?: boolean }) {
  const ch = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <GAvatar className={neutral ? 'bg-fill' : 'bg-accent'} style={{ width: size, height: size, borderRadius: size / 2 }}>
      <Text style={{ color: neutral ? color.ink : color.onAccent, fontWeight: '700', fontSize: size * 0.42 }}>{ch}</Text>
    </GAvatar>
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
      className="flex-row items-center gap-3 py-2.5 min-h-[56px] rounded-xl active:bg-fill">
      {left ?? (icon ? <View className="w-9 h-9 rounded-xl bg-fill items-center justify-center"><Icon name={icon} size={19} /></View> : null)}
      <VStack className="flex-1">
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: color.ink }}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} style={{ fontSize: 14, color: color.muted, marginTop: 2 }}>{subtitle}</Text> : null}
      </VStack>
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
    <VStack className="gap-1.5" style={style}>
      {header ? <Text accessibilityRole="header" style={s.groupHead}>{header}</Text> : null}
      <View className="bg-card rounded-3xl px-4 overflow-hidden border border-line">
        {items.map((c, i) => <React.Fragment key={i}>{i > 0 ? <View style={s.sep} /> : null}{c}</React.Fragment>)}
      </View>
      {footer ? <Text style={s.groupFoot}>{footer}</Text> : null}
    </VStack>
  );
}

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
        <SafeAreaView edges={['bottom']} style={s.sheet}>
          <View {...pull.panHandlers} style={{ paddingBottom: space.sm }}>
            <View className="self-center w-10 h-[5px] rounded-full bg-black/15 mb-3" />
            <HStack className="items-center min-h-[44px]">
              <Pressable testID="sheetCancel" accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} hitSlop={8} style={{ minWidth: 72, minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ fontSize: 17, color: color.brand }}>{t('cancel')}</Text>
              </Pressable>
              <Text accessibilityRole="header" numberOfLines={1} style={s.sheetTitle}>{title}</Text>
              <View style={{ minWidth: 72 }} />
            </HStack>
          </View>
          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.12)' },
  groupHead: { fontSize: 13, fontWeight: '600', color: color.muted, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: space.lg },
  groupFoot: { fontSize: 13, color: color.muted, paddingHorizontal: space.lg },
  scrim: { flex: 1, minHeight: 40, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: color.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: space.lg, paddingTop: 10, maxHeight: '85%', flexShrink: 1 },
  sheetTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: color.ink, textAlign: 'center' },
});
