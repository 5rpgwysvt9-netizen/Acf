import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { isRTL } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { color, space } from '../../ui/theme';
import { monthLabel, shiftMonth } from './time';

/** ‹ November 2026 › */
export function MonthNav({ month, onChange, lang }: { month: string; onChange: (m: string) => void; lang: string }) {
  const arrow = (dir: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onChange(shiftMonth(month, dir))}
      className="rounded-full bg-fill items-center justify-center active:opacity-70" style={{ width: 42, height: 42 }}>
      <View style={{ transform: [{ scaleX: (dir < 0) === !isRTL() ? 1 : -1 }] }}><Icon name="back" size={20} /></View>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {arrow(-1, '-')}
      <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{monthLabel(month, lang)}</Text>
      {arrow(1, '+')}
    </View>
  );
}

/** A row of figures (label under the number). */
export function Figures({ items }: { items: [string, string | number][] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {items.map(([label, v]) => (
        <View key={label} className="bg-card rounded-3xl p-3 border border-line" style={{ minWidth: 78, flexGrow: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: color.ink }}>{String(v)}</Text>
          <Text style={{ fontSize: 12, color: color.muted }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}
