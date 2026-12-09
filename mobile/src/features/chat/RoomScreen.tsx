import * as ImageManipulator from 'expo-image-manipulator';
import { pickImage, shootImage } from '../../ui/pickers';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { Text, TextInput } from '../../ui/AppText';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../app/runtime';
import { useOutbox } from '../../data/useOutbox';
import { useResource } from '../../data/useResource';
import { isRTL, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage, StaleNote } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Button, Chip, Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { CardPicker } from './CardPicker';
import { clockTime, dayDivider, groupRuns, mergeById, pendingFor, type Msg, type Pending } from './messages';
import { RoomHeader } from './RoomHeader';
import { PhotoViewer } from './PhotoViewer';
import { chatBackground, Doodle } from './Doodle';
import * as Clipboard from 'expo-clipboard';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { toast } from '../../ui/toast';
import { playSound } from './sound';
import { VoicePlayer } from './VoicePlayer';
import { VoiceRecorder, type Recorded } from './VoiceRecorder';
import { Appear, useReduceMotion } from '../../ui/motion';
import { ForwardSheet, MessageSheet, Reactions, ReplyQuote, msgSummary, type MsgAction } from './MessageActions';

export const THEMES: Record<string, { bg: string; fg: string }> = {
  /** the foundation's accent (Branding), read when drawn */
  get lime() { return { bg: color.lime, fg: color.onAccent }; },
  ocean: { bg: '#3b82c4', fg: '#fff' }, sunset: { bg: '#f08a4b', fg: '#1b1208' },
  rose: { bg: '#e56b8a', fg: '#fff' }, violet: { bg: '#8b6bd6', fg: '#fff' }, graphite: { bg: '#3a3d38', fg: '#fff' },
};
/** The emoji of the Smiley button (the website's list). */
const EMO = ['😀', '😂', '🥹', '😍', '😊', '😉', '😎', '🤔', '😢', '😭', '😮', '😡', '👍', '👎', '👏', '🙏', '🤲', '❤️', '🔥', '🎉', '💯', '✅', '❌', '🌹', '🤝', '👌', '☝️', '🌙', '⭐', '🕌'];
const pillBtn = { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };
const KIND_ICON: Record<string, string> = { child: 'users', application: 'file', project: 'folder', payment: 'wallet', user: 'shield', report: 'file', site: 'globe' };

/** One conversation: messages, polling every 4 s while open, send text / photo / voice / a card. Offline, what you send waits on the phone and shows as "Sending…". */
export function RoomScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const path = `chat/conversations/${id}/messages`;
  const r = useResource<Msg[]>(path);
  const [extra, setExtra] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const [attach, setAttach] = useState(false);
  const [kind, setKind] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [emo, setEmo] = useState(false);   // the emoji sheet of the Smiley button
  const [viewer, setViewer] = useState<number | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const stick = useRef(true);
  const [away, setAway] = useState(false);     // scrolled more than 320 px up from the newest message: the arrow shows
  const [newCount, setNewCount] = useState(0);  // messages from others that came while reading further up
  const reduce = useReduceMotion();
  const outbox = useOutbox();
  const meta = r.meta?.conversation as { type: string; title: string; other?: { id: number; name: string; role_label?: string; avatar?: string | null }; is_group: boolean; theme?: string | null; cover?: string | null; can_delete_any?: boolean; read_only?: boolean } | undefined;
  const shareable: string[] = r.meta?.shareable ?? [];
  const [changed, setChanged] = useState<Record<number, Msg>>({});   // messages changed here (reaction, star, delete) until the next load
  const msgs = useMemo(() => mergeById(r.data ?? [], extra).map((m) => changed[m.id] ?? m), [r.data, extra, changed]);
  const [menu, setMenu] = useState<Msg | null>(null);        // long press on a message
  const [fwd, setFwd] = useState<number | null>(null);       // Forward to…
  const [reply, setReply] = useState<{ id: number; user: string; text: string } | null>(null);
  const pending = useMemo(() => pendingFor(outbox, id), [outbox, id]);
  const lastId = msgs.reduce((n, m) => Math.max(n, m.id), 0);
  // messages that were already there when the chat opened appear at once; ones that arrive or are sent afterwards slide in
  const [baseId, setBaseId] = useState<number | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- remembers the newest message once, when the history first loads
  useEffect(() => { if (r.data && baseId === null) setBaseId(r.data.reduce((n, m) => Math.max(n, m.id), 0)); }, [r.data, baseId]);
  const sounds = app.user?.preferences?.sounds !== false;
  const theme = THEMES[meta?.theme ?? 'lime'] ?? THEMES.lime;
  const title = meta ? (meta.type === 'general' ? t('chat_general') : meta.title) : '';
  const info = useResource<{ members: { name: string }[] }>(meta?.is_group ? `chat/conversations/${id}/info` : null);
  const names = (info.data?.members ?? []).map((m) => m.name.split(' ')[0]);
  const subtitle = meta?.is_group ? (names.length ? `${names.slice(0, 4).join(', ')}${names.length > 4 ? ` ${t('rm_more_people', { n: names.length - 4 })}` : ''}` : undefined) : meta?.other?.role_label;
  const headAvatar = meta?.other ? <PersonAvatar id={meta.other.id} v={meta.other.avatar} name={title} size={44} /> : <PrivateImage path={meta?.cover ? `chat/conversations/${id}/cover` : null} fallback={title.charAt(0).toUpperCase()} style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }} />;

  // new messages: every 4 seconds while the room is open and the app is in front
  useEffect(() => {
    if (!r.data || !app.online) return;
    const tick = async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const res = await app.engine.get<Msg[]>(`${path}?after_id=${lastId}`, { cache: false });
        const fresh = res.data.filter((m) => m.id > lastId);
        if (!fresh.length) return;
        setExtra((cur) => mergeById(cur, fresh));
        if (!stick.current) setNewCount((n) => n + fresh.filter((m) => !m.mine).length);   // reading further up: do not jump, count them on the arrow
        void app.engine.patchCache(path, (p) => (Array.isArray(p.data) ? { ...p, data: mergeById(p.data, fresh) } : undefined));   // keep the saved history current for offline
        playSound(fresh.some((m) => !m.mine) ? 'receive' : 'send', sounds);
      } catch { /* the next tick tries again */ }
    };
    const timer = setInterval(() => void tick(), 4000);
    return () => clearInterval(timer);
  }, [app.engine, app.online, path, lastId, r.data, sounds]);

  const onScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const n = e.nativeEvent; const fromEnd = n.contentSize.height - n.contentOffset.y - n.layoutMeasurement.height;
    stick.current = fromEnd < 160;
    const far = fromEnd > 320;
    setAway(far);
    if (!far) setNewCount(0);
  };
  const goNewest = () => { stick.current = true; setAway(false); setNewCount(0); scroll.current?.scrollToEnd({ animated: !reduce }); };
  const toEnd = () => { if (stick.current) scroll.current?.scrollToEnd({ animated: false }); };

  /** A message the server sent back after a reaction, star or delete: shown at once and kept in the saved history. */
  function setMsg(m: Msg) {
    setChanged((c) => ({ ...c, [m.id]: m }));
    void app.engine.patchCache(path, (p) => (Array.isArray(p.data) ? { ...p, data: p.data.map((x: Msg) => (x.id === m.id ? m : x)) } : undefined));
  }
  const fail = (e: any) => toast(e?.offline || !app.online ? t('chat_offline') : e?.message ?? '');
  const mpath = (mid: number) => `chat/conversations/${id}/messages/${mid}`;
  function react(m: Msg, emoji: string) {
    const mine = m.reactions?.find((x) => x.mine);
    const call = mine && mine.emoji === emoji ? app.engine.write('DELETE', `${mpath(m.id)}/reaction`, undefined, { online: true }) : app.engine.write('PUT', `${mpath(m.id)}/reaction`, { emoji }, { online: true });
    call.then((res) => { if (res.data) setMsg(res.data); }, fail);
  }
  function onAction(m: Msg, a: MsgAction) {
    if (a === 'reply') setReply({ id: m.id, user: m.mine ? t('mx_you') : (m.user || m.external_name || ''), text: msgSummary(m) });
    else if (a === 'copy') void Clipboard.setStringAsync(m.body ?? '').then(() => toast(t('mx_copied')), () => undefined);
    else if (a === 'fwd') setFwd(m.id);
    else if (a === 'star') app.engine.write(m.starred ? 'DELETE' : 'PUT', `${mpath(m.id)}/star`, undefined, { online: true }).then((res) => { if (res.data) setMsg(res.data); }, fail);
    else if (a === 'del') Alert.alert(t('mx_del'), t('mx_del_q'), [{ text: t('cancel'), style: 'cancel' }, { text: t('mx_del'), style: 'destructive', onPress: () => { app.engine.write('DELETE', mpath(m.id), undefined, { online: true }).then((res) => { if (res.data) setMsg(res.data); }, fail); } }]);
  }

  async function sendText(like = false) {
    const text = like && !draft.trim() ? '\u{1F44D}' : draft.trim();   // the thumbs-up sends a 👍 at once
    if (!text) return;
    setErr(''); if (!like) setDraft('');
    try {
      const res = await app.engine.write('POST', path, { body: text, ...(reply && !like ? { reply_to: reply.id } : {}) }, { label: `${title}: ${text.slice(0, 40)}` });
      if (!like) setReply(null);
      stick.current = true;
      if (!res.queued && res.data) { setExtra((cur) => mergeById(cur, [res.data])); playSound('send', sounds); r.reload(); }
    } catch (e: any) { if (!like) setDraft(text); setErr(e?.message ?? ''); }
  }
  async function sendCard(card: Record<string, unknown>) {
    setErr('');
    try {
      const res = await app.engine.write('POST', path, { card }, { label: `${title}: ${t(`k_${card.kind}`)}` });
      stick.current = true;
      if (!res.queued && res.data) { setExtra((cur) => mergeById(cur, [res.data])); r.reload(); }
    } catch (e: any) { setErr(e?.message ?? ''); }
  }
  async function sendFile(file: { uri: string; name: string; type: string }, fields: Record<string, unknown>, label: string) {
    setErr('');
    try {
      const kept = await app.keepFile(file.uri, file.name);
      const res = await app.engine.write('POST', `chat/conversations/${id}/files`, fields, { label: `${title}: ${label}`, files: [{ field: 'file', uri: kept, name: file.name, type: file.type }] });
      stick.current = true;
      if (!res.queued && res.data) { setExtra((cur) => mergeById(cur, [res.data])); playSound('send', sounds); r.reload(); }
    } catch (e: any) { setErr(e?.message ?? ''); }
  }
  async function sendPhoto(camera: boolean) {
    setAttach(false); setErr('');
    try {
      const a = camera ? await shootImage({ quality: 0.9 }) : await pickImage();
      if (!a) return;
      const ctx = ImageManipulator.ImageManipulator.manipulate(a.uri);
      const big = Math.max(a.width, a.height) > 1600;                                  // the server keeps at most 1600 px and 4 MB
      const img = await (big ? (a.width >= a.height ? ctx.resize({ width: 1600 }) : ctx.resize({ height: 1600 })) : ctx).renderAsync();
      const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.8 });
      const text = draft.trim();
      if (text) setDraft('');
      await sendFile({ uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' }, { kind: 'image', ...(text ? { body: text } : {}) }, t('rm_photo_msg'));
    } catch { setErr(t('p_photo_bad')); }
  }
  async function sendVoice(rec: Recorded) {
    setRecording(false);
    await sendFile({ uri: rec.uri, name: 'voice.m4a', type: 'audio/mp4' }, { kind: 'audio', ms: Math.round(rec.ms), ...(rec.peaks ? { peaks: rec.peaks } : {}) }, t('rm_voice_msg'));
  }

  /** Tap a person in a group to talk to them on their own. */
  async function openDirect(userId: number) {
    try { const res = await app.engine.write('POST', 'chat/direct', { user_id: userId }, { online: true }); nav.replace({ name: 'room', id: res.data.id }); }
    catch (e: any) { setErr(e?.offline ? t('chat_offline') : e?.message ?? ''); }
  }
  function openCard(c: NonNullable<Msg['card']>) {
    const target = c.href ? /[?&]id=(\d+)/.exec(c.href)?.[1] : undefined;
    if (c.kind === 'child' && target) nav.push({ name: 'person', id: Number(target) });
    else if (c.kind === 'application' && target) nav.push({ name: 'application', id: Number(target) });
    else if (c.kind === 'project') nav.openSection('projects');
    else if (c.kind === 'payment') nav.openSection('payments');
    else if (c.kind === 'report') nav.openSection('reports');
    else if (c.kind === 'user' && app.can('users.manage')) nav.openSection('users');
    else if (c.kind === 'site' && app.can('site.edit')) nav.openSection('website');
  }

  const runs = groupRuns(msgs);
  const [nowDate] = useState(() => new Date());
  const group = meta?.type === 'group' || meta?.type === 'general';
  // received bubbles are white with a hairline shadow so they read well on the pattern (UPDATE-157); sent ones keep the chat colour
  const bubble = (mine: boolean) => ({ backgroundColor: mine ? theme.bg : '#ffffff', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '86%' as const,
    ...(mine ? {} : { shadowColor: '#000000', shadowOpacity: 0.07, shadowRadius: 1, shadowOffset: { width: 0, height: 1 }, elevation: 1 }) });
  const bg = chatBackground(meta?.theme);
  const ink = (mine: boolean) => (mine ? theme.fg : color.ink);

  const cardView = (c: NonNullable<Msg['card']>, mine: boolean) => {
    const live = !c.gone && c.access;
    return (
      <Pressable key="card" disabled={!live} onPress={() => openCard(c)} accessibilityRole={live ? 'button' : 'text'} style={[bubble(mine), { flexDirection: 'row', alignItems: 'center', gap: 8, opacity: live ? 1 : 0.7 }]}>
        <Icon name={KIND_ICON[c.kind] || 'file'} size={20} tint={ink(mine)} />
        <View style={{ flexShrink: 1 }}>
          <Text style={{ fontSize: 11, color: ink(mine), opacity: 0.7 }}>{t(`k_${c.kind}`)}</Text>
          {live && c.label ? <Text style={{ fontWeight: '700', color: ink(mine) }}>{c.label}</Text> : null}
          {c.sub ? <Text style={{ fontSize: 12, color: ink(mine) }}>{c.sub}</Text> : null}
          {!live ? <Text style={{ fontSize: 12, color: ink(mine) }}>{t(c.gone ? 'chat_gone' : 'chat_noaccess')}</Text> : null}
        </View>
      </Pressable>
    );
  };

  const timeOf = (m: Msg) => clockTime(m.at, locale());
  /** One message. `stamp` is true for the last bubble of a run: its time sits in the bottom corner. */
  function messageView(m: Msg, stamp: boolean) {
    const time = stamp ? <Text style={{ fontSize: 11, color: ink(m.mine), opacity: 0.6, alignSelf: 'flex-end', marginTop: 2 }}>{m.starred ? '★ ' : ''}{timeOf(m)}</Text> : null;
    const hold = { onLongPress: () => setMenu(m), delayLongPress: 350 };
    if (m.deleted) {
      return (
        <View key={m.id} style={{ alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
          <View testID={`deleted-${m.id}`} style={[bubble(false), { backgroundColor: 'transparent' }]}><Text style={{ color: color.muted, fontStyle: 'italic', fontSize: 15 }}>{t('mx_deleted')}</Text></View>
        </View>
      );
    }
    const head = m.forwarded || m.reply ? (
      <>
        {m.forwarded ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: 0.7, marginBottom: 2 }}><Icon name="fwd" size={13} tint={ink(m.mine)} /><Text style={{ fontSize: 12, fontStyle: 'italic', color: ink(m.mine) }}>{t('mx_forwarded')}</Text></View> : null}
        {m.reply ? <ReplyQuote r={m.reply} ink={ink(m.mine)} /> : null}
      </>
    ) : null;
    return (
      <Appear key={m.id} animate={baseId !== null && m.id > baseId} style={{ gap: 4, alignItems: m.mine ? 'flex-end' : 'flex-start' }}>
        {head && !m.body ? <View style={bubble(m.mine)}>{head}</View> : null}
        {m.card ? <Pressable accessibilityRole="button" accessibilityLabel={t(`k_${m.card.kind}`)} {...hold}>{cardView(m.card, m.mine)}</Pressable> : null}
        {m.file?.kind === 'image' ? (
          <Pressable testID={`img-${m.id}`} accessibilityRole="button" accessibilityLabel={t('rm_photo_msg')} onPress={() => setViewer(m.id)} {...hold}>
            <PrivateImage path={`chat/conversations/${id}/messages/${m.id}/file`} style={{ width: 220, height: 220, borderRadius: 18, overflow: 'hidden' }} />
          </Pressable>
        ) : null}
        {m.file?.kind === 'audio' ? <Pressable testID={`voice-${m.id}`} accessibilityRole="button" accessibilityLabel={t('mx_voice')} {...hold} style={bubble(m.mine)}><VoicePlayer cid={id} id={m.id} ms={m.file.ms} peaks={m.file.peaks} />{time}</Pressable> : null}
        {m.body ? (
          <Pressable testID={`msg-${m.id}`} accessibilityRole="text" {...hold} accessibilityLabel={m.body} accessibilityHint={t('rm_msg_hint')} style={bubble(m.mine)}>
            {head}
            <Text style={{ color: ink(m.mine), fontSize: 16 }}>{m.body}</Text>
            {time}
          </Pressable>
        ) : null}
        {stamp && !m.body && m.file?.kind !== 'audio' ? <Text style={{ fontSize: 11, color: color.muted }}>{m.starred ? '★ ' : ''}{timeOf(m)}</Text> : null}
        <Reactions m={m} onTap={(e) => { if (!meta?.read_only) react(m, e); }} />
      </Appear>
    );
  }

  function pendingView(p: Pending) {
    return (
      <Appear key={p.id} style={{ alignItems: 'flex-end', gap: 4 }}>
      <View testID={`pending-${p.kind}`} style={{ alignItems: 'flex-end', gap: 4 }}>
        {p.kind === 'audio' ? <View style={bubble(true)}><VoicePlayer cid={id} localUri={p.uri} ms={p.ms} peaks={p.peaks} /></View> : null}
        {p.kind === 'image' && p.uri ? <Image source={{ uri: p.uri }} style={{ width: 200, height: 200, borderRadius: 16, opacity: 0.7 }} contentFit="cover" accessibilityLabel={t('rm_photo_msg')} /> : null}
        {p.kind === 'card' ? <View style={bubble(true)}><Text style={{ color: ink(true) }}>{t('rm_share')}</Text></View> : null}
        {p.body ? <View style={[bubble(true), { opacity: 0.7 }]}><Text style={{ color: ink(true), fontSize: 16 }}>{p.body}</Text></View> : null}
        {p.status === 'failed' ? (
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Chip text={p.error || t('c_failed', { n: 1 })} kind="bad" />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Button kind="ghost" title={t('retry')} onPress={() => void app.engine.retry(p.id)} />
              <Button kind="ghost" title={t('discard')} onPress={() => void app.engine.discard(p.id)} />
            </View>
          </View>
        ) : <Text style={{ fontSize: 11, color: color.muted }}>{t('rm_sending')}</Text>}
      </View>
      </Appear>
    );
  }

  if (!r.data) return <View style={{ flex: 1 }}><BackBar title={title || t('n_chat')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? t('chat_gone')} />}</View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}>
      <RoomHeader title={title} subtitle={subtitle} avatar={headAvatar} onBack={nav.pop} onInfo={meta?.is_group ? () => nav.push({ name: 'chatInfo', id }) : undefined} />
      <View style={{ paddingHorizontal: space.lg }}><StaleNote stale={r.stale} /></View>
      <ScrollView testID="roomScroll" ref={scroll} onScroll={onScroll} scrollEventThrottle={64} onContentSizeChange={toEnd} contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <Doodle />
        {msgs.length === 0 && pending.length === 0 ? <Text style={{ color: color.muted, textAlign: 'center', padding: space.xl }}>{t('chat_empty')}</Text> : null}
        {runs.map((run) => (
          <View key={run.items[0].id} style={{ gap: 4 }}>
            {run.day ? <Text testID="dayDivider" style={{ alignSelf: 'center', color: '#4a4f46', fontSize: 12, fontWeight: '600', backgroundColor: 'rgba(255,255,255,0.82)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, marginVertical: 8, overflow: 'hidden' }}>{dayDivider(run.items[0].at, nowDate, locale(), { today: t('chat_today'), yesterday: t('chat_yesterday') })}</Text> : null}
            {run.system ? (
              <Text testID="systemLine" style={{ alignSelf: 'center', color: '#4a4f46', fontSize: 12, backgroundColor: 'rgba(255,255,255,0.82)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, textAlign: 'center', overflow: 'hidden', maxWidth: '90%' }}>{run.items[0].body}</Text>
            ) : (
              <>
                {!run.mine && group ? (
                  <Pressable testID={`dm-${run.userId}`} disabled={run.guest || !app.can('chat.use') || !app.online || run.userId < 0} accessibilityRole="button" accessibilityLabel={t('rm_dm', { n: run.user ?? '' })} onPress={() => void openDirect(run.userId)}>
                    <Text style={{ color: color.text, fontSize: 13, fontWeight: '700' }}>{run.user}</Text>
                  </Pressable>
                ) : null}
                {run.items.map((m, i) => messageView(m, i === run.items.length - 1))}
              </>
            )}
          </View>
        ))}
        {pending.map(pendingView)}
      </ScrollView>
      <ToNewest show={away} count={newCount} onPress={goNewest} reduce={reduce} />

      {err ? <View style={{ paddingHorizontal: space.lg }}><Banner kind="bad" text={err} /></View> : null}
      {meta?.read_only ? (
        <View style={{ padding: space.lg, paddingBottom: Math.max(space.lg, insets.bottom) }}>
          <Text testID="readOnly" style={{ color: color.muted, textAlign: 'center', fontSize: 14 }}>{t('rm_readonly')}</Text>
        </View>
      ) : recording ? <VoiceRecorder onSend={sendVoice} onClose={() => setRecording(false)} onError={setErr} /> : (
        <View>
        {reply ? (
          <View testID="replyBar" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.md, marginTop: space.xs, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: 14, backgroundColor: color.soft }}>
            <Icon name="reply" size={16} tint={color.text} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: color.text }}>{t('mx_replying', { n: reply.user })}</Text>
              <Text numberOfLines={1} style={{ fontSize: 13, color: color.muted }}>{reply.text}</Text>
            </View>
            <Pressable testID="replyCancel" accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={() => setReply(null)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={18} tint={color.text} /></Pressable>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.sm, paddingBottom: Math.max(space.md, insets.bottom) }}>
          {/* one rounded pill in the accent colour: Plus, the message field, Smiley and Mic (UPDATE-146); photos are in the Plus menu */}
          <View testID="composer" style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: color.lime, borderRadius: 26, paddingHorizontal: 4 }}>
            <Pressable testID="attach" accessibilityRole="button" accessibilityLabel={t('chat_attach')} onPress={() => setAttach(true)} style={pillBtn}><Icon name="plus" size={22} tint={color.onAccent} /></Pressable>
            <TextInput testID="message" value={draft} onChangeText={setDraft} multiline maxLength={2000} placeholder={t('chat_type')} placeholderTextColor={`${color.onAccent}B3`} accessibilityLabel={t('chat_type')}
              style={{ flex: 1, minHeight: 44, maxHeight: 130, paddingHorizontal: 6, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: color.onAccent, borderWidth: 0, backgroundColor: 'transparent', textAlign: isRTL() ? 'right' : 'left' }} />
            <Pressable testID="emoji" accessibilityRole="button" accessibilityLabel={t('mx_more')} onPress={() => setEmo(true)} style={pillBtn}><Icon name="smile" size={22} tint={color.onAccent} /></Pressable>
            <Pressable testID="mic" accessibilityRole="button" accessibilityLabel={t('rm_voice')} onPress={() => setRecording(true)} style={pillBtn}><Icon name="mic" size={22} tint={color.onAccent} /></Pressable>
          </View>
          <Appear key={draft.trim() ? 'send' : 'like'} rise={0} from={0.6}>
            {draft.trim() ? (
              <Pressable testID="send" accessibilityRole="button" accessibilityLabel={t('chat_send')} onPress={() => void sendText()} style={[round, { backgroundColor: color.lime, borderWidth: 0 }]}><Icon name="send" size={20} tint={color.onAccent} /></Pressable>
            ) : (
              <Pressable testID="like" accessibilityRole="button" accessibilityLabel={t('rm_like')} onPress={() => void sendText(true)} style={[round, { borderWidth: 0, backgroundColor: 'transparent' }]}><Icon name="thumb" size={24} tint={color.ink} /></Pressable>
            )}
          </Appear>
        </View>
        </View>
      )}

      <Sheet visible={emo} title={t('mx_more')} onClose={() => setEmo(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {EMO.map((e) => <Pressable key={e} testID={`emo-${e}`} accessibilityRole="button" accessibilityLabel={e} onPress={() => { setDraft((d) => d + e); setEmo(false); }} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14 }}><Text style={{ fontSize: 28 }}>{e}</Text></Pressable>)}
        </View>
      </Sheet>

      <MessageSheet msg={menu} readOnly={!!meta?.read_only} canDeleteAny={!!meta?.can_delete_any} onReact={react} onAction={onAction} onClose={() => setMenu(null)} />
      <ForwardSheet msgId={fwd} cid={id} onClose={() => setFwd(null)} />

      <Sheet visible={attach} title={t('chat_attach')} onClose={() => setAttach(false)}>
        <Row icon="camera" title={t('rm_photo_item')} subtitle={t('rm_photo_sub')} onPress={() => void sendPhoto(false)} />
        <Row icon="camera" title={t('at_cam_file')} onPress={() => void sendPhoto(true)} />
        {shareable.length ? <Text style={{ color: color.muted, marginTop: space.md }}>{t('rm_share')}</Text> : null}
        {shareable.map((k) => <Row key={k} icon={KIND_ICON[k] || 'file'} title={t(`k_${k}`)} onPress={() => { setAttach(false); if (k === 'site') void sendCard({ kind: 'site' }); else setKind(k); }} />)}
      </Sheet>
      {kind ? <CardPicker kind={kind} onClose={() => setKind(null)} onPick={(card) => { setKind(null); void sendCard(card); }} /> : null}

      {viewer !== null ? <PhotoViewer cid={id} startId={viewer} photos={msgs.filter((m) => m.file?.kind === 'image').map((m) => ({ id: m.id, user: m.user ?? m.external_name, mine: m.mine, at: m.at }))} onClose={() => setViewer(null)} /> : null}
    </KeyboardAvoidingView>
  );
}
const round = { width: 44, height: 44, borderRadius: 22, backgroundColor: color.fill, borderWidth: 0, borderColor: 'transparent', alignItems: 'center' as const, justifyContent: 'center' as const };

/** The round arrow to the newest message (UPDATE-157): above the type bar on the end side, with a red count of messages that came while reading up. */
function ToNewest({ show, count, onPress, reduce }: { show: boolean; count: number; onPress: () => void; reduce: boolean }) {
  const [a] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(a, { toValue: show ? 1 : 0, duration: reduce ? 0 : 200, useNativeDriver: true }).start(); }, [show, a, reduce]);
  return (
    <View pointerEvents="box-none" style={{ height: 0, zIndex: 3 }}>
      <Animated.View testID="toNewestWrap" pointerEvents={show ? 'auto' : 'none'} accessibilityElementsHidden={!show} importantForAccessibility={show ? 'auto' : 'no-hide-descendants'} style={{ position: 'absolute', end: 14, bottom: 14, opacity: a,
        transform: reduce ? [] : [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
        <Pressable testID="toNewest" accessibilityRole="button" accessibilityLabel={t('rm_latest')} onPress={onPress}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
          <Icon name="down" size={22} stroke={2.2} />
          {count ? (
            <View testID="newCount" style={{ position: 'absolute', top: -8, end: -6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#ffffff', fontSize: 11.5, fontWeight: '700' }}>{count > 99 ? '99+' : String(count)}</Text>
            </View>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}
