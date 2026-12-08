import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import type { FileRef } from '../../data/types';
import { useResource } from '../../data/useResource';
import { t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { FilePick } from '../../ui/FilePick';
import { StatusScreen } from '../../ui/StatusScreen';
import { Timeline, TimelineItem } from '../../ui/Timeline';
import { Banner, Body, Button, Card, Chip, H1, Row } from '../../ui/kit';
import { pickDocument } from '../../ui/pickers';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface Found { id: string; name: string; version: string; build: string; current_build: string; notes?: string | null; add: number; change: number; delete: number; database_changes?: boolean; files: { path: string; op: string }[] }
interface History { id: string; name: string; version: string; build: string; at: string; status: 'applied' | 'undone' | 'failed'; error?: string }
const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };

/** Updates (System Admin): the server's version and history, undo the last one, and upload a signed patch (the .zip and its .sig). The Signer tool stays on a computer: a signing key never goes on a phone. Needs a connection. */
export function UpdatesScreen() {
  const app = useApp();
  const r = useResource<{ build: string; key_fingerprint: string; website_folder_found: boolean; undo_id: string | null; history: History[] }>('system/updates', { cache: false });
  const [zip, setZip] = useState<(FileRef & { size?: number }) | null>(null);
  const [sig, setSig] = useState<(FileRef & { size?: number }) | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [more, setMore] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const d = r.data;
  const msg = (e: any) => (e?.offline ? t('need_conn') : e?.message ?? '');

  async function pick(kind: 'zip' | 'sig') {
    const a = await pickDocument(kind === 'zip' ? ['application/zip', 'application/x-zip-compressed', '*/*'] : '*/*');
    if (!a) return;
    const ref: FileRef & { size?: number } = { field: kind === 'zip' ? 'patch' : 'signature', uri: a.uri, name: a.name || (kind === 'zip' ? 'patch.zip' : 'patch.sig'), type: a.mimeType || 'application/octet-stream', size: a.size };
    if (kind === 'zip') setZip(ref); else setSig(ref);
    setFound(null); setDone(null); setErr('');
  }
  async function check() {
    setErr(''); setFound(null);
    if (!zip || !sig) { setErr(t('upd_need_both')); return; }
    setBusy('check');
    try { const res = await app.engine.write('POST', 'system/updates/check', {}, { online: true, files: [zip, sig] }); setFound(res.data); } catch (e) { setErr(msg(e)); } finally { setBusy(''); }
  }
  async function auto() {
    setErr(''); setFound(null);
    if (!zip) { setErr(t('upd_pick_one')); return; }
    setBusy('auto');
    try { const res = await app.engine.write('POST', 'system/updates/auto', {}, { online: true, files: sig ? [zip, sig] : [zip] }); setDone(t('upd_done', { v: res.data.version })); r.reload(); } catch (e) { setErr(msg(e)); } finally { setBusy(''); }
  }
  async function apply() {
    if (!found) return;
    setBusy('apply'); setErr('');
    try { await app.engine.write('POST', `system/updates/${found.id}/apply`, {}, { online: true }); setFound(null); setDone(t('upd_ok')); r.reload(); } catch (e) { setErr(msg(e)); } finally { setBusy(''); }
  }
  function undo(id: string) {
    Alert.alert(t('upd_undo_q'), '', [{ text: t('cancel'), style: 'cancel' }, { text: t('upd_undo'), style: 'destructive', onPress: () => {
      app.engine.write('POST', `system/updates/${id}/undo`, {}, { online: true }).then(() => { toast(t('upd_undone')); r.reload(); }, (e) => toast(msg(e)));
    } }]);
  }

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }}>
      <H1>{t('upd_title')}</H1>
      <Body muted>{t('upd_note')}</Body>
      {!d ? (r.loading ? <Loading /> : <StatusScreen text={app.online ? r.error : null} onRetry={r.reload} />) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, columnGap: 32 }}>
            <View><Text style={{ fontSize: 13, color: color.muted }}>{t('upd_build')}</Text><Text style={{ fontWeight: '700', color: color.ink }}>{d.build}</Text></View>
            <View style={{ flexShrink: 1 }}><Text style={{ fontSize: 13, color: color.muted }}>{t('upd_key')}</Text><Text style={{ fontWeight: '700', color: color.ink }}>{d.key_fingerprint}</Text></View>
          </View>
          {!d.website_folder_found ? <Body muted>{t('upd_no_site')}</Body> : null}
          <View>
            <FilePick testID="pickZip" types={['.zip']} file={zip} onPress={() => void pick('zip')} />
            {err ? <View style={{ marginBottom: space.sm }}><Banner kind="bad" text={err} /></View> : null}
            <Button testID="updAuto" title={busy === 'auto' ? t('upd_auto_busy') : t('upd_auto')} onPress={() => void auto()} busy={busy === 'auto'} disabled={!app.online || !!busy} />
            <Body muted style={{ marginTop: space.sm, fontSize: 14 }}>{t('upd_one_note')}</Body>
            <Pressable testID="updMore" accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore((v) => !v)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: space.sm, marginTop: space.sm }}>
              <Text style={{ color: color.muted, fontSize: 18, width: 14 }}>{more ? '▾' : '▸'}</Text>
              <Text style={{ flex: 1, fontSize: 14, color: color.text }}>{t('upd_sig_opt')}</Text>
            </Pressable>
            {more ? (
              <View style={{ gap: space.sm }}>
                <FilePick testID="pickSig" file={sig} onPress={() => void pick('sig')} />
                <Button testID="updCheck" kind="ghost" title={busy === 'check' ? t('upd_checking') : t('upd_check')} onPress={() => void check()} busy={busy === 'check'} disabled={!app.online || !!busy} />
              </View>
            ) : null}
          </View>
          {found ? (
            <Card>
              <Text style={H}>{found.name} · {found.version}</Text>
              <Text style={{ color: color.muted }}>{found.current_build} → {found.build}</Text>
              {found.notes ? <Body>{found.notes}</Body> : null}
              <Body>{t('upd_found')} {[found.add && t('upd_add', { n: found.add }), found.change && t('upd_chg', { n: found.change }), found.delete && t('upd_del', { n: found.delete })].filter(Boolean).join(', ')}.</Body>
              {found.database_changes ? <Body muted>{t('upd_db')}</Body> : null}
              <Text style={{ fontWeight: '700', color: color.ink }}>{t('upd_files')}</Text>
              {found.files.map((x) => <Row key={x.path} title={x.path} trailing={<Chip text={x.op} />} />)}
              <View style={{ gap: space.sm, marginTop: space.sm }}>
                <Button testID="updApply" title={busy === 'apply' ? t('upd_applying') : t('upd_apply')} onPress={() => void apply()} busy={busy === 'apply'} disabled={!app.online} />
                <Button kind="ghost" title={t('upd_cancel')} onPress={() => setFound(null)} />
              </View>
            </Card>
          ) : null}
          {done ? <Card><Text style={H}>✓ {done}</Text><Body>{t('upd_ok')}</Body></Card> : null}
          <Text accessibilityRole="header" style={[H, { fontSize: 17, marginTop: space.lg }]}>{t('upd_hist')}</Text>
          {d.history.length === 0 ? <Body muted>{t('upd_none')}</Body> : (
            <Timeline>
              {d.history.map((h) => (
                <TimelineItem key={h.id} testID={`hist-${h.id}`} icon={h.status === 'applied' ? 'check' : h.status === 'undone' ? 'back' : 'shield'} title={`${h.name} · ${h.version}`}
                  time={(h.at ?? '').slice(0, 16).replace('T', ' ')} detail={`${h.build}${h.status === 'failed' ? ` · ${h.error ?? ''}` : ''}`}
                  chip={{ text: t(h.status === 'applied' ? 's_applied' : h.status === 'undone' ? 's_undone' : 's_failed'), kind: h.status === 'applied' ? 'ok' : h.status === 'failed' ? 'bad' : undefined }}>
                  {d.undo_id === h.id ? <Button testID={`undo-${h.id}`} kind="ghost" title={t('upd_undo')} onPress={() => undo(h.id)} /> : null}
                </TimelineItem>
              ))}
            </Timeline>
          )}
          <Body muted style={{ fontSize: 14 }}>{t('upd_backup_note')}</Body>
        </>
      )}
    </AppScroll>
  );
}
