import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './AppText';
import { Icon } from './Icon';
import { t } from '../i18n';
import type { SyncState } from '../data/types';
import { Chip } from './kit';

/** Sync chip states (port of chipHtml in app.js): failed > expired > sending > waiting > offline > hidden. */
export function chipFor(s: SyncState): { kind: 'bad' | 'wait' | 'off'; text: string } | null {
  if (s.failed > 0) return { kind: 'bad', text: t('c_failed', { n: s.failed }) };
  if (s.expired && s.waiting > 0) return { kind: 'bad', text: t('expired_bar') };
  if (s.syncing) return { kind: 'wait', text: t('c_sending') };
  if (s.waiting > 0) return { kind: 'wait', text: t('c_waiting', { n: s.waiting }) };
  if (!s.online) return { kind: 'off', text: t('c_offline') };
  return null;
}

export function SyncChip({ state, onPress, compact }: { state: SyncState; onPress?: () => void; compact?: boolean }) {
  const c = chipFor(state);
  if (!c) return null;
  if (compact) {
    // the top bar: a round cloud with the number, so the name next to it is not squeezed; the full sentence is read aloud
    const n = state.failed || state.waiting;
    const tint = c.kind === 'bad' ? '#B91C1C' : c.kind === 'wait' ? '#B45309' : '#6b7280';
    return (
      <Pressable testID="syncChip" accessibilityRole="button" accessibilityLabel={c.text} onPress={onPress} hitSlop={4}
        style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: c.kind === 'bad' ? '#FDECEC' : c.kind === 'wait' ? '#FEF3C7' : '#F1F2EF' }}>
        <Icon name="cloud" size={20} tint={tint} />
        {n ? (
          <View style={{ position: 'absolute', top: -3, end: -3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: c.kind === 'bad' ? '#EF4444' : '#D97706', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
            <Text maxFontSizeMultiplier={1.2} style={{ color: '#ffffff', fontSize: 10, fontWeight: '700' }}>{n > 99 ? '99+' : String(n)}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  }
  return <Chip testID="syncChip" icon="cloud" kind={c.kind} text={c.text} onPress={onPress} />;
}
