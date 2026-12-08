import * as ImageManipulator from 'expo-image-manipulator';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { Body, Button, Field, Sheet } from '../../ui/kit';
import { Icon } from '../../ui/Icon';
import { pickImage } from '../../ui/pickers';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';

export interface NameRequest { id?: number; status: 'pending' | 'approved' | 'rejected'; new_name: string; old_name?: string }

/** Orphan, family and teacher accounts ask for a new name; it waits for the office (UPDATE-118). */
export const asksForName = (role?: string) => role === 'user' || role === 'sponsored_teacher';

/** My own pending or refused name request (`GET me/name-request`), refreshed when asked. */
export function useMyNameRequest(): [NameRequest | null, () => void] {
  const app = useApp();
  const [nr, setNr] = useState<NameRequest | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!app.online) return;
    let live = true;
    app.engine.get<NameRequest | null>('me/name-request', { cache: false }).then((r) => { if (live) setNr(r.data ?? null); }, () => undefined);
    return () => { live = false; };
  }, [app.engine, app.online, n]);
  return [nr, useCallback(() => setN((x) => x + 1), [])];
}

/** Settings › Name. Staff change it at once; orphan, family and teacher accounts send it for approval. Needs a connection. */
export function NameSheet({ visible, onClose, request, onSent }: { visible: boolean; onClose: () => void; request: NameRequest | null; onSent: () => void }) {
  const app = useApp();
  const guest = asksForName(app.user?.role);
  const [name, setName] = useState(app.user?.name ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  async function save() {
    setErr(''); setBusy(true);
    try {
      const res = await app.engine.write('POST', 'me/name-request', { name: name.trim() }, { online: true });
      const d = res.data ?? {};
      if (d.applied) { await app.refreshMe(); toast(t('nr_saved')); onClose(); } else { setSent(true); onSent(); }
    } catch (e: any) { setErr(e?.errors?.name?.[0] ?? (e?.offline ? t('need_conn') : e?.message ?? '')); }
    finally { setBusy(false); }
  }
  const note = request?.status === 'pending' ? t('nr_wait', { n: request.new_name }) : request?.status === 'rejected' ? t('nr_rejected', { n: request.new_name }) : '';
  const close = () => { setSent(false); onClose(); };
  return (
    <Sheet visible={visible} title={t('nr_title')} onClose={close}>
      {note ? <View testID="nrNote" style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: color.soft, borderRadius: 12, padding: space.md, marginBottom: space.md }}><Icon name="clock" size={16} tint={color.text} /><Text style={{ flex: 1, color: color.text }}>{note}</Text></View> : null}
      {sent ? (
        <View style={{ gap: space.md }}>
          <Text testID="nrSent" style={{ fontWeight: '700', color: color.ink }}>{t('nr_sent')}</Text>
          <Button title={t('nr_close')} onPress={close} />
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <Field testID="nr_name" label={t('prof_name')} value={name} onChangeText={setName} maxLength={150} autoComplete="off" error={err} />
          <Body muted>{t(guest ? 'nr_hint_guest' : 'nr_hint')}</Body>
          <Button testID="nr_save" title={t(guest ? 'nr_send' : 'save')} onPress={() => void save()} busy={busy} disabled={!app.online || name.trim().length < 2} />
        </View>
      )}
    </Sheet>
  );
}

/** On an orphan or teacher profile: a name the account asked for, for staff to approve or reject (`accounts.rename`). */
export function NameRequestBox({ query, onDone }: { query: string; onDone?: () => void }) {
  const app = useApp();
  const [rows, setRows] = useState<(NameRequest & { id: number })[]>([]);
  const [n, setN] = useState(0);
  const allowed = app.can('accounts.rename');
  useEffect(() => {
    if (!allowed || !app.online) return;
    let live = true;
    app.engine.get<(NameRequest & { id: number })[]>(`name-requests?${query}`, { cache: false }).then((r) => { if (live) setRows(r.data ?? []); }, () => undefined);
    return () => { live = false; };
  }, [allowed, app.engine, app.online, query, n]);
  async function answer(id: number, what: 'approve' | 'reject') {
    try { await app.engine.write('POST', `name-requests/${id}/${what}`, {}, { online: true }); toast(t('nq_done')); setN((x) => x + 1); onDone?.(); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  if (!allowed || !rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      {rows.map((x) => (
        <View key={x.id} testID={`nq-${x.id}`} style={{ backgroundColor: color.card, borderRadius: 16, borderWidth: 1, borderColor: color.line, padding: space.md, gap: 4 }}>
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('nq_title')}</Text>
          <Text style={{ fontSize: 17, color: color.ink }}>{x.new_name}</Text>
          {x.old_name ? <Text style={{ color: color.muted }}>{t('nq_from', { n: x.old_name })}</Text> : null}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <View style={{ flex: 1 }}><Button testID={`nq-yes-${x.id}`} title={t('nq_yes')} onPress={() => void answer(x.id, 'approve')} /></View>
            <View style={{ flex: 1 }}><Button testID={`nq-no-${x.id}`} kind="ghost" title={t('nq_no')} onPress={() => void answer(x.id, 'reject')} /></View>
          </View>
        </View>
      ))}
    </View>
  );
}

interface TeamCard { index: number; name_en?: string; name_ar?: string; role_en?: string; role_ar?: string; bio_en?: string; bio_ar?: string; photo?: number | string | null; published?: boolean }
export interface MyCards { cards: TeamCard[]; images?: Record<string, { url: string }> }

/** Settings › My card on the website: only when the President linked a team card to me (`GET site/team/me`). */
export function useMyCards(): [MyCards | null, (c: MyCards) => void] {
  const app = useApp();
  const [mc, setMc] = useState<MyCards | null>(null);
  useEffect(() => {
    if (!app.online) return;
    let live = true;
    app.engine.get<MyCards>('site/team/me', { cache: false }).then((r) => { if (live) setMc(r.data ?? null); }, () => undefined);
    return () => { live = false; };
  }, [app.engine, app.online]);
  return [mc, setMc];
}

const KEYS = ['name_en', 'name_ar', 'role_en', 'role_ar', 'bio_en', 'bio_ar'] as const;

/** Edit my team card: saved as a draft, published by the President. Needs a connection. */
export function MyCardSheet({ card, onClose, onSaved }: { card: TeamCard | null; onClose: () => void; onSaved: (c: MyCards) => void }) {
  const app = useApp();
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(KEYS.map((k) => [k, String(card?.[k] ?? '')])));
  const [photo, setPhoto] = useState(card?.photo ?? null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  async function changePhoto() {
    const a = await pickImage(); if (!a) return;
    try {
      const img = await ImageManipulator.ImageManipulator.manipulate(a.uri).resize(a.width > 1200 ? { width: 1200 } : { width: a.width }).renderAsync();
      const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
      const res = await app.engine.write('POST', 'site/team/me/photo', {}, { online: true, files: [{ field: 'image', uri: out.uri, name: 'card.jpg', type: 'image/jpeg' }] });
      setPhoto(res.data?.id ?? null); toast('✓');
    } catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  async function save() {
    if (!card) return;
    setBusy(true); setErrs({});
    try {
      const res = await app.engine.write('PUT', 'site/team/me', { index: card.index, photo, ...Object.fromEntries(KEYS.map((k) => [k, v[k].trim()])) }, { online: true });
      toast(t('mc_saved')); onSaved(res.data); onClose();
    } catch (e: any) {
      if (e?.errors) setErrs(Object.fromEntries(Object.entries(e.errors as Record<string, string[]>).map(([k, m]) => [k, m[0]])));
      else toast(e?.offline ? t('need_conn') : e?.message ?? '');
    } finally { setBusy(false); }
  }
  return (
    <Sheet visible={!!card} title={t('mc_title')} onClose={onClose}>
      <Body muted>{t('mc_note')}</Body>
      <View style={{ marginVertical: space.md }}><Button kind="ghost" testID="mcPhoto" title={t('mc_change')} onPress={() => void changePhoto()} disabled={!app.online} /></View>
      <View style={{ gap: space.sm }}>
        {KEYS.map((k) => (
          <Field key={k} testID={`mc_${k}`} label={t(`mc_${k}`)} value={v[k]} onChangeText={(x) => setV((o) => ({ ...o, [k]: x }))} multiline={k.startsWith('bio')} maxLength={k.startsWith('bio') ? 400 : 100} error={errs[k]} />
        ))}
        <Button testID="mcSave" title={t('save')} onPress={() => void save()} busy={busy} disabled={!app.online} />
      </View>
    </Sheet>
  );
}
