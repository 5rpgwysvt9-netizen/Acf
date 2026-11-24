import React from 'react';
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

export function SyncChip({ state, onPress }: { state: SyncState; onPress?: () => void }) {
  const c = chipFor(state);
  if (!c) return null;
  return <Chip testID="syncChip" icon="cloud" kind={c.kind} text={c.text} onPress={onPress} />;
}
