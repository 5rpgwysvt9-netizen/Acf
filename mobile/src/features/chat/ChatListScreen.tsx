import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Empty, Loading, PrivateImage, StaleNote } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Button, CountBadge, H1, Row, Sheet } from '../../ui/kit';
import { color, radius, shadow, space } from '../../ui/theme';
import { previewOf } from './messages';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';

interface Conv { id: number; type: 'general' | 'group' | 'direct'; title: string; other?: { id: number; name: string; avatar?: string | null } | null; cover?: string | null; last?: string | null; last_by?: string | null; last_at?: string | null; unread?: number }

function when(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

/** Conversations: General, groups and one-to-one chats. The saved list shows offline; it refreshes every 15 seconds while open. */
export function ChatListScreen() {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Conv[]>('chat/conversations');
  const [people, setPeople] = useState(false);
  const staff = app.can('chat.use');   // orphans and families (chat.guest) only see the groups the office adds them to
  const { reload } = r;
  useEffect(() => { const id = setInterval(() => reload(), 15000); return () => clearInterval(id); }, [reload]);
  getLang();
  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <H1>{t('n_chat')}</H1>
      </View>
      {staff ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Button testID="newGroup" kind="ghost" title={t('grp_new')} onPress={() => nav.push({ name: 'newGroup' })} /></View>
          <View style={{ flex: 1 }}><Button testID="newChat" title={t('chat_new')} onPress={() => (app.online ? setPeople(true) : undefined)} disabled={!app.online} /></View>
        </View>
      ) : null}
      <StaleNote stale={r.stale} />
      {!r.data ? (r.loading ? <Loading /> : <Empty text={r.error ?? t('chat_offline')} />) : r.data.length === 0 ? <Empty text={t('chat_guest_none')} /> : r.data.map((c) => {
        const name = c.type === 'general' ? t('chat_general') : c.title;
        return (
          <Pressable key={c.id} testID={`conv-${c.id}`} accessibilityRole="button" accessibilityLabel={name} onPress={() => nav.push({ name: 'room', id: c.id })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: radius.md, padding: space.md, ...shadow }}>
            {c.type === 'direct'
              ? <PersonAvatar id={c.other?.id} v={c.other?.avatar} name={name} size={46} />
              : <PrivateImage path={c.cover ? `chat/conversations/${c.id}/cover` : null} style={{ width: 46, height: 46, borderRadius: 23, overflow: 'hidden' }} fallback="" />}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{name}</Text>
              <Text numberOfLines={1} style={{ color: color.muted, fontSize: 14 }}>{previewOf(c.last, c.last_by, (k) => t(`k_${k}`), t('chat_empty'))}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <Text style={{ color: color.muted, fontSize: 12 }}>{when(c.last_at)}</Text>
              {c.unread ? <View style={{ minHeight: 18 }}><CountBadge n={c.unread} style={{ position: 'relative', top: 0, end: 0 }} /></View> : <Icon name="chev" size={16} tint={color.muted} />}
            </View>
          </Pressable>
        );
      })}
      {people ? <PeopleSheet existing={r.data ?? []} onClose={() => setPeople(false)} onOpen={(id) => { setPeople(false); nav.push({ name: 'room', id }); }} /> : null}
    </ScrollView>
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
        <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 420 }}>
          <Text style={{ color: color.muted, marginBottom: 4 }}>{t('chat_people')}</Text>
          {people.data.map((p) => <Row key={p.id} left={<PersonAvatar id={p.id} v={p.avatar} name={p.name} size={40} />} title={p.name} subtitle={`${p.role_label}${p.department ? ` · ${p.department}` : ''}`} onPress={() => void start(p.id)} />)}
        </ScrollView>
      )}
      {err ? <Banner kind="bad" text={err} /> : null}
    </Sheet>
  );
}
