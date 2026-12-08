import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import type { Msg } from './messages';

/** The six quick reactions of the web app, then the longer list behind "More emoji". */
export const QUICK = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const MORE = ['👏', '🔥', '🎉', '🤲', '💯', '😍', '🤝', '😊', '😭', '👌', '✅', '❌', '🌹', '☝️'];

export type MsgAction = 'reply' | 'fwd' | 'copy' | 'star' | 'del';

/** What a long press may offer for this message (same rules as the web app). */
export function actionsFor(m: Msg, o: { readOnly?: boolean; canDeleteAny?: boolean }): MsgAction[] {
  if (m.deleted || m.is_system) return [];
  const out: MsgAction[] = [];
  if (!o.readOnly) out.push('reply');
  out.push('fwd');
  if (m.body) out.push('copy');
  out.push('star');
  if ((m.mine && !o.readOnly) || o.canDeleteAny) out.push('del');
  return out;
}

const LABEL: Record<MsgAction, string> = { reply: 'mx_reply', fwd: 'mx_fwd', copy: 'mx_copy', star: 'mx_star', del: 'mx_del' };
const ICON: Record<MsgAction, string> = { reply: 'reply', fwd: 'fwd', copy: 'copy', star: 'star', del: 'trash' };

/** Long press on a message: the reaction bar, then Reply, Forward, Copy, Star and Delete. */
export function MessageSheet({ msg, readOnly, canDeleteAny, onReact, onAction, onClose }: {
  msg: Msg | null; readOnly?: boolean; canDeleteAny?: boolean;
  onReact: (m: Msg, emoji: string) => void; onAction: (m: Msg, a: MsgAction) => void; onClose: () => void;
}) {
  const [wide, setWide] = useState(false);
  const m = msg;
  const mine = m?.reactions?.find((r) => r.mine)?.emoji;
  const acts = m ? actionsFor(m, { readOnly, canDeleteAny }) : [];
  const emojis = wide ? [...QUICK, ...MORE] : QUICK;
  const close = () => { setWide(false); onClose(); };
  return (
    <Sheet visible={!!m} title={t('rm_msg')} onClose={close}>
      {m && !m.deleted && !readOnly ? (
        <ScrollView horizontal={!wide} contentContainerStyle={{ flexDirection: 'row', flexWrap: wide ? 'wrap' : 'nowrap', gap: 4, paddingBottom: space.sm }} showsHorizontalScrollIndicator={false}>
          {emojis.map((e) => (
            <Pressable key={e} testID={`rx-${e}`} accessibilityRole="button" accessibilityLabel={e} accessibilityState={{ selected: mine === e }} onPress={() => { close(); onReact(m, e); }}
              style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: mine === e ? color.soft : 'transparent' }}>
              <Text style={{ fontSize: 26 }}>{e}</Text>
            </Pressable>
          ))}
          {!wide ? (
            <Pressable testID="rx-more" accessibilityRole="button" accessibilityLabel={t('mx_more')} onPress={() => setWide(true)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.soft }}>
              <Icon name="plus" size={20} />
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}
      {m ? acts.map((a) => <Row key={a} testID={`mx-${a}`} icon={ICON[a]} title={t(a === 'star' && m.starred ? 'mx_unstar' : LABEL[a])} onPress={() => { close(); onAction(m, a); }} />) : null}
    </Sheet>
  );
}

/** Forward to…: every chat that is not read-only. */
export function ForwardSheet({ msgId, cid, onClose }: { msgId: number | null; cid: number; onClose: () => void }) {
  const app = useApp();
  const [rows, setRows] = useState<{ id: number; type: string; title: string; read_only?: boolean }[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (msgId === null) return;
    let live = true;
    app.engine.get<{ id: number; type: string; title: string; read_only?: boolean }[]>('chat/conversations', { cache: false })
      .then((r) => { if (live) setRows((r.data ?? []).filter((c) => !c.read_only)); }, () => { if (live) setRows([]); });
    return () => { live = false; };
  }, [msgId, app.engine]);
  async function go(to: number) {
    if (msgId === null || busy) return;
    setBusy(true);
    try { await app.engine.write('POST', `chat/conversations/${cid}/messages/${msgId}/forward`, { to: [to] }, { online: true }); toast(t('mx_fwd_done')); onClose(); }
    catch (e: any) { toast(e?.offline ? t('chat_offline') : e?.message ?? ''); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible={msgId !== null} title={t('mx_fwd_to')} onClose={() => { setRows(null); onClose(); }}>
      {rows === null ? <Text style={{ color: color.muted }}>{t('loading')}</Text> : rows.length === 0 ? <Text style={{ color: color.muted }}>{t('mx_fwd_none')}</Text>
        : rows.map((c) => <Row key={c.id} testID={`fwd-${c.id}`} icon={c.type === 'direct' ? 'user' : 'users'} title={c.type === 'general' ? t('chat_general') : c.title} onPress={() => void go(c.id)} />)}
    </Sheet>
  );
}

/** The reaction chips under a message; tapping one adds or removes my reaction. */
export function Reactions({ m, onTap }: { m: Msg; onTap: (emoji: string) => void }) {
  if (!m.reactions?.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: -2 }}>
      {m.reactions.map((r) => (
        <Pressable key={r.emoji} testID={`rxc-${m.id}-${r.emoji}`} accessibilityRole="button" accessibilityLabel={`${r.emoji} ${r.count}`} accessibilityState={{ selected: !!r.mine }} onPress={() => onTap(r.emoji)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, minHeight: 28, borderRadius: 14, backgroundColor: r.mine ? color.soft : color.card, borderWidth: 1, borderColor: r.mine ? color.lime : color.line }}>
          <Text style={{ fontSize: 14 }}>{r.emoji}</Text>
          {r.count > 1 ? <Text style={{ fontSize: 12, color: color.text, fontWeight: '600' }}>{r.count}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** The quoted message inside a reply. */
export function ReplyQuote({ r, ink }: { r: NonNullable<Msg['reply']>; ink: string }) {
  const txt = r.deleted ? t('mx_deleted') : r.body || (r.kind === 'image' ? t('mx_photo') : r.kind === 'audio' ? t('mx_voice') : r.kind ? t(`k_${r.kind}`) : '');
  return (
    <View style={{ borderLeftWidth: 3, borderLeftColor: ink, opacity: 0.8, paddingLeft: 8, marginBottom: 4 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: ink }}>{r.user ?? ''}</Text>
      <Text numberOfLines={2} style={{ fontSize: 13, color: ink }}>{txt}</Text>
    </View>
  );
}

/** A short label for a message (the reply bar above the composer). */
export function msgSummary(m: Msg): string {
  return m.body || (m.file ? t(m.file.kind === 'image' ? 'mx_photo' : m.file.kind === 'audio' ? 'mx_voice' : `k_${m.file.kind}`) : m.card ? t(`k_${m.card.kind}`) : '');
}
