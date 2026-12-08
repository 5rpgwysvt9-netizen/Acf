import React from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { locale, t, getLang } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Button, Card, CountBadge, Row } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { targetFor, type Target } from './links';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface Item { kind: 'chat' | 'notice'; id: string | number; type: string; title: string; body?: string | null; url?: string | null; unread: boolean; at?: string | null; count: number }
const ICON: Record<string, string> = { chat: 'chat', application: 'file', education: 'book', security: 'shield', system: 'bell' };
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** Opens what a link points to: a screen on top, or a main section. Links the app does not know do nothing. */
export function openTarget(nav: ReturnType<typeof useNav>, target: Target | null) {
  if (!target) return;
  if ('route' in target) nav.push(target.route); else nav.openSection(target.section);
}

/** The bell: messages that wait in the chat and the reminders the server stored for this person. Needs a connection. */
export function NotificationsScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<{ items: Item[]; unread: number }>('notices');
  const items = r.data?.items ?? [];
  const now = new Date();
  const when = (iso?: string | null) => { if (!iso) return ''; const d = new Date(iso); return sameDay(d, now) ? d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }); };

  function open(n: Item) {
    if (n.kind === 'notice' && n.unread) { app.engine.write('POST', 'notices/read', { ids: [n.id] }, { online: true }).then(() => app.setNotices(Math.max(0, app.notices - 1)), () => undefined); }
    openTarget(nav, targetFor(n.url));
  }
  async function readAll() {
    try { await app.engine.write('POST', 'notices/read', {}, { online: true }); app.setNotices(items.filter((n) => n.kind === 'chat').reduce((a, n) => a + n.count, 0)); r.reload(); } catch { /* stays unread */ }
  }
  const group = (title: string, list: Item[]) => list.length ? (
    <View key={title} style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: '700', color: color.muted }}>{title}</Text>
      <Card>
        {list.map((n) => (
          <Row key={`${n.kind}-${n.id}`} testID={`nt-${n.kind}-${n.id}`} icon={ICON[n.type] ?? 'bell'} title={`${n.unread ? '● ' : ''}${n.type === 'photo_update' && getLang() === 'ar' ? t('pu_push_title') : n.title}`}
            subtitle={`${n.body ?? ''}${n.body ? ' · ' : ''}${when(n.at)}`} trailing={n.kind === 'chat' && n.count > 1 ? <CountBadge n={n.count} /> : undefined}
            onPress={targetFor(n.url) ? () => open(n) : undefined} />
        ))}
      </Card>
    </View>
  ) : null;
  const today = items.filter((n) => n.at && sameDay(new Date(n.at), now));
  const earlier = items.filter((n) => !today.includes(n));
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('nt_title')} onBack={nav.pop} action={r.data?.unread ? <Icon name="bell" size={18} tint={color.muted} /> : undefined} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 120 }}>
        {r.data?.unread ? <Button testID="ntAll" kind="ghost" title={t('nt_all')} onPress={() => void readAll()} disabled={!app.online} /> : null}
        {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={app.online ? r.error : null} onRetry={r.reload} />) : items.length === 0 ? <Empty text={t('nt_none')} /> : <>{group(t('nt_today'), today)}{group(t('nt_earlier'), earlier)}</>}
      </AppScroll>
    </View>
  );
}
