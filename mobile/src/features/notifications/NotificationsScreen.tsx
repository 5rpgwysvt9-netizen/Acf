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
import { allowed } from '../../auth/menu';
import { toast } from '../../ui/toast';
import { AppScroll } from '../../ui/AppScroll';

interface Item { kind: 'chat' | 'notice'; id: string | number; type: string; title: string; body?: string | null; url?: string | null; unread: boolean; at?: string | null; count: number }
const ICON: Record<string, string> = { chat: 'chat', application: 'file', photo_update: 'camera', education: 'book', security: 'shield', system: 'bell' };

/** The server sends English titles; in Arabic the known ones are shown in Arabic (the guide's pairs), anything else as sent. */
const AR_TITLES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^New orphan application$/i, () => 'طلب كفالة يتيم جديد'],
  [/^New photo update$/i, () => 'تحديث صور جديد'],
  [/^You were added to a group$/i, () => 'تمت إضافتك إلى مجموعة'],
  [/^Contract ending soon(.*)$/i, (m) => `عقد على وشك الانتهاء${m[1]}`],
  [/^Contract ended(.*)$/i, (m) => `انتهى العقد${m[1]}`],
  [/^Your password was reset$/i, () => 'تمت إعادة تعيين كلمة المرور'],
  [/^Time waiting for approval$/i, () => 'وقت بانتظار الموافقة'],
  [/^Your added time was approved$/i, () => 'تمت الموافقة على وقتك المضاف'],
  [/^Your added time was not approved$/i, () => 'لم تتم الموافقة على وقتك المضاف'],
  [/^A name change is waiting$/i, () => 'طلب تغيير اسم بانتظار الموافقة'],
  [/^Welcome to Al Insania$/i, () => 'أهلاً بك في الإنسانية'],
  [/^(\d+) not arrived$/i, (m) => `لم يصل ${m[1]}`],
];
export function noticeTitle(title: string, lang = getLang()): string {
  if (lang !== 'ar' || !title) return title;
  for (const [re, ar] of AR_TITLES) { const m = title.match(re); if (m) return ar(m); }
  return title;
}
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * Opens what a link points to: a screen on top, or a main section. Links the app does not know do nothing (the person stays where they are).
 * A section the person may not open shows a short "not allowed" (the server refuses it anyway). Returns whether something opened.
 */
export function openTarget(nav: ReturnType<typeof useNav>, target: Target | null, permissions?: string[]): boolean {
  if (!target) return false;
  if ('route' in target) { nav.push(target.route); return true; }
  if (permissions && !allowed(permissions).some((m) => m.id === target.section)) { toast(t('nt_denied')); return false; }
  nav.openSection(target.section);
  return true;
}

/** The bell: messages that wait in the chat and the reminders the server stored for this person. Needs a connection. */
export function NotificationsScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<{ items: Item[]; unread: number }>('notices');
  const items = r.data?.items ?? [];
  const now = new Date();
  const when = (iso?: string | null) => { if (!iso) return ''; const d = new Date(iso); return sameDay(d, now) ? d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: true }) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }); };

  function open(n: Item) {
    if (n.kind === 'notice' && n.unread) { app.engine.write('POST', 'notices/read', { ids: [n.id] }, { online: true }).then(() => { app.setNotices(Math.max(0, app.notices - 1)); r.reload(); }, () => undefined); }
    openTarget(nav, targetFor(n.url), app.user?.permissions ?? []);
  }
  async function readAll() {
    try { await app.engine.write('POST', 'notices/read', {}, { online: true }); app.setNotices(items.filter((n) => n.kind === 'chat').reduce((a, n) => a + n.count, 0)); r.reload(); } catch { /* stays unread */ }
  }
  const group = (title: string, list: Item[]) => list.length ? (
    <View key={title} style={{ gap: space.sm }}>
      <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: '700', color: color.muted }}>{title}</Text>
      <Card>
        {list.map((n) => (
          <Row key={`${n.kind}-${n.id}`} testID={`nt-${n.kind}-${n.id}`} icon={ICON[n.type] ?? 'bell'} title={`${n.unread ? '● ' : ''}${n.type === 'photo_update' && getLang() === 'ar' ? t('pu_push_title') : noticeTitle(n.title)}`}
            subtitle={`${n.body ?? ''}${n.body ? ' · ' : ''}${when(n.at)}`} trailing={n.kind === 'chat' && n.count > 1 ? <CountBadge n={n.count} /> : undefined}
            onPress={targetFor(n.url) || (n.kind === 'notice' && n.unread) ? () => open(n) : undefined} />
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
