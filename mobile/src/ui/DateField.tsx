import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import { getLang, locale, t, dateOnly } from '../i18n';
import { Icon } from './Icon';
import { Button, Sheet, BIG, BigText } from './kit';
import { color, radius, space } from './theme';

const pad = (n: number) => String(n).padStart(2, '0');
/** 2026-11-24 (the server's date format) from a Date, in the phone's own time zone. */
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseYmd(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 ? d : null;
}
/** 08:30 (24 hours, the server's time format). */
export const toHm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export function parseHm(s: string | null | undefined): Date | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(s ?? '');
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return new Date(2000, 0, 1, +m[1], +m[2]);
}
const shown = (v: string, mode: 'date' | 'time') => {
  const d = mode === 'date' ? parseYmd(v) : parseHm(v);
  if (!d) return v;   // an unusual value from the server is shown as it is
  return mode === 'date' ? dateOnly(d) : d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: true });
};

/**
 * A date or a time chosen with the phone's own picker (no typing in YYYY-MM-DD). The value stays in the server's format: "2026-11-24" or "08:30".
 * Empty fields can be cleared again unless `required`.
 */
export function DateField({ label, value, onChange, mode = 'date', error, required, min, max, testID }: {
  label: string; value: string | null | undefined; onChange: (v: string) => void; mode?: 'date' | 'time'; error?: string; required?: boolean; min?: string; max?: string; testID?: string;
}) {
  const big = React.useContext(BigText);
  const v = value ?? '';
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Date>(new Date());
  const fmt = (d: Date) => (mode === 'date' ? toYmd(d) : toHm(d));
  const current = () => (mode === 'date' ? parseYmd(v) : parseHm(v)) ?? (mode === 'date' ? new Date() : new Date(2000, 0, 1, 8, 0));
  const limits = mode === 'date' ? { minimumDate: parseYmd(min) ?? undefined, maximumDate: parseYmd(max) ?? undefined } : {};
  function pick() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: current(), mode, is24Hour: true, ...limits, onChange: (e, d) => { if (e.type === 'set' && d) onChange(fmt(d)); } });
      return;
    }
    setTemp(current()); setOpen(true);
  }
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={big ? BIG.label : s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}: ${v ? shown(v, mode) : t(mode === 'date' ? 'pick_date' : 'pick_time')}`} onPress={pick}
          style={[s.box, big && BIG.input, error ? { borderColor: color.danger } : null]}>
          <Text style={{ flex: 1, fontSize: big ? 22 : 16, color: v ? color.ink : color.muted }}>{v ? shown(v, mode) : t(mode === 'date' ? 'pick_date' : 'pick_time')}</Text>
          <Icon name={mode === 'date' ? 'calendar' : 'clock'} size={18} tint={color.muted} />
        </Pressable>
        {v && !required ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('clear_value')}: ${label}`} onPress={() => onChange('')} style={s.clear}><Icon name="x" size={16} tint={color.muted} /></Pressable>
        ) : null}
      </View>
      {error ? <Text style={s.err}>{error}</Text> : null}
      {Platform.OS === 'ios' ? (
        <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
          <DateTimePicker value={temp} mode={mode} display={mode === 'date' ? 'inline' : 'spinner'} is24Hour locale={getLang() === 'ar' ? 'ar' : 'en-GB'} themeVariant="light"
            onChange={(_e, d) => { if (d) setTemp(d); }} {...limits} />
          <Button testID={testID ? `${testID}-done` : undefined} title={t('done')} onPress={() => { onChange(fmt(temp)); setOpen(false); }} />
        </Sheet>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: color.ink, marginBottom: 6 },
  box: { flex: 1, minHeight: 48, borderRadius: radius.sm, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  clear: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  err: { color: color.danger, fontSize: 13, marginTop: 4 },
});
