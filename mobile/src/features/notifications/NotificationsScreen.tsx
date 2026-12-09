import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { locale, t, getLang } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Empty, Loading } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { CountBadge } from '../../ui/kit';
import { useReduceMotion } from '../../ui/motion';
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

  // UPDATE-156: opening the list reads the stored notices. The bell drops to the unread chat at once; the markers fade after about 1.6 s.
  // Chat rows stay marked: they are read in the chat. Offline (the POST fails) nothing changes and it is tried again next time.
  const [readDone, setReadDone] = useState(false);
  const [faded, setFaded] = useState(false);
  const asked = useRef(false);
  const { engine, setNotices } = app;
  useEffect(() => {
    const list = r.data?.items;
    if (!list || asked.current || !list.some((n) => n.kind === 'notice' && n.unread)) return;
    asked.current = true;
    let live = true, timer: ReturnType<typeof setTimeout> | undefined;
    engine.write('POST', 'notices/read', {}, { online: true }).then(() => {
      if (!live) return;
      setNotices(list.filter((n) => n.kind === 'chat' && n.unread).reduce((a, n) => a + (n.count || 1), 0));
      setReadDone(true);
      timer = setTimeout(() => { if (live) setFaded(true); }, 1600);
    }, () => { asked.current = false; });
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, [r.data, engine, setNotices]);

  function open(n: Item) {
    if (n.kind === 'notice' && n.unread && !readDone) { app.engine.write('POST', 'notices/read', { ids: [n.id] }, { online: true }).then(() => { app.setNotices(Math.max(0, app.notices - 1)); r.reload(); }, () => undefined); }
    openTarget(nav, targetFor(n.url), app.user?.permissions ?? []);
  }
  // the website's look: a heading in capitals, then one white rounded card per notice (round icon, bold title, grey line, time at the end)
  const group = (title: string, list: Item[]) => list.length ? (
    <View key={title} style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: '700', color: color.muted, letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 6 }}>{title}</Text>
      {list.map((n) => {
        const tap = targetFor(n.url) || (n.kind === 'notice' && n.unread) ? () => open(n) : undefined;
        const name = n.type === 'photo_update' && getLang() === 'ar' ? t('pu_push_title') : noticeTitle(n.title);
        return (
          <Pressable key={`${n.kind}-${n.id}`} testID={`nt-${n.kind}-${n.id}`} disabled={!tap} onPress={tap} accessibilityRole={tap ? 'button' : 'text'}
            accessibilityLabel={`${name}. ${n.body ?? ''} ${when(n.at)}`}
            className="active:opacity-80"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: color.white, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 18 }}>
            <Marker icon={ICON[n.type] ?? 'bell'} on={n.unread && !(faded && n.kind === 'notice')} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={2} style={{ fontSize: 17, fontWeight: '700', color: color.ink }}>{name}</Text>
              {n.body ? <Text numberOfLines={2} style={{ fontSize: 15, color: color.muted, marginTop: 3 }}>{n.body}</Text> : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <Text style={{ fontSize: 14, color: color.muted }}>{when(n.at)}</Text>
              {n.kind === 'chat' && n.count > 1 ? <CountBadge n={n.count} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  ) : null;
  const today = items.filter((n) => n.at && sameDay(new Date(n.at), now));
  const earlier = items.filter((n) => !today.includes(n));
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('nt_title')} onBack={nav.pop} action={r.data?.unread ? <Icon name="bell" size={18} tint={color.muted} /> : undefined} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 120, backgroundColor: '#F4F5F3', flexGrow: 1 }}>
        {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={app.online ? r.error : null} onRetry={r.reload} />) : items.length === 0 ? <Empty text={t('nt_none')} /> : <>{group(t('nt_today'), today)}{group(t('nt_earlier'), earlier)}</>}
      </AppScroll>
    </View>
  );
}

/** The row's icon with the "new" marker: a 3 px accent bar on the start side and a dot. It fades out (0.5 s) when the notice has been read. */
function Marker({ icon, on }: { icon: string; on: boolean }) {
  const reduce = useReduceMotion();
  const [a] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => { Animated.timing(a, { toValue: on ? 1 : 0, duration: reduce ? 0 : 500, useNativeDriver: true }).start(); }, [on, a, reduce]);
  return (
    <View testID={on ? 'newMark' : undefined} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', start: -18, top: 6, bottom: 6, width: 3, borderRadius: 2, backgroundColor: color.lime, opacity: a }} />
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#E5F3F1', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} tint={color.ink} /></View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, end: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444', borderWidth: 2, borderColor: color.white, opacity: a }} />
    </View>
  );
}
