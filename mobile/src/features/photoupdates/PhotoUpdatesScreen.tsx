import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import { Pressable, Share, Switch, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { API_BASE } from '../../config';
import { useResource } from '../../data/useResource';
import { dateOnly, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { Icon } from '../../ui/Icon';
import { Loading, SearchBar, Segmented } from '../../ui/extra';
import { Banner, Body, Button, Chip, Field, H1, Row, Sheet } from '../../ui/kit';
import { PullRefresh } from '../../ui/PullRefresh';
import { SortButton, useSortChoice } from '../../ui/SortSheet';
import { SORTS, sortRows } from '../../ui/sorting';
import { StatusScreen } from '../../ui/StatusScreen';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { normalize, GROUPS, fieldLabel } from '../orphans/form';
import type { DueAnswer, Every, FormAnswer, UpdateRow } from './types';
import { formLink, orphanNo } from './types';
import { AppScroll } from '../../ui/AppScroll';

const TABS = ['due', 'waiting', 'done'] as const;
const nameOf = (r: UpdateRow) => (r.child ? personName(r.child) : orphanNo(r.orphan_no) || r.reference);

/**
 * Photo updates (staff with `updates.review`): Due (orphans whose photos are due), Waiting (what families sent, to approve) and Done (approved or rejected).
 * The three dots hold the form link, Edit the form and Schedule for everyone. Needs a connection.
 */
export function PhotoUpdatesScreen() {
  const app = useApp();
  const nav = useNav();
  const due = useResource<DueAnswer>('photo-updates/due', { cache: false });
  const waiting = useResource<UpdateRow[]>('photo-updates?status=pending', { cache: false });
  const ok = useResource<UpdateRow[]>('photo-updates?status=approved', { cache: false });
  const no = useResource<UpdateRow[]>('photo-updates?status=rejected', { cache: false });
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState('');
  const [sort, setSort] = useSortChoice('updates');
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState<'form' | 'schedule' | null>(null);
  const words = normalize(q).split(' ').filter(Boolean);
  const hit = (s: string) => !words.length || words.every((w) => normalize(s).includes(w));

  const dueItems = useMemo(() => sortRows((due.data?.items ?? []).filter((x) => hit(`${x.name_en ?? ''} ${x.name_ar ?? ''} ${x.ref ?? ''}`)), sort,
    (x) => ({ id: x.child_id, name_en: x.name_en, name_ar: x.name_ar, number: x.ref, updated: x.last_at }), []),   // eslint-disable-next-line react-hooks/exhaustive-deps
  [due.data, q, sort]);
  const rows = (list: UpdateRow[] | null) => sortRows((list ?? []).filter((x) => hit(`${nameOf(x)} ${x.reference} ${x.orphan_no ?? ''}`)), sort,
    (x) => ({ id: x.id, name_en: x.child?.name_en ?? null, name_ar: x.child?.name_ar ?? null, number: x.orphan_no, updated: x.submitted_at, status: x.status }), ['pending', 'approved', 'rejected']);
  const waitRows = useMemo(() => rows(waiting.data), [waiting.data, q, sort]);   // eslint-disable-line react-hooks/exhaustive-deps
  const doneRows = useMemo(() => rows([...(ok.data ?? []), ...(no.data ?? [])]), [ok.data, no.data, q, sort]);   // eslint-disable-line react-hooks/exhaustive-deps
  const counts = [due.data?.counts?.due ?? due.data?.items.length ?? 0, waiting.data?.length ?? 0, (ok.data?.length ?? 0) + (no.data?.length ?? 0)];
  const loaded = due.data && waiting.data;
  const reloadAll = () => { due.reload(); waiting.reload(); ok.reload(); no.reload(); };
  const link = formLink(API_BASE);

  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1 }}><H1>{t('pu_title')}</H1><Body muted>{t('pu_sub')}</Body></View>
        <Pressable testID="puMenu" accessibilityRole="button" accessibilityLabel={t('pu_menu')} onPress={() => setMenu(true)} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' }}><Icon name="dots" size={22} /></Pressable>
      </View>
      {loaded ? <Segmented options={TABS.map((k, i) => `${t(`pu_${k}`)} (${counts[i]})`)} value={tab} onChange={setTab} /> : null}
      {loaded ? <View style={{ gap: space.sm }}><SearchBar value={q} onChange={setQ} placeholder={t('search')} /><SortButton choices={SORTS.updates.filter((k) => k !== 'status' || tab === 2)} value={sort} onChange={setSort} /></View> : null}
      {!loaded ? (due.loading || waiting.loading ? <Loading /> : <StatusScreen text={due.error ?? waiting.error} onRetry={reloadAll} />) : null}

      {loaded && tab === 0 ? (dueItems.length === 0 ? <Body muted>{t('pu_none_due')}</Body> : dueItems.map((x) => (
        <Row key={x.child_id} testID={`due-${x.child_id}`} title={personName(x)} onPress={() => nav.push({ name: 'person', id: x.child_id })}
          subtitle={[x.ref, x.due_on ? t('pu_due_on', { d: dateOnly(x.due_on) }) : '', x.days_overdue ? t('pu_overdue', { n: x.days_overdue }) : '', x.last_at ? t('pu_last', { d: dateOnly(x.last_at) }) : t('pu_never')].filter(Boolean).join(' · ')}
          trailing={x.waiting ? <Chip text={t('pu_waiting_chip')} /> : undefined} />
      ))) : null}
      {loaded && tab === 1 ? (waitRows.length === 0 ? <Body muted>{t('pu_none_waiting')}</Body> : waitRows.map((x) => <UpdateItem key={x.id} x={x} onOpen={() => nav.push({ name: 'photoUpdate', id: x.id })} />)) : null}
      {loaded && tab === 2 ? (doneRows.length === 0 ? <Body muted>{t('pu_none_done')}</Body> : doneRows.map((x) => <UpdateItem key={x.id} x={x} onOpen={() => nav.push({ name: 'photoUpdate', id: x.id })} />)) : null}

      <Sheet visible={menu} title={t('pu_menu')} onClose={() => setMenu(false)}>
        <Body muted>{t('pu_link')}: {link}</Body>
        <Row testID="puCopy" icon="clip" title={t('pu_copy')} onPress={() => { void Clipboard.setStringAsync(link).then(() => toast(t('pu_copied'))); setMenu(false); }} />
        <Row testID="puShare" icon="share" title={t('pu_share')} onPress={() => { setMenu(false); void Share.share({ message: link }); }} />
        {app.can('updates.form') ? <Row testID="puEditForm" icon="edit" title={t('pu_edit_form')} onPress={() => { setMenu(false); setSheet('form'); }} /> : null}
        {app.can('updates.form') ? <Row testID="puSchedule" icon="calendar" title={t('pu_sched_all')} onPress={() => { setMenu(false); setSheet('schedule'); }} /> : null}
      </Sheet>
      {sheet === 'schedule' ? <ScheduleSheet onClose={() => setSheet(null)} onSaved={() => { setSheet(null); due.reload(); }} /> : null}
      {sheet === 'form' ? <FormSheet onClose={() => setSheet(null)} /> : null}
    </AppScroll>
  );
}

function UpdateItem({ x, onOpen }: { x: UpdateRow; onOpen: () => void }) {
  return (
    <Row testID={`up-${x.id}`} title={x.child ? personName(x.child) : t('pu_not_found')} onPress={onOpen}
      subtitle={[x.reference, orphanNo(x.orphan_no), x.submitted_at ? dateOnly(x.submitted_at) : '', t('pu_photos_n', { n: x.photos }), t('pu_answers_n', { n: x.answers })].filter(Boolean).join(' · ')}
      trailing={<Chip text={t(`pu_s_${x.status}`)} kind={x.status === 'pending' ? 'bad' : x.status === 'approved' ? 'ok' : 'default'} />} />
  );
}

/** Set how often every active orphan of this partner is asked for photos (`updates.form`). */
function ScheduleSheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [v, setV] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const EVERY: Every[] = [1, 3, 0];
  async function save() {
    setBusy(true); setErr('');
    try { await app.engine.write('POST', 'photo-updates/schedule-all', { every: EVERY[v] }, { online: true }); toast(t('pu_sched_saved')); onSaved(); }
    catch (e: any) { setBusy(false); setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('pu_sched_all')} onClose={onClose}>
      <Body muted>{t('pu_sched_note')}</Body>
      <Segmented options={EVERY.map((e) => t(`pu_every_${e}`))} value={v} onChange={setV} />
      {err ? <Banner kind="bad" text={err} /> : null}
      <Button testID="schedSave" title={t('save')} onPress={() => void save()} busy={busy} />
    </Sheet>
  );
}

/** Edit what the family form asks (`updates.form`): the photo, "How is the child?", the introduction and the questions (each may be required and may show the answer on file). */
function FormSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const lang = app.lang;
  const r = useResource<FormAnswer>('photo-updates/form', { cache: false });
  const [f, setF] = useState<FormAnswer | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const cur = f ?? r.data;
  const label = (k: string) => { for (const g of GROUPS) { const x = g.fields.find((y) => y.k === k); if (x) return fieldLabel(x, lang); } return k; };
  const set = (patch: Partial<FormAnswer>) => cur && setF({ ...cur, ...patch });
  const setField = (k: string, patch: Partial<FormAnswer['fields'][number]>) => cur && setF({ ...cur, fields: cur.fields.map((x) => (x.k === k ? { ...x, ...patch } : x)) });
  async function save() {
    if (!cur) return;
    setBusy(true); setErr('');
    try { await app.engine.write('PUT', 'photo-updates/form', { photo_required: cur.photo_required, how_is: cur.how_is, intro_en: cur.intro_en ?? '', intro_ar: cur.intro_ar ?? '', fields: cur.fields }, { online: true }); toast(t('pu_form_saved')); onClose(); }
    catch (e: any) { setBusy(false); setErr(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  const free = (cur?.askable ?? []).filter((k) => !cur?.fields.some((x) => x.k === k));
  return (
    <Sheet visible title={t('pu_edit_form')} onClose={onClose}>
      {!cur ? (r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />) : (
        <View style={{ gap: space.md }}>
          <Toggle testID="fmPhoto" label={t('pu_form_photo')} on={cur.photo_required} onChange={(v) => set({ photo_required: v })} />
          <Toggle testID="fmHow" label={t('pu_form_how')} on={cur.how_is} onChange={(v) => set({ how_is: v })} />
          <Field label={t('pu_form_intro_en')} value={cur.intro_en ?? ''} onChangeText={(v) => set({ intro_en: v })} multiline />
          <Field label={t('pu_form_intro_ar')} value={cur.intro_ar ?? ''} onChangeText={(v) => set({ intro_ar: v })} multiline />
          <Text style={{ fontWeight: '700', color: color.ink }}>{t('pu_form_fields')}</Text>
          {cur.fields.map((x) => (
            <View key={x.k} style={{ gap: 4, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, fontWeight: '600', color: color.ink }}>{label(x.k)}</Text>
                <Pressable testID={`fmRemove-${x.k}`} accessibilityRole="button" accessibilityLabel={t('pu_form_remove')} onPress={() => set({ fields: cur.fields.filter((y) => y.k !== x.k) })} hitSlop={8}><Icon name="trash" size={18} tint={color.muted} /></Pressable>
              </View>
              <Toggle testID={`fmReq-${x.k}`} label={t('pu_form_required')} on={x.required} onChange={(v) => setField(x.k, { required: v })} />
              <Toggle testID={`fmCur-${x.k}`} label={t('pu_form_current')} on={x.show_current} onChange={(v) => setField(x.k, { show_current: v })} />
            </View>
          ))}
          {free.length ? <Text style={{ fontWeight: '700', color: color.ink, marginTop: space.sm }}>{t('pu_form_add')}</Text> : null}
          {free.map((k) => <Row key={k} testID={`fmAdd-${k}`} icon="plus" title={label(k)} onPress={() => set({ fields: [...cur.fields, { k, required: false, show_current: false }] })} />)}
          {err ? <Banner kind="bad" text={err} /> : null}
          <Button testID="fmSave" title={t('save')} onPress={() => void save()} busy={busy} />
        </View>
      )}
    </Sheet>
  );
}

function Toggle({ label, on, onChange, testID }: { label: string; on: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
      <Text style={{ flex: 1, color: color.text }}>{label}</Text>
      <Switch testID={testID} accessibilityLabel={label} value={on} onValueChange={onChange} trackColor={{ true: color.lime }} />
    </View>
  );
}
