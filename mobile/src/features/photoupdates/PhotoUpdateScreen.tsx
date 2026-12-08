import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { dateOnly, personName, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Body, Button, Card, Chip, Field, Row } from '../../ui/kit';
import { Gallery } from '../../ui/Gallery';
import { PullRefresh } from '../../ui/PullRefresh';
import { StatusScreen } from '../../ui/StatusScreen';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { GROUPS, fieldLabel } from '../orphans/form';
import { IField, IGroup } from '../settings/IosList';
import { orphanNo, type UpdateDetail } from './types';
import { AppScroll } from '../../ui/AppScroll';

const label = (k: string, lang: string) => { for (const g of GROUPS) { const x = g.fields.find((y) => y.k === k); if (x) return fieldLabel(x, lang); } return k; };
const show = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : typeof v === 'boolean' ? (v ? '✓' : '✗') : String(v));

/**
 * One update from a family: who it is for, the typed number, "How is the child?", each answer with the answer on file under it and a tick, the photos with a tick,
 * Approve selected and Reject (with an optional note). When no orphan matched, search and choose one first. Nothing changes a profile until Approve. Needs a connection.
 */
export function PhotoUpdateScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const lang = app.lang;
  const r = useResource<UpdateDetail>(`photo-updates/${id}`, { cache: false });
  const d = r.data;
  const [fields, setFields] = useState<string[] | null>(null);
  const [photos, setPhotos] = useState<number[] | null>(null);
  const [child, setChild] = useState<{ id: number; label: string } | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: number; ref: string | null; name_en?: string | null; name_ar?: string | null }[]>([]);
  const [note, setNote] = useState('');
  const [rej, setRej] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [gallery, setGallery] = useState<number | null>(null);

  // everything is ticked at first; the person unticks what should not be taken over
  const allFields = (d?.fields ?? []).map((x) => x.k);
  const allPhotos = Array.from({ length: d?.photos ?? 0 }, (_x, i) => i);
  const selF = fields ?? allFields, selP = photos ?? allPhotos;

  useEffect(() => {
    if (!d || d.child || !app.online) return;
    const h = setTimeout(() => { app.engine.get<any[]>(`photo-updates/children?q=${encodeURIComponent(q)}`, { cache: false }).then((x) => setFound(x.data ?? []), () => setFound([])); }, 250);
    return () => clearTimeout(h);
  }, [d, q, app.online, app.engine]);

  if (!d) return <View style={{ flex: 1 }}><BackBar title={t('pu_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <StatusScreen text={app.online ? r.error : null} onRetry={r.reload} />}</View>;
  const open = d.status === 'pending';
  const who = d.child ? personName(d.child) : t('pu_not_found');
  const tick = (list: number[] | string[], v: number | string) => (list as (number | string)[]).includes(v) ? (list as (number | string)[]).filter((x) => x !== v) : [...(list as (number | string)[]), v];

  async function approve() {
    if (!d) return;
    if (!d.child && !child) { setMsg(t('pu_needs_child')); return; }
    setBusy('approve'); setMsg('');
    try {
      const body: Record<string, unknown> = { fields: selF, photos: selP };
      if (!d.child && child) body.child_id = child.id;
      const res = await app.engine.write('POST', `photo-updates/${id}/approve`, body, { online: true });
      const a = (res.data ?? {}).applied ?? { fields: [], photos: 0, removed: 0 };
      toast(t('pu_done_ok', { f: a.fields.length, p: a.photos }) + (a.removed ? t('pu_done_removed', { n: a.removed }) : ''));
      r.reload();
    } catch (e: any) { setMsg(e?.offline ? t('need_conn') : e?.code === 'ALREADY_REVIEWED' ? t('pu_already') : e?.code === 'NEEDS_CHILD' ? t('pu_needs_child') : e?.message ?? ''); }
    finally { setBusy(''); }
  }
  async function reject() {
    setBusy('reject'); setMsg('');
    try { await app.engine.write('POST', `photo-updates/${id}/reject`, note.trim() ? { note: note.trim() } : {}, { online: true }); toast(t('pu_rejected')); setRej(false); r.reload(); }
    catch (e: any) { setMsg(e?.offline ? t('need_conn') : e?.code === 'ALREADY_REVIEWED' ? t('pu_already') : e?.message ?? ''); }
    finally { setBusy(''); }
  }

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={d.reference} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{child ? child.label : who}</Text>
          <Text style={{ color: color.muted }}>{[orphanNo(d.orphan_no), d.child?.ref, d.submitted_at ? dateOnly(d.submitted_at) : ''].filter(Boolean).join(' · ')}</Text>
          <View style={{ flexDirection: 'row', marginTop: space.sm }}><Chip text={t(`pu_s_${d.status}`)} kind={d.status === 'pending' ? 'bad' : d.status === 'approved' ? 'ok' : 'default'} /></View>
        </Card>

        {!d.child ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('pu_choose_child')}</Text>
            {open ? <Field testID="pickChildQ" label={t('pu_search_child')} value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} /> : null}
            {open ? found.map((c) => <Row key={c.id} testID={`pickChild-${c.id}`} title={personName(c)} subtitle={c.ref ?? ''} selected={child?.id === c.id} onPress={() => setChild({ id: c.id, label: personName(c) })} />) : null}
            {(d.candidates ?? []).length ? (d.candidates ?? []).map((c) => <Row key={`c${c.id}`} title={personName(c)} subtitle={c.ref ?? ''} selected={child?.id === c.id} onPress={open ? () => setChild({ id: c.id, label: personName(c) }) : undefined} />) : null}
          </Card>
        ) : null}

        {d.how_is ? <IGroup title={t('pu_how')}><IField label={t('pu_how')} value={d.how_is} /></IGroup> : null}

        {(d.fields ?? []).length ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink, fontSize: 17 }}>{t('pu_answers')}</Text>
            {(d.fields ?? []).map((x) => (
              <Row key={x.k} testID={`ans-${x.k}`} title={`${label(x.k, lang)}: ${show(x.value)}`} subtitle={t('pu_on_file', { v: show(x.current) })} selected={selF.includes(x.k)} onPress={open ? () => setFields(tick(selF, x.k) as string[]) : undefined} />
            ))}
          </Card>
        ) : null}

        {d.photos > 0 ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink, fontSize: 17 }}>{t('pu_photos')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm }}>
              {allPhotos.map((n) => {
                const on = selP.includes(n);
                return (
                  <Pressable key={n} testID={`ph-${n}`} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !open }} disabled={!open} onPress={() => setPhotos(tick(selP, n) as number[])}
                    style={{ width: 104, height: 138, borderRadius: 14, overflow: 'hidden', borderWidth: on ? 3 : 1, borderColor: on ? color.ink : color.line }}>
                    <PrivateImage path={`photo-updates/${id}/photos/${n}`} style={{ width: '100%', height: '100%' }} />
                    <Pressable testID={`phOpen-${n}`} accessibilityRole="button" accessibilityLabel={t('gv_title')} onPress={() => setGallery(n)} hitSlop={6} style={{ position: 'absolute', bottom: 6, end: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' }}><Icon name="search" size={15} /></Pressable>
                    <View style={{ position: 'absolute', top: 6, end: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: on ? color.ink : color.white, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={16} tint={color.white} /> : null}</View>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}

        {gallery !== null ? <Gallery items={allPhotos.map((n) => ({ key: String(n), path: `photo-updates/${id}/photos/${n}` }))} start={gallery} title={d.reference} onClose={() => setGallery(null)} /> : null}
        {d.note ? <Body muted>{d.note}</Body> : null}
        {msg ? <Banner kind="bad" text={msg} /> : null}
        {open ? (
          <View style={{ gap: space.sm }}>
            <Button testID="approve" title={t('pu_approve')} onPress={() => void approve()} busy={busy === 'approve'} disabled={!app.online || !!busy} />
            <Button testID="reject" kind="ghost" title={t('pu_reject')} onPress={() => setRej(true)} disabled={!app.online || !!busy} />
          </View>
        ) : d.applied ? <Body muted>{t('pu_done_ok', { f: d.applied.fields.length, p: d.applied.photos })}</Body> : null}
        {rej ? (
          <Card>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('pu_reject_q')}</Text>
            <Field testID="rejectNote" label={t('pu_note')} value={note} onChangeText={setNote} multiline />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><Button kind="ghost" title={t('cancel')} onPress={() => setRej(false)} /></View>
              <View style={{ flex: 1 }}><Button testID="rejectGo" kind="danger" title={t('pu_reject')} onPress={() => void reject()} busy={busy === 'reject'} /></View>
            </View>
          </Card>
        ) : null}
      </AppScroll>
    </View>
  );
}
