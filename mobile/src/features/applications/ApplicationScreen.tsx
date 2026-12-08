import React, { useState } from 'react';
import { Gallery } from '../../ui/Gallery';
import { isImageName, removeFile } from '../../data/download';
import { Linking, Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { useResource } from '../../data/useResource';
import { getLang, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PrivateImage } from '../../ui/extra';
import { Banner, Button, Card, Chip, Field, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { displayValue, fieldLabel, GROUPS } from '../orphans/form';
import { appName } from './ApplicationsScreen';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

/** One application: what the family wrote, photos and papers; approve it into an orphan record or reject it (needs a connection). */
export function ApplicationScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const r = useResource<any>(`applications/${id}`);
  const [reject, setReject] = useState(false);
  const [gallery, setGallery] = useState<number | null>(null);          // the photos gallery
  const [docGallery, setDocGallery] = useState<number | null>(null);    // the documents gallery: a separate set, never mixed with the photos
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const a = r.data;
  if (!a) return <View style={{ flex: 1 }}><BackBar title={t('ad_title')} onBack={nav.pop} />{r.loading ? <Loading /> : <Banner kind="bad" text={r.error ?? ''} />}</View>;
  const d = a.details ?? {};
  const lang = getLang();

  async function approve() {
    setBusy(true); setMsg('');
    try {
      const res = await app.engine.write('POST', `applications/${id}/approve`, {}, { online: true });
      toast(t('ad_done'));
      nav.replace({ name: 'person', id: res.data.child.id });
    } catch (e: any) { setBusy(false); setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  async function doReject() {
    setBusy(true); setMsg('');
    try {
      await app.engine.write('POST', `applications/${id}/reject`, { note: note.trim() || null }, { online: true });
      setReject(false); toast(t('ad_rejected')); r.reload(); setBusy(false);
    } catch (e: any) { setBusy(false); setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  const types: string[] = a.document_types ?? [];
  // a picture opens in the documents gallery at the tapped one; anything else (a PDF) goes to the system viewer
  async function openDoc(i: number) {
    if (!app.online) { toast(t('need_conn')); return; }
    try {
      const d = await app.download(`applications/${id}/documents/${i}`, { where: 'tmp', fallbackName: types[i] || 'document' });
      if (isImageName(d.name)) { removeFile(d.uri); setDocGallery(i); } else await app.openFile(d);
    } catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('ad_title')} onBack={nav.pop} />
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}>
        <Card>
          <Text style={{ fontSize: 22, fontWeight: '700', color: color.ink }}>{appName(a)}</Text>
          <Text style={{ color: color.muted }}>{a.reference}{a.submitted_at ? ` · ${new Date(a.submitted_at).toLocaleString(locale())}` : ''}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, marginVertical: space.sm }}><Chip text={t(`ap_${a.status}`)} kind={a.status === 'new' ? 'bad' : a.status === 'approved' ? 'ok' : 'default'} /></View>
          {a.note ? <Text style={{ color: color.text }}>{a.note}</Text> : null}
          {msg ? <Banner kind="bad" text={msg} /> : null}
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            {a.status === 'new' && app.can('applications.review') ? (
              <>
                <Button testID="approve" title={t('ad_approve')} onPress={approve} busy={busy} disabled={!app.online} />
                <Button kind="ghost" testID="reject" title={t('ad_reject')} onPress={() => setReject(true)} disabled={!app.online} />
              </>
            ) : null}
            {a.status === 'approved' && a.child_id ? <Button title={t('ad_open')} onPress={() => nav.replace({ name: 'person', id: a.child_id })} /> : null}
            {d.guardian_phone ? <Button kind="ghost" title={t('ad_call')} onPress={() => void Linking.openURL(`tel:${String(d.guardian_phone).replace(/[^0-9+]/g, '')}`)} /> : null}
          </View>
        </Card>

        {GROUPS.filter((g) => !g.staff).map((g) => {
          const fields = g.fields.filter((f) => !f.staff);
          if (!fields.length) return null;
          return (
            <Card key={g.id}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{fieldLabel(g, lang)}</Text>
              {fields.map((f) => <Row key={f.k} title={fieldLabel(f, lang)} subtitle={displayValue(f, d[f.k], lang)} />)}
            </Card>
          );
        })}

        {a.documents ? (
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ad_docs')}</Text>
            <Text style={{ color: color.muted }}>{t(a.method === 'documents' ? 'ad_docs_note' : 'ad_docs_note2')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {Array.from({ length: a.documents }, (_, i) => (
                <Pressable key={i} testID={`appDoc-${i}`} accessibilityRole="button" accessibilityLabel={t(`d_${types[i] || 'other'}`)} onPress={() => void openDoc(i)} style={{ width: 96 }}>
                  <PrivateImage path={`applications/${id}/documents/${i}`} style={{ width: 96, height: 128, borderRadius: 12, overflow: 'hidden' }} />
                  <Text style={{ fontSize: 11, color: color.muted }} numberOfLines={2}>{t(`d_${types[i] || 'other'}`)}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        ) : null}
        {a.photos ? (
          <Card>
            <Text style={{ fontSize: 18, fontWeight: '700', color: color.ink }}>{t('ad_photos')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {Array.from({ length: a.photos }, (_, i) => <Pressable key={i} testID={`appPhoto-${i}`} accessibilityRole="button" accessibilityLabel={t('gv_title')} onPress={() => setGallery(i)}><PrivateImage path={`applications/${id}/photos/${i}`} style={{ width: 90, height: 120, borderRadius: 12, overflow: 'hidden' }} /></Pressable>)}
            </View>
          </Card>
        ) : null}
      {docGallery !== null && a ? <Gallery items={Array.from({ length: a.documents ?? 0 }, (_x, i) => ({ key: `d${i}`, path: `applications/${id}/documents/${i}`, label: t(`d_${(a.document_types ?? [])[i] || 'other'}`) }))} start={docGallery} caption={t('gv_docs_sent')} onClose={() => setDocGallery(null)} /> : null}
      {gallery !== null && a ? <Gallery items={Array.from({ length: a.photos ?? 0 }, (_x, i) => ({ key: String(i), path: `applications/${id}/photos/${i}` }))} start={gallery} title={t('ad_photos')} onClose={() => setGallery(null)} /> : null}
      </AppScroll>
      <Sheet visible={reject} title={t('ad_reject_q')} onClose={() => setReject(false)}>
        <Field label={t('ad_note')} value={note} onChangeText={setNote} multiline />
        {msg ? <Banner kind="bad" text={msg} /> : null}
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
          <View style={{ flex: 1 }}><Button kind="ghost" title={t('cancel')} onPress={() => setReject(false)} /></View>
          <View style={{ flex: 1 }}><Button kind="danger" title={t('ad_reject')} onPress={doReject} busy={busy} /></View>
        </View>
      </Sheet>
    </View>
  );
}
