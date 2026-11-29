import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './AppText';
import { Icon } from './Icon';
import { color, onAccentWeight, radius, shadow, space } from './theme';

const card = { backgroundColor: color.card, borderRadius: radius.lg, borderWidth: 1, borderColor: color.cardLine, ...shadow };

/**
 * The big card at the top of an area of the home page (the web's mo-hero, UPDATE-122): title, a line under it, a large figure with a
 * smaller unit, an optional caption, a pill at the top for the main action, and three grey tiles that open the area's pages.
 */
export function Hero({ title, sub, big, unit, caption, pill, tiles, testID }: {
  title: string; sub?: string; big: string; unit?: string; caption?: string; testID?: string;
  pill?: { label: string; onPress: () => void; testID?: string };
  tiles?: { icon: string; label: string; onPress: () => void }[];
}) {
  return (
    <View testID={testID} style={[card, { padding: space.lg + 2 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '700', color: color.ink }}>{title}</Text>
          {sub ? <Text style={{ fontSize: 13, lineHeight: 18, color: color.muted, marginTop: 3 }}>{sub}</Text> : null}
        </View>
        {pill ? (
          <Pressable testID={pill.testID} accessibilityRole="button" onPress={pill.onPress}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#e6e6e6', borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 15, opacity: pressed ? 0.8 : 1 })}>
            <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: onAccentWeight, color: color.ink }}>{pill.label}</Text>
            <Icon name="plus" size={16} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 18 }}>
        <Text style={{ fontSize: 44, fontWeight: '800', color: color.ink, letterSpacing: -2, lineHeight: 48 }}>{big}</Text>
        {unit ? <Text style={{ fontSize: 14, fontWeight: '600', color: color.muted }}>{unit}</Text> : null}
      </View>
      {caption ? <Text style={{ fontSize: 13, color: color.muted, marginTop: 2 }}>{caption}</Text> : null}
      {tiles?.length ? (
        <View style={{ flexDirection: 'row', gap: 7, marginTop: 19 }}>
          {tiles.slice(0, 3).map((x) => (
            <Pressable key={x.label} accessibilityRole="button" onPress={x.onPress}
              style={({ pressed }) => ({ flex: 1, minHeight: 80, borderRadius: 16, backgroundColor: pressed ? '#ececec' : '#f4f4f4', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 15, paddingHorizontal: 6 })}>
              <Icon name={x.icon} size={22} />
              <Text numberOfLines={2} style={{ fontSize: 12.5, fontWeight: '600', color: color.ink, textAlign: 'center' }}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A small card (the web's mo-mini): icon and label on top, the value, and a one-line note that is red when something needs a look. */
export function Mini({ icon, label, value, unit, sub, tone, onPress, testID }: {
  icon: string; label: string; value: string; unit?: string; sub?: string; tone?: 'up' | 'down'; onPress?: () => void; testID?: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole={onPress ? 'button' : 'text'} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => [card, { flexBasis: '47%', flexGrow: 1, minWidth: 0, padding: 14, gap: 11, opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Icon name={icon} size={18} />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 13.5, fontWeight: '600', color: color.ink }}>{label}</Text>
        <Icon name="dots" size={17} tint={color.muted} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 23, fontWeight: '800', color: color.ink, letterSpacing: -0.6 }}>
        {value}{unit ? <Text style={{ fontSize: 14, fontWeight: '700', color: color.muted }}>{unit}</Text> : null}
      </Text>
      {sub ? <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: tone === 'down' ? '#d13b3b' : tone === 'up' ? '#111111' : color.muted }}>{sub}</Text> : null}
    </Pressable>
  );
}

export function MiniGrid({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 11 }}>{children}</View>;
}
