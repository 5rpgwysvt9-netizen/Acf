import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, isRTL, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Empty, Loading, PrivateImage, StaleNote } from '../../ui/extra';
import { Banner, Row, Sheet, Group } from '../../ui/kit';
import { color, space, onAccentWeight } from '../../ui/theme';
import { previewOf } from './messages';
import { filterConvs, lastKind, listTime, unreadTotal, type ListFilter } from './listFormat';
import { Icon } from '../../ui/Icon';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { Appear } from '../../ui/motion';
import { AppScroll } from '../../ui/AppScroll';
import { Tap } from '../../ui/Tap';

interface Conv { id: number; type: 'general' | 'group' | 'direct'; title: string; other?: { id: number; name: string; avatar?: string | null } | null; cover?: string | null; last?: string | null; last_by?: string | null; last_at?: string | null; unread?: number }

/** Chats, as on WhatsApp: a big title, a round "+" to start something new, a search bar, filter chips and one row per conversation. The saved list shows offline; it refreshes every 15 seconds while open. */
export function ChatListScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Conv[]>('chat/conversations');
  const [people, setPeople] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<ListFilter>('all');
  const [now] = useState(() => new Date());
  const staff = app.can('chat.use');   // orphans and families (chat.guest) only see the groups the office adds them to
  const { reload } = r;
  useEffect(() => { const id = setInterval(() => reload(), 15000); return () => clearInterval(id); }, [reload]);
  getLang();   // the list redraws when the language changes
  const all = r.data ?? [];
  const shown = filterConvs(all, q, filter, t('chat_general'));
  const unread = unreadTotal(all);
  const chips: { k: ListFilter; label: string }[] = [{ k: 'all', label: t('chats_all') }, { k: 'unread', label: unread ? `${t('chats_unread')} ${unread}` : t('chats_unread') }, { k: 'fav', label: t('chats_fav') }, { k: 'groups', label: t('chats_groups') }];
  const rtl = isRTL();

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={{ fontSize: 34, fontWeight: '800', color: color.ink, letterSpacing: -0.8 }}>{t('chats_title')}</Text>
        {staff ? (
          <Pressable testID="chatPlus" accessibilityRole="button" accessibilityLabel={t('chats_plus')} onPress={() => setMenu(true)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={24} tint={color.onAccent} />
          </Pressable>
        ) : null}
      </View>

      <View className="flex-row items-center gap-2.5 bg-fill rounded-full px-4 min-h-[48px]">
        <Icon name="search" size={18} tint={color.muted} />
        <TextInput testID="chatSearch" value={q} onChangeText={setQ} placeholder={t('chats_search_ph')} placeholderTextColor={color.muted} accessibilityLabel={t('chats_search_ph')} autoCorrect={false} autoCapitalize="none"
          style={{ flex: 1, minHeight: 46, fontSize: 17, color: color.ink, textAlign: rtl ? 'right' : 'left' }} />
        {q ? <Pressable accessibilityRole="button" accessibilityLabel={t('clear_value')} onPress={() => setQ('')} hitSlop={10}><Icon name="x" size={16} tint={color.muted} /></Pressable> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8 }} accessibilityRole="tablist">
        {chips.map((c) => (
          <Pressable key={c.k} testID={`chip-${c.k}`} accessibilityRole="tab" accessibilityState={{ selected: filter === c.k }} onPress={() => setFilter(c.k)}
            style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: filter === c.k ? color.lime : color.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: filter === c.k ? onAccentWeight : '600', color: filter === c.k ? color.onAccent : color.ink }}>{c.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <StaleNote stale={r.stale} />
      {!r.data ? (r.loading ? <Loading /> : <StatusScreen text={r.error ?? t('chat_offline')} onRetry={r.reload} />) : all.length === 0 ? <Empty text={t('chat_guest_none')} /> : shown.length === 0 ? <Empty text={t('chats_no_match')} /> : (
        <View>
          {shown.map((c, i) => {
            const name = c.type === 'general' ? t('chat_general') : c.title;
            const kind = lastKind(c.last);
            const mine = !!c.last && !c.last_by;   // the server names the sender only when it is someone else
            const preview = kind === 'photo' ? t('k_photo') : kind === 'voice' ? t('k_voice') : kind === 'card' ? previewOf(c.last, null, (k) => t(`k_${k}`), '') : kind === 'none' ? t('chat_empty') : c.last ?? '';
            const sender = c.last_by && c.type !== 'direct' ? `${c.last_by.split(' ')[0]}: ` : '';
            const hasUnread = !!c.unread && c.unread > 0;
            return (
              <Appear key={c.id} delay={Math.min(i, 8) * 45} rise={10}>
                <Tap testID={`conv-${c.id}`} accessibilityRole="button" accessibilityLabel={`${name}. ${sender}${preview}${hasUnread ? `. ${c.unread}` : ''}`} onPress={() => nav.push({ name: 'room', id: c.id })}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, backgroundColor: pressed ? 'rgba(23,48,13,0.06)' : 'transparent' })}>
                  {c.type === 'direct'
                    ? <PersonAvatar id={c.other?.id} v={c.other?.avatar} name={name} size={54} />
                    : <PrivateImage path={c.cover ? `chat/conversations/${c.id}/cover` : null} fallback={name.charAt(0).toUpperCase()} style={{ width: 54, height: 54, borderRadius: 27, overflow: 'hidden' }} />}
                  <View style={{ flex: 1, borderBottomWidth: i < shown.length - 1 ? StyleSheet.hairlineWidth * 2 : 0, borderBottomColor: 'rgba(0,0,0,0.1)', paddingBottom: 12, marginBottom: -12, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text numberOfLines={1} style={{ flex: 1, fontSize: 18, fontWeight: '700', color: color.ink }}>{name}</Text>
                      <Text style={{ fontSize: 13, color: hasUnread ? color.brand : color.muted, fontWeight: hasUnread ? '700' : '400' }}>{listTime(c.last_at, now, locale(), { yesterday: t('chat_yesterday') })}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {mine ? <Icon name="check" size={16} tint={color.muted} /> : null}
                      {kind === 'photo' ? <Icon name="camera" size={16} tint={color.muted} /> : kind === 'voice' ? <Icon name="mic" size={16} tint={color.muted} /> : null}
                      <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, color: color.muted }}>{sender}{preview}</Text>
                      {hasUnread ? <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: color.lime, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 13, fontWeight: '800', color: color.onAccent }}>{c.unread! > 99 ? '99+' : c.unread}</Text></View> : null}
                    </View>
                  </View>
                </Tap>
              </Appear>
            );
          })}
        </View>
      )}

      <Sheet visible={menu} title={t('chats_plus')} onClose={() => setMenu(false)}>
        <Row testID="newChat" icon="chat" title={t('chat_new')} onPress={() => { setMenu(false); if (app.online) setPeople(true); }} />
        <Row testID="newGroup" icon="users" title={t('grp_new')} onPress={() => { setMenu(false); nav.push({ name: 'newGroup' }); }} />
      </Sheet>
      {people ? <PeopleSheet existing={r.data ?? []} onClose={() => setPeople(false)} onOpen={(id) => { setPeople(false); nav.push({ name: 'room', id }); }} /> : null}
    </AppScroll>
  );
}

/** Pick a person to start a one-to-one chat with (needs a connection). */
export function PeopleSheet({ existing, onClose, onOpen }: { existing: Conv[]; onClose: () => void; onOpen: (id: number) => void }) {
  const app = useApp();
  const people = useResource<{ id: number; name: string; avatar?: string | null; role_label: string; department?: string | null }[]>('chat/people', { cache: false });
  const [err, setErr] = useState('');
  const have = new Map(existing.filter((c) => c.other).map((c) => [c.other!.id, c.id]));
  async function start(uid: number) {
    setErr('');
    if (have.has(uid)) { onOpen(have.get(uid)!); return; }
    try { const res = await app.engine.write('POST', 'chat/direct', { user_id: uid }, { online: true }); onOpen(res.data.id); }
    catch (e: any) { setErr(e?.offline ? t('chat_offline') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('chat_new')} onClose={onClose}>
      {!people.data ? (people.loading ? <Loading /> : <Empty text={people.error ?? ''} />) : people.data.length === 0 ? <Empty text={t('chat_nolist')} /> : (
        <View>
          <Text style={{ color: color.muted, marginBottom: 4 }}>{t('chat_people')}</Text>
          <Group>{people.data.map((p) => <Row key={p.id} left={<PersonAvatar id={p.id} v={p.avatar} name={p.name} size={40} />} title={p.name} subtitle={`${p.role_label}${p.department ? ` · ${p.department}` : ''}`} onPress={() => void start(p.id)} />)}</Group>
        </View>
      )}
      {err ? <Banner kind="bad" text={err} /> : null}
    </Sheet>
  );
}
