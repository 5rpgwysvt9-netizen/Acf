import { pickImage } from '../../ui/pickers';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, Group, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { cropTo34 } from '../orphans/photo';
import { THEMES } from './RoomScreen';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';

interface Member { id: number; name: string; avatar?: string | null; role_label: string; department?: string | null; guest?: boolean; owner?: boolean; kind?: string }
interface Info { id: number; type: 'general' | 'group' | 'direct'; title: string; theme: string | null; cover: string | null; themes: string[]; can_manage: boolean; me: number; members: Member[] }

/** Group settings: cover, name, theme, members (add, remove), leave. Needs a connection. Only the group's owner and the President can change them. */
export function ChatInfoScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Info>(`chat/conversations/${id}/info`, { cache: false });
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState('');
  const d = r.data;
  const fail = (e: any) => toast(e?.offline ? t('need_conn') : e?.message ?? '');
  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('ci_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />}</View>;
  const grp = d.type === 'group';
  const man = d.can_manage;
  const patch = async (body: Record<string, unknown>, done?: string) => { try { await app.engine.write('PATCH', `chat/conversations/${id}`, body, { online: true }); if (done) toast(t(done)); r.reload(); } catch (e) { fail(e); } };

  async function setCover() {
    const a = await pickImage();
    if (!a) return;
    try {
      const c = await cropTo34(a.uri, a.width, a.height);
      await app.engine.write('POST', `chat/conversations/${id}/cover`, {}, { online: true, files: [{ field: 'file', uri: c.uri, name: 'cover.jpg', type: 'image/jpeg' }] });
      toast(t('ci_saved')); r.reload();
    } catch (e) { fail(e); }
  }
  function removeMember(m: Member) {
    Alert.alert(t('ci_rm_q'), m.name, [{ text: t('cancel'), style: 'cancel' }, { text: t('discard'), style: 'destructive', onPress: () => { app.engine.write('DELETE', `chat/conversations/${id}/members/${m.id}`, undefined, { online: true }).then(r.reload, fail); } }]);
  }
  function leave() {
    Alert.alert(t('ci_leave_q'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('ci_leave'), style: 'destructive', onPress: () => {
      app.engine.write('DELETE', `chat/conversations/${id}/members/${d!.me}`, undefined, { online: true }).then(() => { toast(t('ci_saved')); nav.openSection('chat'); }, fail);
    } }]);
  }
  async function saveName() {
    if (name.trim().length < 2) { setMsg(t('required')); return; }
    setMsg(''); await patch({ title: name.trim() }, 'ci_saved'); setEditName(false);
  }

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={d.type === 'general' ? t('ci_general') : d.title} onBack={nav.pop} />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <Card>
          <PrivateImage path={d.cover ? `chat/conversations/${id}/cover` : null} style={{ height: 140, borderRadius: 16, overflow: 'hidden' }} fallback="" />
          <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16, marginTop: space.sm }}>{t('ci_cover')}</Text>
          {man && grp ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><Button kind="ghost" title={t('ci_cover_set')} onPress={() => void setCover()} /></View>
              {d.cover ? <View style={{ flex: 1 }}><Button kind="ghost" title={t('ci_cover_rm')} onPress={() => { app.engine.write('DELETE', `chat/conversations/${id}/cover`, undefined, { online: true }).then(r.reload, fail); }} /></View> : null}
            </View>
          ) : null}
        </Card>

        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ci_title')}</Text>
          <Row title={t('ci_name')} subtitle={d.type === 'general' ? t('ci_general') : d.title} onPress={man && grp ? () => { setName(d.title); setEditName(true); } : undefined} />
          {!man ? <Body muted>{t('ci_view_only')}</Body> : null}
        </Card>

        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ci_theme')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
            {d.themes.map((k) => (
              <Pressable key={k} testID={`theme-${k}`} disabled={!man} accessibilityRole="button" accessibilityLabel={t(`th_${k}`)} accessibilityState={{ selected: (d.theme ?? 'lime') === k }} onPress={() => void patch({ theme: k })}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: THEMES[k]?.bg ?? color.lime, borderWidth: (d.theme ?? 'lime') === k ? 3 : 0, borderColor: color.ink, opacity: man ? 1 : 0.5 }} />
            ))}
          </View>
        </Card>

        <View style={{ gap: space.md }}>
          <Group header={`${t('ci_members')} · ${t('ci_n', { n: d.members.length })}`}>
            {d.members.map((m) => (
            <Row key={m.id} left={<PersonAvatar id={m.id} v={m.avatar} name={m.name} size={40} />} title={m.name} subtitle={`${m.guest ? t(m.role_label === 'Orphan' ? 'ci_k_orphan' : 'ci_k_family') : m.role_label}${m.department ? ` · ${m.department}` : ''}`}
              trailing={m.owner ? <Chip text={t('ci_owner')} kind="ok" /> : man && grp && m.id !== d.me ? <Button kind="ghost" title="×" onPress={() => removeMember(m)} /> : undefined} />
          ))}
          </Group>
          {man && grp ? <Button testID="addMembers" kind="ghost" title={`+ ${t('ci_add')}`} onPress={() => setAdding(true)} /> : null}
        </View>
        {grp ? <Button testID="leave" kind="danger" title={t('ci_leave')} onPress={leave} /> : null}
      </ScrollView>

      {editName ? (
        <Sheet visible title={t('ci_name')} onClose={() => setEditName(false)}>
          <Field label={t('ci_name')} value={name} onChangeText={setName} maxLength={60} error={msg} testID="ci_title" />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}><Button kind="ghost" title={t('cancel')} onPress={() => setEditName(false)} /></View>
            <View style={{ flex: 1 }}><Button testID="saveName" title={t('save')} onPress={() => void saveName()} /></View>
          </View>
        </Sheet>
      ) : null}
      {adding ? <AddMembers id={id} have={d.members.map((m) => m.id)} onClose={() => setAdding(false)} onDone={() => { setAdding(false); toast(t('ci_saved')); r.reload(); }} /> : null}
    </View>
  );
}

function AddMembers({ id, have, onClose, onDone }: { id: number; have: number[]; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const staff = useResource<Member[]>('chat/people', { cache: false });
  const guests = useResource<Member[]>('chat/people?guests=1', { cache: false });
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [msg, setMsg] = useState('');
  const pool = [...(staff.data ?? []), ...(guests.data ?? [])].filter((p) => !have.includes(p.id));
  async function go() {
    const ids = Object.keys(picked).map(Number);
    if (!ids.length) return;
    try { await app.engine.write('POST', `chat/conversations/${id}/members`, { user_ids: ids }, { online: true }); onDone(); }
    catch (e: any) { setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('ci_add')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 400 }}>
        {pool.length === 0 ? <Body muted>{t('ci_none_to_add')}</Body> : (<Group>{pool.map((p) => (
          <Row key={p.id} left={<PersonAvatar id={p.id} v={p.avatar} name={p.name} size={40} />} title={p.name} subtitle={p.guest ? t(p.kind === 'orphan' ? 'ci_k_orphan' : 'ci_k_family') : p.role_label} selected={!!picked[p.id]}
            onPress={() => setPicked((c) => { const x = { ...c }; if (x[p.id]) delete x[p.id]; else x[p.id] = true; return x; })} />
        ))}</Group>)}
      </ScrollView>
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="addGo" title={t('ci_add_go')} onPress={() => void go()} />
    </Sheet>
  );
}
