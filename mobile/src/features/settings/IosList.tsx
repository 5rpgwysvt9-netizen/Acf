import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { isRTL } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { useDesign } from '../../ui/design';
import { color, space } from '../../ui/theme';

/**
 * The grouped list of the website's Settings page: white rounded groups, rows with a dark icon, the label, a value at the end and a chevron when the row opens
 * something (or a switch); thin lines between rows that start after the icon.
 */
export function IGroup({ children, note, title }: { children: React.ReactNode; note?: string; title?: string }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  if (!rows.length) return null;
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text accessibilityRole="header" style={s.head}>{title}</Text> : null}
      <View style={s.group}>{rows.map((r, i) => (React.isValidElement(r) ? React.cloneElement(r as React.ReactElement<{ top?: boolean }>, { top: i > 0 }) : r))}</View>
      {note ? <Text style={s.note}>{note}</Text> : null}
    </View>
  );
}

export interface IRowProps {
  label: string; icon?: string; value?: string; onPress?: () => void; chevron?: boolean; toggle?: { on: boolean; set: (v: boolean) => void };
  danger?: boolean; busy?: boolean; testID?: string; top?: boolean;
}

export function IRow({ label, icon, value, onPress, chevron, toggle, danger, busy, testID, top }: IRowProps) {
  const rtl = isRTL();
  const beta = useDesign() === 'beta';
  const act = toggle ? () => toggle.set(!toggle.on) : onPress;
  return (
    <Pressable testID={testID} disabled={!act || busy} onPress={act} accessibilityRole={toggle ? 'switch' : act ? 'button' : undefined}
      accessibilityState={toggle ? { checked: toggle.on } : { busy: !!busy }} accessibilityLabel={value && !toggle ? `${label}: ${value}` : label}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: 'rgba(23,48,13,0.06)' }, busy && { opacity: 0.6 }]}>
      {top ? <View pointerEvents="none" style={[s.line, { start: icon ? 60 : space.lg }]} /> : null}
      {icon ? (beta ? <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} tint={danger ? '#B91C1C' : color.ink} /></View> : <View style={{ width: 28, alignItems: 'center' }}><Icon name={icon} size={24} /></View>) : null}
      {danger ? <Text style={s.danger}>{label}</Text> : <Text numberOfLines={1} style={s.label}>{label}</Text>}
      {!danger ? <Text numberOfLines={1} style={[s.value, { textAlign: rtl ? 'left' : 'right' }]}>{value ?? ''}</Text> : null}
      {toggle ? <Switch value={toggle.on} onValueChange={toggle.set} accessibilityLabel={label} trackColor={{ true: color.lime, false: undefined }} />
        : chevron ? <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Icon name="chev" size={18} tint="#a0a39b" /></View> : null}
    </Pressable>
  );
}

/** A profile row: the label at the start (muted, may wrap), the value at the end (bold). Tap it to change just this value. */
export function IField({ label, value, onPress, top, testID }: { label: string; value: string; onPress?: () => void; top?: boolean; testID?: string }) {
  const rtl = isRTL();
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [s.frow, pressed && { backgroundColor: 'rgba(23,48,13,0.06)' }]}>
      {top ? <View pointerEvents="none" style={[s.line, { start: space.lg }]} /> : null}
      <Text style={[s.flabel, { textAlign: rtl ? 'right' : 'left' }]}>{label}</Text>
      <Text style={[s.fvalue, { textAlign: rtl ? 'left' : 'right' }]}>{value}</Text>
    </Pressable>
  );
}

/** Where a row was: the editor for that one value (the caller puts the input and the Cancel / Save buttons inside). */
export function IEditor({ children, top }: { children: React.ReactNode; top?: boolean }) {
  return (
    <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md }}>
      {top ? <View pointerEvents="none" style={[s.line, { start: space.lg }]} /> : null}
      {children}
    </View>
  );
}

/** The profile card on top: your picture, name, @username and role, opening your profile. */
export function IProfile({ avatar, name, username, role, onPress }: { avatar: React.ReactNode; name: string; username: string; role: string; onPress: () => void }) {
  const rtl = isRTL();
  return (
    <Pressable testID="profileRow" accessibilityRole="button" accessibilityLabel={`${name}, @${username}, ${role}`} onPress={onPress}
      style={({ pressed }) => [s.prof, pressed && { backgroundColor: 'rgba(23,48,13,0.06)' }]}>
      {avatar}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 19, fontWeight: '700', color: color.ink, textAlign: rtl ? 'right' : 'left' }}>{name}</Text>
        <Text numberOfLines={1} style={{ fontSize: 15, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>@{username}</Text>
        <Text numberOfLines={1} style={{ fontSize: 15, color: color.muted, textAlign: rtl ? 'right' : 'left' }}>{role}</Text>
      </View>
      <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Icon name="chev" size={18} tint="#a0a39b" /></View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  group: { backgroundColor: color.white, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: color.line },
  head: { fontSize: 13, fontWeight: '600', color: color.muted, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: 14 },
  note: { fontSize: 13, lineHeight: 19, color: color.muted, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: space.lg, paddingVertical: 8 },
  line: { position: 'absolute', top: 0, end: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: 'rgba(0,0,0,0.12)' },
  label: { fontSize: 17, color: color.ink, flexShrink: 1 },
  value: { flex: 1, fontSize: 16, color: color.muted },
  danger: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: '#e5322d' },
  frow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 56, paddingHorizontal: space.lg, paddingVertical: 14 },
  flabel: { flexBasis: '42%', flexShrink: 1, fontSize: 16, lineHeight: 23, color: color.muted },
  fvalue: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: '600', color: color.ink },
  prof: { flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: color.white, borderRadius: 22, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, paddingVertical: space.lg },
});
