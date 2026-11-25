import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useApp } from '../app/runtime';
import type { OutboxItem } from '../data/types';
import { locale, t } from '../i18n';
import { SavedFiles } from './SavedFiles';
import { Banner, Body, Button, Card, H1, PasswordField, Row, Sheet } from '../ui/kit';
import { color, space } from '../ui/theme';
import { PullRefresh } from '../ui/PullRefresh';
import { PersonAvatar } from '../ui/PersonAvatar';
import { pickImage } from '../ui/pickers';
import { toast } from '../ui/toast';
import * as ImageManipulator from 'expo-image-manipulator';

export function SettingsScreen() {
  const app = useApp();
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [pwOpen, setPwOpen] = useState(false);
  const [dl, setDl] = useState<{ done: number; total: number } | null>(null);
  const [dlMsg, setDlMsg] = useState('');
  const [devices, setDevices] = useState<{ id: number; name: string; current?: boolean }[]>([]);
  const [sessions, setSessions] = useState<{ id: number; device: string; current?: boolean; last_used?: string }[]>([]);

  const load = useCallback(async () => {
    setItems(await app.engine.mine());
    if (app.online) {
      try { setDevices((await app.engine.get('me/devices', { cache: false })).data?.devices ?? []); } catch { /* shown empty */ }
      try { setSessions((await app.engine.get('me/sessions', { cache: false })).data ?? []); } catch { /* shown empty */ }
    }
  }, [app.engine, app.online]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads local outbox + device lists when the screen opens or the queue changes
  useEffect(() => { void load(); }, [load, app.sync.waiting, app.sync.failed]);

  const last = app.sync.lastSync ? new Date(app.sync.lastSync).toLocaleString(locale()) : t('set_never');

  async function download() {
    setDlMsg(''); setDl({ done: 0, total: 1 });
    const ok = await app.downloadForOffline((done, total) => setDl({ done, total }));
    setDl(null); setDlMsg(t(ok ? 'dl_done' : 'dl_partial'));
  }

  /** Your profile photo: pick one, shrink it to 512 px and send it (needs a connection); the server keeps it private. */
  async function changePhoto() {
    if (!app.online) { toast(t('need_conn')); return; }
    const a = await pickImage();
    if (!a) return;
    try {
      const ctx = ImageManipulator.ImageManipulator.manipulate(a.uri);
      const side = Math.min(a.width, a.height);
      const sq = await ctx.crop({ originX: Math.floor((a.width - side) / 2), originY: Math.floor((a.height - side) / 2), width: side, height: side }).renderAsync();
      const small = await ImageManipulator.ImageManipulator.manipulate((await sq.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.9 })).uri).resize({ width: Math.min(512, side) }).renderAsync();
      const out = await small.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
      await app.engine.write('POST', 'me/avatar', {}, { online: true, files: [{ field: 'avatar', uri: out.uri, name: 'profile.jpg', type: 'image/jpeg' }] });
      await app.refreshMe(); toast(t('prof_saved'));
    } catch (e: any) { toast(e?.offline ? t('need_conn') : e?.errors?.avatar?.[0] ?? e?.message ?? t('prof_bad')); }
  }
  async function removePhoto() {
    try { await app.engine.write('DELETE', 'me/avatar', undefined, { online: true }); await app.refreshMe(); toast(t('prof_removed')); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }

  function signOut() {
    const unsent = app.sync.waiting + app.sync.failed;
    if (unsent === 0) { void app.signOut(); return; }
    Alert.alert(t('signout'), t('set_wait') + `: ${unsent}`, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('signout'), style: 'destructive', onPress: () => void app.signOut() },
    ]);
  }

  return (
    <ScrollView automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 120 }}>
      <H1>{t('set_title')}</H1>
      <Card>
        <Row left={<PersonAvatar id={app.user?.id} v={app.user?.avatar} name={app.user?.name} size={56} />} title={app.user?.name ?? ''} subtitle={`${t('set_acct')} · ${String(app.user?.role ?? '')}`} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Button testID="changePhoto" kind="ghost" title={t('prof_photo')} onPress={() => void changePhoto()} disabled={!app.online} /></View>
          {app.user?.avatar ? <View style={{ flex: 1 }}><Button testID="removePhoto" kind="ghost" title={t('prof_remove')} onPress={() => void removePhoto()} disabled={!app.online} /></View> : null}
        </View>
        <Row title={t('set_lang')} subtitle={app.lang === 'ar' ? 'العربية' : 'English'} trailing={<Button kind="ghost" title={t('lang_btn')} onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')} />} />
      </Card>

      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('set_sync')}</Text>
        <Body muted>{t('set_note')}</Body>
        <Row title={t('set_last')} subtitle={last} />
        {items.length === 0 ? <Body muted>{t('set_none')}</Body> : items.map((o) => (
          <View key={o.id} style={{ paddingVertical: 8, gap: 6 }}>
            <Text style={{ fontWeight: '600', color: color.ink }}>{o.label}</Text>
            {o.status === 'failed' ? <Banner kind="bad" text={o.error || ''} /> : <Body muted>{t('c_waiting', { n: 1 })}</Body>}
            {o.status === 'failed' ? (
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button kind="ghost" title={t('retry')} onPress={() => void app.engine.retry(o.id)} />
                <Button kind="ghost" title={t('discard')} onPress={() => void app.engine.discard(o.id).then(load)} />
              </View>
            ) : null}
          </View>
        ))}
        <Button title={t('retry')} onPress={() => void app.engine.sync()} disabled={!app.online} />
      </Card>

      <SavedFiles />

      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('dl_title')}</Text>
        <Body muted>{t('dl_note')}</Body>
        <Row title={t('dl_last')} subtitle={app.lastDownload ? new Date(app.lastDownload).toLocaleString(locale()) : t('set_never')} />
        {dlMsg ? <Banner kind={dlMsg === t('dl_done') ? 'info' : 'bad'} text={dlMsg} /> : null}
        <Button testID="downloadOffline" title={dl ? t('dl_busy', { done: dl.done, total: dl.total }) : t('dl_btn')} onPress={() => void download()} busy={!!dl} disabled={!app.online} />
      </Card>

      <Card>
        <Text style={{ fontWeight: '700', color: color.ink, fontSize: 18 }}>{t('set_sec')}</Text>
        <Row title={t('pw_title')} onPress={() => setPwOpen(true)} />
        <Text style={{ fontWeight: '600', color: color.ink, marginTop: space.md }}>{t('set_dev')}</Text>
        {devices.length === 0 ? <Body muted>{app.online ? t('set_none') : t('need_conn')}</Body> : devices.map((d) => <Row key={d.id} title={d.name} subtitle={d.current ? '✓' : undefined} />)}
        {sessions.map((s) => <Row key={`s${s.id}`} title={s.device} subtitle={s.current ? '✓' : s.last_used} />)}
      </Card>

      <Button kind="danger" title={t('signout')} onPress={signOut} />
      <PasswordSheet visible={pwOpen} onClose={() => setPwOpen(false)} />
    </ScrollView>
  );
}

function PasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const app = useApp();
  const [cur, setCur] = useState(''); const [pw, setPw] = useState(''); const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false);
  async function save() {
    if (pw !== again) { setMsg(t('pw_same')); return; }
    setBusy(true); setMsg('');
    try { await app.engine.write('POST', 'me/password', { current_password: cur, password: pw }, { online: true }); setOk(true); setMsg(t('pw_done')); setCur(''); setPw(''); setAgain(''); }
    catch (e: any) { setOk(false); setMsg((e?.errors && Object.values<string[]>(e.errors)[0]?.[0]) || (e?.offline ? t('pw_conn') : e?.message || '')); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible={visible} title={t('pw_title')} onClose={onClose}>
      <PasswordField label={t('pw_cur')} value={cur} onChangeText={setCur} />
      <PasswordField label={t('pw_new')} value={pw} onChangeText={setPw} />
      <PasswordField label={t('pw_again')} value={again} onChangeText={setAgain} />
      {msg ? <Banner kind={ok ? 'info' : 'bad'} text={msg} /> : null}
      <View style={{ marginTop: space.md }}><Button title={t('pw_btn')} onPress={save} busy={busy} /></View>
    </Sheet>
  );
}
