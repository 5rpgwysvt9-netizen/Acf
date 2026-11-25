import { pickImage } from '../../ui/pickers';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage, Segmented } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Chip, Field, Group, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { cropTo34 } from '../orphans/photo';
import { THEMES } from './RoomScreen';
import { PhotoViewer } from './PhotoViewer';
import type { Msg } from './messages';
import { PullRefresh } from '../../ui/PullRefresh';
import { PersonAvatar } from '../../ui/PersonAvatar';

interface Member { id: number; name: string; avatar?: string | null; role_label: string; department?: string | null; guest?: boolean; owner?: boolean; kind?: string }
interface Info { id: number; type: 'general' | 'group' | 'direct'; title: string; theme: string | null; cover: string | null; themes: string[]; can_manage: boolean; me: number; members: Member[] }

/** Group settings: cover, name, theme, members (add, remove), leave. Needs a connection. Only the group's owner and the President can change them. */
export function ChatInfoScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const r = useResource<Info>(`chat/conversations/${id}/info`);
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState(0);
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const media = useResource<Msg[]>(`chat/conversations/${id}/messages`);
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

  const shownName = d.type === 'general' ? t('ci_general') : d.title;
  const photos = (media.data ?? []).filter((m) => m.file?.kind === 'image');
  const voices = (media.data ?? []).filter((m) => m.file?.kind === 'audio');
  const soon = (key: string, icon: string, label: string) => (
    <View style={{ alignItems: 'center', gap: 6, width: 78 }}>
      <Pressable testID={`soon-${key}`} accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel={`${label}: ${t('soon')}`} onPress={() => toast(t('soon'))}
        style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center', opacity: 0.45 }}><Icon name={icon} size={22} /></Pressable>
      <Text style={{ fontSize: 13, color: color.muted }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('ci_title')} onBack={nav.pop} />
      <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Pressable testID="infoPhoto" disabled={!(man && grp)} accessibilityRole="button" accessibilityLabel={t('ci_cover_set')} onPress={() => void setCover()}>
            <PrivateImage path={d.cover ? `chat/conversations/${id}/cover` : null} fallback={shownName.charAt(0).toUpperCase()} style={{ width: 110, height: 110, borderRadius: 55, overflow: 'hidden' }} />
          </Pressable>
          <Pressable testID="infoName" disabled={!(man && grp)} accessibilityRole={man && grp ? 'button' : 'header'} onPress={() => { setName(d.title); setEditName(true); }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: color.ink, textAlign: 'center' }}>{shownName}</Text>
          </Pressable>
          <Text style={{ fontSize: 16, color: color.muted }}>{t('ci_group_n', { kind: d.type === 'general' ? t('ci_general') : t('ci_kind_group'), n: d.members.length })}</Text>
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.lg }}>
          {soon('search', 'search', t('ci_search'))}
          {soon('call', 'phone', t('ci_call'))}
          {soon('status', 'pulse', t('ci_status'))}
        </View>

        <Segmented options={[t('ci_tab_members'), t('ci_tab_media'), t('ci_tab_settings')]} value={tab} onChange={setTab} />

        {tab === 0 ? (
          <View style={{ gap: space.md }}>
            {man && grp ? <Button testID="addMembers" kind="ghost" title={`+ ${t('ci_add')}`} onPress={() => setAdding(true)} /> : null}
            <Group>
              {d.members.map((m) => (
                <Row key={m.id} left={<PersonAvatar id={m.id} v={m.avatar} name={m.name} size={44} />} title={m.name} subtitle={`${m.guest ? t(m.role_label === 'Orphan' ? 'ci_k_orphan' : 'ci_k_family') : m.role_label}${m.department ? ` · ${m.department}` : ''}`}
                  trailing={m.owner ? <Chip text={t('ci_admin')} kind="ok" /> : man && grp && m.id !== d.me ? <Button kind="ghost" title="×" onPress={() => removeMember(m)} /> : undefined} />
              ))}
            </Group>
          </View>
        ) : null}

        {tab === 1 ? (
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Chip testID="mediaPhotos" text={`${t('ci_media_photos')} ${photos.length}`} />
              <Chip testID="mediaVoice" text={`${t('ci_media_voice')} ${voices.length}`} />
            </View>
            {photos.length === 0 && voices.length === 0 ? <Body muted>{t('ci_media_none')}</Body> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                {photos.map((m) => (
                  <Pressable key={m.id} testID={`media-${m.id}`} accessibilityRole="button" accessibilityLabel={t('rm_photo_msg')} onPress={() => setViewerAt(m.id)} style={{ width: '32.5%', aspectRatio: 1 }}>
                    <PrivateImage path={`chat/conversations/${id}/messages/${m.id}/file`} style={{ width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden' }} />
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : null}

        {tab === 2 ? (
          <View style={{ gap: space.lg }}>
            <Group header={t('ci_title')}>
              <Row title={t('ci_name')} subtitle={shownName} onPress={man && grp ? () => { setName(d.title); setEditName(true); } : undefined} />
              <Row testID="exportChat" title={t('ci_export')} subtitle={t('soon')} onPress={() => toast(t('soon'))} />
            </Group>
            {!man ? <Body muted>{t('ci_view_only')}</Body> : null}
            {grp ? (
              <Card>
                <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ci_cover')}</Text>
                {man ? (
                  <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
                    <View style={{ flex: 1 }}><Button kind="ghost" title={t('ci_cover_set')} onPress={() => void setCover()} /></View>
                    {d.cover ? <View style={{ flex: 1 }}><Button kind="ghost" title={t('ci_cover_rm')} onPress={() => { app.engine.write('DELETE', `chat/conversations/${id}/cover`, undefined, { online: true }).then(r.reload, fail); }} /></View> : null}
                  </View>
                ) : null}
              </Card>
            ) : null}
            <Card>
              <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ci_theme')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
                {d.themes.map((k) => (
                  <Pressable key={k} testID={`theme-${k}`} disabled={!man} accessibilityRole="button" accessibilityLabel={t(`th_${k}`)} accessibilityState={{ selected: (d.theme ?? 'lime') === k }} onPress={() => void patch({ theme: k }, 'ci_saved')}
                    style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: THEMES[k]?.bg ?? color.lime, borderWidth: (d.theme ?? 'lime') === k ? 3 : 0, borderColor: color.ink, opacity: man ? 1 : 0.5 }} />
                ))}
              </View>
            </Card>
            {grp ? <Button testID="leave" kind="danger" title={t('ci_leave')} onPress={leave} /> : null}
          </View>
        ) : null}
      </ScrollView>

      {viewerAt !== null ? <PhotoViewer cid={id} startId={viewerAt} photos={photos.map((m) => ({ id: m.id, user: m.user ?? m.external_name, mine: m.mine, at: m.at }))} onClose={() => setViewerAt(null)} /> : null}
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
