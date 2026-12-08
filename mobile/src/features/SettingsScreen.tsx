import * as ImageManipulator from 'expo-image-manipulator';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '../ui/AppText';
import { brandLanguages } from '../ui/brand';
import { useDesign } from '../ui/design';
import { pushPermission } from './notifications/push';
import { MyCardSheet, NameSheet, useMyCards, useMyNameRequest } from './settings/AccountSheets';
import { useNav } from '../nav/stack';
import { useApp } from '../app/runtime';
import type { OutboxItem } from '../data/types';
import { locale, t, dateOnly } from '../i18n';
import { SavedFiles } from './SavedFiles';
import { IGroup, IProfile, IRow } from './settings/IosList';
import { playSound } from './chat/sound';
import { Banner, Body, Button, Field, H1, PasswordField, Row, Sheet } from '../ui/kit';
import { color, space } from '../ui/theme';
import { PullRefresh } from '../ui/PullRefresh';
import { PersonAvatar } from '../ui/PersonAvatar';
import { pickImage } from '../ui/pickers';
import { toast } from '../ui/toast';
import { a11yToPrefs, getA11y, setA11y, useA11y, type A11y } from '../ui/a11y';
import type { Engine } from '../data/engine';
import { AppScroll } from '../ui/AppScroll';

/** An accessibility choice: applied at once on this phone and saved on the account (it follows the person to every device; waits offline). */
function saveA11y(engine: Pick<Engine, 'write'>, patch: Partial<A11y>) {
  setA11y(patch);
  engine.write('PATCH', 'me/preferences', a11yToPrefs(getA11y()), { label: t('a11y_title') }).catch(() => undefined);
}

type Panel = null | 'profile' | 'name' | 'username' | 'password' | 'devices' | 'outbox' | 'textsize';

/** Settings, as on the website: your profile on top, then grouped lists (shortcuts, switches, your details, security, offline and sync, sign out). */
export function SettingsScreen() {
  const app = useApp();
  const nav = useNav();
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [nameReq, reloadNameReq] = useMyNameRequest();
  const [cards, setCards] = useMyCards();
  const [cardAt, setCardAt] = useState<number | null>(null);
  const [dl, setDl] = useState<{ done: number; total: number } | null>(null);
  const [dlMsg, setDlMsg] = useState('');
  const a11y = useA11y();
  const u = app.user;
  const prefs = u?.preferences ?? {};
  const design = useDesign();

  const load = useCallback(async () => { setItems(await app.engine.mine()); }, [app.engine]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the local outbox when the screen opens or the queue changes
  useEffect(() => { void load(); }, [load, app.sync.waiting, app.sync.failed]);

  const last = app.sync.lastSync ? new Date(app.sync.lastSync).toLocaleString(locale()) : t('set_never');
  const text = (k: string) => String(u?.[k] ?? '');

  async function download() {
    setDlMsg(''); setDl({ done: 0, total: 1 });
    const ok = await app.downloadForOffline((done, total) => setDl({ done, total }));
    setDl(null); setDlMsg(t(ok ? 'dl_done' : 'dl_partial'));
  }
  function signOut() {
    const unsent = app.sync.waiting + app.sync.failed;
    if (unsent === 0) { void app.signOut(); return; }
    Alert.alert(t('signout'), t('set_wait') + `: ${unsent}`, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('signout'), style: 'destructive', onPress: () => void app.signOut() },
    ]);
  }
  const [pushState, setPushState] = useState<'on' | 'off' | 'ask'>('on');
  useEffect(() => { let live = true; void pushPermission().then((v) => { if (live) setPushState(v); }); return () => { live = false; }; }, []);
  const pref = (key: string, label: string, icon: string) => (
    <IRow testID={`pref-${key}`} label={label} icon={icon} toggle={{ on: prefs[key] !== false, set: (v) => { void app.setPreference(key, v); if (key === 'sounds' && v) playSound('notify', true); } }} />
  );

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 140 }}>
      <H1>{t('set_title')}</H1>

      <IProfile avatar={<PersonAvatar id={u?.id} v={u?.avatar} name={u?.name} size={64} />} name={u?.name ?? ''} username={text('username')} role={text('role_label') || String(u?.role ?? '')} onPress={() => setPanel('profile')} />

      <IGroup note={pushState === 'off' ? t('set_push_off') : undefined}>
        {pref('push', t('set_push'), 'bell')}
        {pref('reminders', t('set_rem'), 'bell')}
        {pref('show_amounts', t('set_amt'), 'wallet')}
        {pref('sounds', t('set_sound'), 'bell')}
        {brandLanguages().length > 1 ? <IRow testID="langRow" label={t('set_lang')} icon="globe" value={app.lang === 'ar' ? 'العربية' : 'English'} chevron onPress={() => void app.changeLanguage(app.lang === 'ar' ? 'en' : 'ar')} /> : null}
      </IGroup>

      <IGroup note={t('set_beta_note')}>
        <IRow testID="designRow" label={t('set_beta')} icon="sliders" toggle={{ on: design === 'beta', set: (v) => { void app.setPreference('design', v ? 'beta' : 'classic'); } }} />
      </IGroup>

      <IGroup title={t('a11y_title')} note={t('a11y_note')}>
        <IRow testID="textSizeRow" label={t('a11y_text_size')} icon="eye" value={t(`a11y_size_${a11y.size}`)} chevron onPress={() => setPanel('textsize')} />
        <IRow testID="a11y-bold" label={t('a11y_bold')} icon="edit" toggle={{ on: a11y.bold, set: (v) => saveA11y(app.engine, { bold: v }) }} />
        <IRow testID="a11y-contrast" label={t('a11y_contrast')} icon="sliders" toggle={{ on: a11y.contrast, set: (v) => saveA11y(app.engine, { contrast: v }) }} />
        <IRow testID="a11y-motion" label={t('a11y_motion')} icon="pulse" toggle={{ on: a11y.motion, set: (v) => saveA11y(app.engine, { motion: v }) }} />
      </IGroup>

      <IGroup>
        <IRow label={t('email')} icon="mail" value={text('email')} />
<IRow testID="nameRow" label={t('prof_name')} icon="user" value={nameReq?.status === 'pending' ? `${u?.name ?? ''} · ${t('nr_waiting')}` : u?.name ?? ''} chevron onPress={() => setPanel('name')} />
        <IRow testID="usernameRow" label={t('prof_username')} icon="users" value={`@${text('username')}`} chevron onPress={() => setPanel('username')} />
        <IRow label={t('set_role')} icon="shield" value={text('role_label') || String(u?.role ?? '')} />
        {u?.department ? <IRow label={t('set_dept')} icon="folder" value={t(`dept_${String(u.department)}`)} /> : null}
      </IGroup>

      {app.can('teacher.self') ? <IGroup><IRow testID="myReportRow" label={t('set_report')} icon="file" chevron onPress={() => nav.push({ name: 'perfReport' })} /></IGroup> : null}
      <IGroup>
{(cards?.cards ?? []).map((c, i) => <IRow key={c.index} testID={`myCard-${i}`} label={cards!.cards.length > 1 ? `${t('mc_row')} · ${t('mc_card', { n: i + 1 })}` : t('mc_row')} icon="globe" value={t(c.published ? 'mc_live' : 'mc_wait')} chevron onPress={() => setCardAt(i)} />)}
        <IRow testID="passwordRow" label={t('set_pw_row')} icon="lock" chevron onPress={() => setPanel('password')} />
        <IRow testID="devicesRow" label={t('set_dev')} icon="phone" chevron onPress={() => setPanel('devices')} />
      </IGroup>

      <IGroup note={t('set_note')}>
        <IRow label={t('set_last')} icon="cloud" value={last} />
        <IRow testID="outboxRow" label={t('set_wait')} icon="send" value={items.length ? String(items.length) : ''} chevron onPress={() => setPanel('outbox')} />
        <IRow testID="syncNow" label={t('set_now')} icon="cloud" busy={app.sync.syncing} onPress={app.online ? () => void app.engine.sync() : undefined} />
      </IGroup>

      <IGroup note={dlMsg || t('dl_note')}>
        <IRow testID="downloadOffline" label={t('dl_title')} icon="download" busy={!!dl} value={dl ? t('dl_busy', { done: dl.done, total: dl.total }) : app.lastDownload ? new Date(app.lastDownload).toLocaleDateString(locale()) : t('set_never')} onPress={app.online ? () => void download() : undefined} />
      </IGroup>

      <SavedFiles />

      <IGroup><IRow testID="signOut" label={t('signout')} danger onPress={signOut} /></IGroup>

      <ProfileSheet visible={panel === 'profile'} onClose={() => setPanel(null)} onUsername={() => setPanel('username')} />
      <TextSizeSheet visible={panel === 'textsize'} onClose={() => setPanel(null)} />
      <NameSheet visible={panel === 'name'} onClose={() => setPanel(null)} request={nameReq} onSent={reloadNameReq} />
      {cardAt !== null && cards?.cards[cardAt] ? <MyCardSheet card={cards.cards[cardAt]} onClose={() => setCardAt(null)} onSaved={(c) => { if (c?.cards) setCards(c); }} /> : null}
      <UsernameSheet visible={panel === 'username'} onClose={() => setPanel(null)} />
      <PasswordSheet visible={panel === 'password'} onClose={() => setPanel(null)} />
      <DevicesSheet visible={panel === 'devices'} onClose={() => setPanel(null)} />
      <OutboxSheet visible={panel === 'outbox'} onClose={() => setPanel(null)} items={items} reload={load} />
    </AppScroll>
  );
}

/** Text size: four steps, with a sample line that changes as you choose. Saved on this phone. */
function TextSizeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const a = useA11y();
  const app = useApp();
  return (
    <Sheet visible={visible} title={t('a11y_text_size')} onClose={onClose}>
      <View style={{ backgroundColor: color.fill, borderRadius: 14, padding: space.lg, marginBottom: space.md }}>
        <Text testID="sizeSample" style={{ fontSize: 18, color: color.ink }}>{t('a11y_sample')}</Text>
      </View>
      {([0, 1, 2, 3] as const).map((i) => <Row key={i} testID={`size-${i}`} title={t(`a11y_size_${i}`)} selected={a.size === i} onPress={() => saveA11y(app.engine, { size: i })} />)}
    </Sheet>
  );
}

/** Your profile: your picture (change or remove) and your username. Needs a connection. */
function ProfileSheet({ visible, onClose, onUsername }: { visible: boolean; onClose: () => void; onUsername: () => void }) {
  const app = useApp();
  const u = app.user;
  /** Pick a picture, cut it square, shrink it to 512 px and send it; the server keeps it private. */
  async function changePhoto() {
    if (!app.online) { toast(t('need_conn')); return; }
    const a = await pickImage();
    if (!a) return;
    try {
      const side = Math.min(a.width, a.height);
      const sq = await ImageManipulator.ImageManipulator.manipulate(a.uri).crop({ originX: Math.floor((a.width - side) / 2), originY: Math.floor((a.height - side) / 2), width: side, height: side }).renderAsync();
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
  return (
    <Sheet visible={visible} title={t('prof_title')} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.lg }}>
        <PersonAvatar id={u?.id} v={u?.avatar} name={u?.name} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 19, fontWeight: '700', color: color.ink }}>{u?.name}</Text>
          <Text style={{ color: color.muted }}>@{String(u?.username ?? '')}</Text>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Button testID="changePhoto" title={t('prof_photo')} onPress={() => void changePhoto()} disabled={!app.online} />
        {u?.avatar ? <Button testID="removePhoto" kind="ghost" title={t('prof_remove')} onPress={() => void removePhoto()} disabled={!app.online} /> : null}
        <Button kind="ghost" title={t('prof_change')} onPress={onUsername} />
      </View>
    </Sheet>
  );
}

function UsernameSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const app = useApp();
  const [name, setName] = useState(String(app.user?.username ?? ''));
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    setErr(''); setBusy(true);
    try { await app.engine.write('PATCH', 'me/profile', { username: name.trim() }, { online: true }); await app.refreshMe(); toast(t('un_saved')); onClose(); }
    catch (e: any) { setErr(e?.errors?.username?.[0] ?? (e?.offline ? t('need_conn') : e?.message ?? '')); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible={visible} title={t('un_title')} onClose={onClose}>
      <Field testID="un_username" label={t('prof_username')} value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} error={err} />
      <Body muted>{t('un_hint')}</Body>
      <View style={{ marginTop: space.md }}><Button testID="un_save" title={t('save')} onPress={() => void save()} busy={busy} disabled={!app.online} /></View>
    </Sheet>
  );
}

interface Sess { id: number; device: string; current?: boolean; last_used?: string; signed_in?: string }
interface Dev { id: number; name: string; current?: boolean; last_used?: string; expires?: string }

/** Where you are signed in (end any of them, or all the others) and the devices you trust. Needs a connection. */
function DevicesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const app = useApp();
  const [sessions, setSessions] = useState<Sess[] | null>(null);
  const [devices, setDevices] = useState<Dev[]>([]);
  const [msg, setMsg] = useState('');
  const { engine, online } = app;
  const load = useCallback(async () => {
    if (!online) { setSessions([]); return; }
    try { setSessions((await engine.get<Sess[]>('me/sessions', { cache: false })).data ?? []); } catch { setSessions([]); }
    try { setDevices((await engine.get<any>('me/devices', { cache: false })).data?.devices ?? []); } catch { setDevices([]); }
  }, [engine, online]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the lists when the sheet opens
  useEffect(() => { if (visible) void load(); }, [visible, load]);
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(locale()) : '');
  const run = (p: Promise<unknown>, done: string) => p.then(() => { toast(t(done)); void load(); }, (e: any) => setMsg(e?.offline ? t('need_conn') : e?.message ?? ''));
  return (
    <Sheet visible={visible} title={t('sess_title')} onClose={onClose}>
      <Body muted>{t('sess_note')}</Body>
      {!online ? <Banner text={t('need_conn')} /> : sessions === null ? <Body muted>{t('sess_load')}</Body> : sessions.map((x) => (
        <Row key={`s${x.id}`} title={`${x.device}${x.current ? ` · ${t('sess_this')}` : ''}`} subtitle={t('sess_last', { d: when(x.last_used || x.signed_in) })}
          trailing={x.current ? undefined : <Button kind="ghost" title={t('sess_out')} onPress={() => run(app.engine.write('DELETE', `me/sessions/${x.id}`, undefined, { online: true }), 'sess_done')} />} />
      ))}
      {sessions && sessions.length > 1 ? <Button kind="ghost" title={t('sess_others')} onPress={() => run(app.engine.write('POST', 'me/sessions/end-others', {}, { online: true }), 'sess_done')} /> : null}
      {devices.length ? <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.md }}>{t('tr_title')}</Text> : null}
      {devices.map((d) => (
        <Row key={`d${d.id}`} title={d.name} subtitle={d.current ? t('tr_this_on') : [d.last_used ? t('sess_last', { d: when(d.last_used) }) : '', d.expires ? t('tr_until', { d: dateOnly(d.expires) }) : ''].filter(Boolean).join(' · ')}
          trailing={<Button kind="ghost" title={t('tr_remove')} onPress={() => run(app.engine.write('DELETE', `me/devices/${d.id}`, undefined, { online: true }), 'tr_removed')} />} />
      ))}
      {msg ? <Banner kind="bad" text={msg} /> : null}
    </Sheet>
  );
}

/** What is waiting to be sent from this phone: retry or discard each one. */
function OutboxSheet({ visible, onClose, items, reload }: { visible: boolean; onClose: () => void; items: OutboxItem[]; reload: () => Promise<void> }) {
  const app = useApp();
  return (
    <Sheet visible={visible} title={t('set_wait')} onClose={onClose}>
      {items.length === 0 ? <Body muted>{t('set_none')}</Body> : items.map((o) => (
        <View key={o.id} style={{ paddingVertical: 8, gap: 6 }}>
          <Text style={{ fontWeight: '600', color: color.ink }}>{o.label}</Text>
          {o.status === 'failed' ? <Banner kind="bad" text={o.error || ''} /> : <Body muted>{t('waiting_item')}</Body>}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {o.status === 'failed' ? <Button kind="ghost" title={t('retry')} onPress={() => void app.engine.retry(o.id)} /> : null}
            <Button kind="ghost" title={t('discard')} onPress={() => void app.engine.discard(o.id).then(reload)} />
          </View>
        </View>
      ))}
    </Sheet>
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
