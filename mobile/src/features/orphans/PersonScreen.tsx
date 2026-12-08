import React, { useState } from 'react';
import { NameRequestBox } from '../settings/AccountSheets';
import { Alert, Linking, Pressable, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import type { FileRef } from '../../data/types';
import { getLang, locale, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage, SelectField, StaleNote } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Chip, Row, Sheet } from '../../ui/kit';
import { pickDocument } from '../../ui/pickers';
import { Gallery } from '../../ui/Gallery';
import { PhotoSchedule } from '../photoupdates/PhotoSchedule';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { OneAccountSheet } from './AccountsSheet';
import { DocViewer } from './DocViewer';
import { FormFields } from './FormFields';
import { PhotoPicker } from './PhotoPicker';
import { buildBody, displayValue, fieldBody, fieldLabel, GROUPS, mapErrors, STATUSES, valuesFrom, optionLabel, type ChildRow, type Field, type Group, type Values } from './form';
import { IEditor, IField, IGroup } from '../settings/IosList';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

const DOC_TYPES = ['birth_certificate', 'father_death_certificate', 'school_record', 'guardian_id', 'case_study'];

/** Orphan profile: head card, the groups of the Dar Al Ber form, bank account (verify switch), photos (3:4), documents, record dates. */
export function PersonScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const pending = id < 0;
  const r = useResource<any>(pending ? null : `children/${id}`);
  const list = useResource<ChildRow[]>(pending ? 'children' : null, { every: true });
  const [editGroup, setEditGroup] = useState<Group | null>(null);
  const [editing, setEditing] = useState<string | null>(null);   // the one field being changed, right where its value is
  const [photoSheet, setPhotoSheet] = useState(false);
  const [gallery, setGallery] = useState<number | null>(null);   // the full-screen picture viewer, at this photo
  const [viewDoc, setViewDoc] = useState<string | null>(null);
  const [acct, setAcct] = useState(false);
  const canEdit = app.can('children.update');
  const lang = getLang();

  if (pending) {
    const it = list.data?.find((c) => c.id === id);
    return (
      <View style={{ flex: 1 }}>
        <BackBar title={t('child_title')} onBack={nav.pop} />
        <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg }}>
          <Card><Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{it ? personName(it) : ''}</Text><Chip text={t('waiting')} /><Body muted>{t('wait_note')}</Body></Card>
        </AppScroll>
      </View>
    );
  }
  const c = r.data;
  if (!c) return <View style={{ flex: 1 }}><BackBar title={t('child_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />}</View>;

  const d = c.details ?? {};
  const p = c.personal ?? {};
  const photos: (number | string)[] = c.photos ?? [];

  async function verify(on: boolean) {
    try {
      const res = await app.engine.write('PUT', `children/${id}/bank/verification`, { verified: on }, {
        label: `${t('verify')}: #${id}`,
        optimistic: async () => {
          await app.engine.patchCache(`children/${id}`, (pl) => (pl.data?.bank ? { ...pl, data: { ...pl.data, bank_verified: on, bank: { ...pl.data.bank, verified: on } } } : undefined));
          await app.engine.patchCache('children?', (pl) => (Array.isArray(pl.data) ? { ...pl, data: pl.data.map((x: any) => (x.id === id ? { ...x, bank_verified: on } : x)) } : undefined));
        },
      });
      toast(res.queued ? t('phone_saved') : t(on ? 'ver_on' : 'ver_off'));
      r.reload();
    } catch (e: any) { toast(e?.message ?? ''); r.reload(); }
  }

  async function addPhoto(f: FileRef) {
    try {
      const res = await app.engine.write('POST', `children/${id}/photos`, {}, { label: `${t('p_add_photo')}: ${personName(c)}`, files: [f] });
      toast(res.queued ? t('phone_saved') : t('p_photo_added'));
      r.reload();
    } catch (e: any) { toast(e?.message ?? ''); throw e; }
  }

  function removePhoto(pid: number | string) {
    Alert.alert(t('p_remove_q'), '', [
      { text: t('cancel'), style: 'cancel' },
      { text: t('discard'), style: 'destructive', onPress: () => {
        app.engine.write('DELETE', `children/${id}/photos/${pid}`, undefined, { online: true }).then(() => { toast(t('p_removed')); r.reload(); }, (e: any) => toast(e?.offline ? t('p_conn') : e?.message ?? ''));
      } },
    ]);
  }

  async function uploadDoc(type: string) {
    const a = await pickDocument(['image/*', 'application/pdf']);
    if (!a) return;
    try {
      const uri = await app.keepFile(a.uri, a.name || 'document');
      const f: FileRef = { field: 'file', uri, name: a.name || 'document', type: a.mimeType || 'application/octet-stream' };
      const w = await app.engine.write('POST', `children/${id}/documents`, { type }, { label: `${t(`d_${type}`)}: ${personName(c)}`, files: [f] });
      toast(w.queued ? t('phone_saved') : t('doc_done'));
      r.reload();
    } catch (e: any) { toast(e?.message ?? ''); }
  }

  const infoGroups = GROUPS.filter((g) => g.id !== 'bank');
  const bank = c.bank;

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={personName(c)} onBack={nav.pop}
        action={canEdit ? <Pressable testID="editAll" accessibilityRole="button" accessibilityLabel={t('p_edit_all')} onPress={() => nav.push({ name: 'orphanForm', id })}><Icon name="edit" size={22} /></Pressable> : undefined} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <StaleNote stale={r.stale} />
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Pressable disabled={!canEdit} accessibilityRole="button" accessibilityLabel={t('p_add_photo')} onPress={() => setPhotoSheet(true)}>
              <PrivateImage path={photos.length ? `children/${id}/photos/${photos[photos.length - 1]}` : null} fallback={personName(c).charAt(0)} style={{ width: 72, height: 72, borderRadius: 36, overflow: 'hidden' }} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{personName(c)}</Text>
              {c.name_ar && lang !== 'ar' ? <Text style={{ color: color.text, writingDirection: 'rtl', textAlign: 'left' }}>{c.name_ar}</Text> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {c.ref ? <Pressable testID="numLock" accessibilityRole="button" accessibilityLabel={`${c.ref}. ${t('num_locked')}`} onPress={() => toast(t('num_locked'))} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icon name="lock" size={14} tint={color.muted} /><Text style={{ color: color.muted }}>{c.ref}</Text>
                </Pressable> : null}
                {p.city ? <Text style={{ color: color.muted }}>{c.ref ? '· ' : ''}{p.city}</Text> : null}
              </View>
            </View>
            {c.is_sample ? <Chip text={t('p_samplebadge')} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>
            {c.age !== null && c.age !== undefined ? <Chip text={`${t('p_age')}: ${t('p_years', { n: c.age })}`} /> : null}
            {p.grade ? <Chip text={`${t('p_grade')}: ${p.grade}`} /> : null}
            {p.health_status ? <Chip text={`${t('f_health')}: ${t(p.health_status)}`} kind={p.health_status === 'good' ? 'default' : 'bad'} /> : null}
            <Chip text={t(c.status || 'active')} kind={c.status === 'active' ? 'ok' : 'default'} />
          </View>
          {d.guardian_phone ? <View style={{ marginTop: space.md }}><Button kind="ghost" title={t('p_call')} onPress={() => void Linking.openURL(`tel:${String(d.guardian_phone).replace(/[^0-9+]/g, '')}`)} /></View> : null}
        </Card>

        {infoGroups.map((g, gi) => (
          <IGroup key={g.id} title={fieldLabel(g, lang)}>
            {gi === 0 ? (editing === 'status'
              ? <InlineField key="status" status={c.status || 'active'} id={id} details={d} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(t('p_saved')); r.reload(); }} />
              : <IField key="status" testID="field-status" label={t('f_status')} value={t(c.status || 'active')} onPress={canEdit ? () => setEditing('status') : undefined} />) : null}
            {g.fields.map((f) => (editing === f.k
              ? <InlineField key={f.k} field={f} group={g} id={id} details={d} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(t('p_saved')); r.reload(); }} />
              : <IField key={f.k} testID={`field-${f.k}`} label={fieldLabel(f, lang)} value={displayValue(f, d[f.k], lang)} onPress={canEdit ? () => setEditing(f.k) : undefined} />))}
          </IGroup>
        ))}

        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('sec_bank')}</Text>
          {bank ? (
            <>
              <Row title={t('f_holder')} subtitle={bank.holder || '-'} />
              <Row title={t('f_bankname')} subtitle={bank.bank_name || '-'} />
              <Row title={t('f_last4')} subtitle={`•••• ${bank.last4}`} />
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
                <Text style={{ flex: 1, fontWeight: '600', color: color.ink }}>{t('verify')}</Text>
                {app.can('bank.verify') ? <Switch testID="verify" accessibilityLabel={t('verify')} value={!!bank.verified} onValueChange={(v) => void verify(v)} trackColor={{ true: color.lime }} /> : <Chip text={t(bank.verified ? 'verify' : 'notver')} />}
              </View>
            </>
          ) : <Body muted>{c.pay_type === '' ? t('no_pay') : t('no_bank')}</Body>}
          {canEdit ? <Button kind="ghost" title={`${t('o_edit')}: ${t('sec_bank')}`} onPress={() => setEditGroup(GROUPS.find((g) => g.id === 'bank')!)} /> : null}
        </Card>

        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('sec_photos')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {photos.map((pid) => (
              <View key={String(pid)}>
                <Pressable testID={`photo-${pid}`} accessibilityRole="button" accessibilityLabel={t('gv_title')} onPress={() => setGallery(photos.findIndex((x) => x === pid))}>
                  <PrivateImage path={`children/${id}/photos/${pid}`} style={{ width: 90, height: 120, borderRadius: 12, overflow: 'hidden' }} />
                </Pressable>
                {canEdit ? <Pressable accessibilityRole="button" accessibilityLabel={t('p_remove_q')} onPress={() => removePhoto(pid)} style={{ position: 'absolute', top: 4, end: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: color.white, fontSize: 16, lineHeight: 18 }}>×</Text></Pressable> : null}
              </View>
            ))}
            {canEdit ? (
              <Pressable testID="addPhotoBtn" accessibilityRole="button" onPress={() => setPhotoSheet(true)} style={{ width: 90, height: 120, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: color.muted, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <Icon name="plus" size={22} tint={color.muted} /><Text style={{ color: color.muted, fontSize: 12, textAlign: 'center' }}>{t('p_add_photo')}</Text>
              </Pressable>
            ) : null}
          </View>
          {gallery !== null ? <Gallery items={photos.map((pid) => ({ key: String(pid), path: `children/${id}/photos/${pid}` }))} start={gallery} title={personName(c)} onClose={() => setGallery(null)} /> : null}
          {c.photo_updates && app.can('updates.review') ? <PhotoSchedule id={id} pu={c.photo_updates} onChanged={r.reload} /> : null}
        </Card>

        {app.can('documents.view') && c.documents ? (
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('sec_docs')}</Text>
            {c.documents.map((doc: { type: string; on_file: boolean }) => (
              <Row key={doc.type} title={t(`d_${doc.type}`)} subtitle={t(doc.on_file ? 'doc_on' : 'doc_missing')}
                trailing={<View style={{ flexDirection: 'row', gap: 6 }}>{doc.on_file ? <Button testID={`view-${doc.type}`} kind="ghost" title={t('doc_view')} onPress={() => setViewDoc(doc.type)} disabled={!app.online} /> : null}{app.can('documents.upload') && DOC_TYPES.includes(doc.type) ? <Button kind="ghost" title={t(doc.on_file ? 'doc_replace' : 'doc_upload')} onPress={() => void uploadDoc(doc.type)} /> : null}</View>} />
            ))}
          </Card>
        ) : null}

        <NameRequestBox query={`child_id=${id}`} onDone={r.reload} />
        {app.can('orphans.accounts') ? (
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('p_account')}</Text>
            <Row title={c.account ? `@${c.account}` : t('p_noacct')} subtitle={t(c.account ? 'oa_reset' : 'acc_one')} onPress={app.online ? () => setAcct(true) : undefined} />
          </Card>
        ) : null}

        {app.partner === 'dar_al_ber' && app.can('children.view') ? (
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('rp_title')}</Text>
            <Button testID="openReport" kind="ghost" title={t('fm_open')} onPress={() => nav.push({ name: 'report', id })} />
          </Card>
        ) : null}

        <Card>
          <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('sec_record')}</Text>
          <Row title={t('p_added')} subtitle={c.created_at ?? '-'} />
          <Row title={t('p_updated')} subtitle={c.updated_at ?? '-'} />
          <Row title={t('p_submitted')} subtitle={c.form_submitted_at ? new Date(c.form_submitted_at).toLocaleString(locale()) : '-'} />
          <Row title={t('p_photos')} subtitle={String(photos.length)} />
        </Card>
      </AppScroll>

      {viewDoc ? <DocViewer childId={id} type={viewDoc} onClose={() => setViewDoc(null)} /> : null}
      {acct ? <OneAccountSheet id={id} name={personName(c)} has={!!c.account} onClose={() => setAcct(false)} onDone={r.reload} /> : null}
      <PhotoPicker visible={photoSheet} onClose={() => setPhotoSheet(false)} onUse={addPhoto} />
      {editGroup ? <SectionEditor group={editGroup} details={d} id={id} onClose={() => setEditGroup(null)} onSaved={() => { setEditGroup(null); toast(t('p_saved')); r.reload(); }} /> : null}
    </View>
  );
}

/**
 * One value turned into its own editor, right where it was: the input, then Cancel and Save. Only this field is sent, the rest of the profile is not touched.
 * Needs a connection (as on the website).
 */
function InlineField({ field, group, status, id, details, onClose, onSaved, top }: { field?: Field; group?: Group; status?: string; id: number; details: Record<string, unknown>; onClose: () => void; onSaved: () => void; top?: boolean }) {
  const app = useApp();
  const lang = getLang();
  const [draft, setDraft] = useState(status !== undefined ? status : String(details[field!.k] ?? ''));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const key = status !== undefined ? 'status' : field!.k;
  async function save() {
    setErr('');
    const res = status !== undefined ? { body: { status: draft } } : fieldBody(field!, draft, details);
    if ('error' in res) { setErr(res.error.message); return; }
    setBusy(true);
    try { await app.engine.write('PATCH', `children/${id}`, res.body, { online: true }); onSaved(); }
    catch (e: any) {
      setBusy(false);
      if (e?.offline) { setErr(t('p_conn')); return; }
      const m = mapErrors(e?.errors);
      setErr(m[key] ?? Object.values(m)[0] ?? e?.message ?? '');
    }
  }
  return (
    <IEditor top={top}>
      {status !== undefined
        ? <SelectField label={t('f_status')} value={draft} options={STATUSES.map((s) => ({ value: s[0], label: optionLabel(s, lang) }))} onChange={setDraft} error={err} />
        : <FormFields group={{ ...group!, fields: [field!] }} values={{ [key]: draft }} onChange={(_k, v) => setDraft(v)} errors={err ? { [key]: err } : {}} />}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm }}>
        <Button testID="cancelField" kind="ghost" title={t('cancel')} onPress={onClose} />
        <Button testID="saveField" title={t('save')} onPress={() => void save()} busy={busy} />
      </View>
    </IEditor>
  );
}

/** Edit one group of fields (needs a connection, as in the PWA). Used for the bank account, which is saved as a whole. */
function SectionEditor({ group, details, id, onClose, onSaved }: { group: Group; details: Record<string, unknown>; id: number; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [values, setValues] = useState<Values>(() => valuesFrom(details));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setErrors({}); setMsg('');
    const res = buildBody(values, true);
    if ('error' in res) { setErrors({ [res.error.field]: res.error.message }); setMsg(res.error.message); return; }
    // only this group's fields are sent: the rest of the profile is not touched
    const keys = new Set(group.fields.map((f) => f.k));
    const body: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(res.body)) if (keys.has(k) || (group.id === 'bank' && k === 'bank') || (group.id === 'responsible' && k === 'guardian')) body[k] = v;
    if (group.id === 'bank') for (const k of ['bank_holder', 'bank_name', 'bank_last4']) delete body[k];
    setBusy(true);
    try { await app.engine.write('PATCH', `children/${id}`, body, { online: true }); onSaved(); }
    catch (e: any) { setBusy(false); if (e?.offline) { setMsg(t('p_conn')); return; } const m = mapErrors(e?.errors); if (Object.keys(m).length) setErrors(m); else setMsg(e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('p_edit_sec', { s: fieldLabel(group, getLang()) })} onClose={onClose}>
      <View>
        <FormFields group={group} values={values} onChange={(k, v) => setValues((p) => ({ ...p, [k]: v }))} errors={errors} />
        {group.id === 'bank' ? <Body muted>{t('bank_reverify')}</Body> : null}
      </View>
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <View style={{ flex: 1 }}><Button kind="ghost" title={t('cancel')} onPress={onClose} /></View>
        <View style={{ flex: 1 }}><Button testID="saveSection" title={t('save')} onPress={save} busy={busy} /></View>
      </View>
    </Sheet>
  );
}
