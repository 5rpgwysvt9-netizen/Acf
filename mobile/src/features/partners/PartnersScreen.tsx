import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { StatusScreen } from '../../ui/StatusScreen';
import { useApp } from '../../app/runtime';
import { choosePartner, partnerName, type Partner } from '../../data/partners';
import { useResource } from '../../data/useResource';
import { locale, t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, H1, PasswordField, Sheet } from '../../ui/kit';
import { pickDocument } from '../../ui/pickers';
import { FilePick } from '../../ui/FilePick';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { PartnerLogo } from './PartnerLogo';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

interface ReportForm { available: boolean; current?: { uploaded_at: string; fields: number }; org_name: string; country: string }

/** Partners (President): pause and resume (with your own password; never delete), and the report form of Dar Al Ber. Needs a connection. */
export function PartnersScreen() {
  const app = useApp();
  const r = useResource<(Partner & { paused_at?: string | null })[]>('partners');
  const [change, setChange] = useState<{ p: Partner; to: 'pause' | 'resume' } | null>(null);
  const list = r.data;
  return (
    <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
      <View><H1>{t('pa_title')}</H1><Body muted>{t('pa_note')}</Body></View>
      {!list ? (r.loading ? <Loading /> : <StatusScreen text={r.error} onRetry={r.reload} />) : list.map((p) => (
        <Card key={p.code}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <PartnerLogo code={p.code} name={p.name_en} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: color.ink, fontSize: 16 }}>{partnerName(p, app.lang)}</Text>
              {p.name_ar && app.lang !== 'ar' ? <Text style={{ color: color.muted, writingDirection: 'rtl', textAlign: 'left' }}>{p.name_ar}</Text> : null}
            </View>
            <Chip text={t(`pt_s_${p.status}`)} kind={p.status === 'active' ? 'ok' : p.status === 'paused' ? 'bad' : 'default'} />
          </View>
          {p.status === 'paused' && p.paused_at ? <Body muted>{t('pa_since', { d: new Date(p.paused_at).toLocaleString(locale()) })}</Body> : null}
          {p.status === 'not_setup' ? <Body muted>{t('pa_setup')}</Body> : null}
          {p.status === 'active' ? <Button testID={`pause-${p.code}`} kind="ghost" title={t('pa_pause')} onPress={() => setChange({ p, to: 'pause' })} /> : null}
          {p.status === 'paused' ? <Button testID={`resume-${p.code}`} title={t('pa_resume')} onPress={() => setChange({ p, to: 'resume' })} /> : null}
          {p.code === 'dar_al_ber' && p.status !== 'not_setup' ? <ReportFormCard /> : null}
        </Card>
      ))}
      {change ? <PauseSheet p={change.p} to={change.to} onClose={() => setChange(null)} onDone={(updated) => {
        setChange(null); toast(t(change.to === 'pause' ? 'pa_done_p' : 'pa_done_r'));
        // the partner we work in may have just been paused: pick a working one (the President may stay to look)
        if (Array.isArray(updated)) { const pick = choosePartner(updated, app.partner, app.can('partners.manage')); if (pick && pick.code !== app.partner) void app.selectPartner(pick.code); }
        void app.refreshMe(); r.reload();
      }} /> : null}
    </AppScroll>
  );
}

function PauseSheet({ p, to, onClose, onDone }: { p: Partner; to: 'pause' | 'resume'; onClose: () => void; onDone: (list: unknown) => void }) {
  const app = useApp();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const n = partnerName(p, app.lang);
  async function go() {
    setErr(''); setMsg('');
    if (!pw) { setErr(t('required')); return; }
    setBusy(true);
    try { const res = await app.engine.write('POST', `partners/${p.code}/${to}`, { admin_password: pw }, { online: true }); onDone(res.data); }
    catch (e: any) { setBusy(false); const f = e?.errors?.admin_password?.[0]; if (f) setErr(f); else setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t(to === 'pause' ? 'pa_pause_q' : 'pa_resume_q', { n })} onClose={onClose}>
      <Body muted>{t(to === 'pause' ? 'pa_pause_txt' : 'pa_resume_txt', { n })}</Body>
      <PasswordField label={t('pa_pw')} value={pw} onChangeText={setPw} error={err} testID="pt_admin_password" />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="confirmPartner" kind={to === 'pause' ? 'ghost' : 'main'} title={t(to === 'pause' ? 'pa_pause' : 'pa_resume')} onPress={go} busy={busy} />
    </Sheet>
  );
}

function ReportFormCard() {
  const app = useApp();
  const r = useResource<ReportForm>('partners/dar_al_ber/report-form', { cache: false });
  const [open, setOpen] = useState(false);
  const RF = r.data;
  async function upload() {
    const a = await pickDocument('application/pdf');
    if (!a) return;
    toast(t('rf_checking'));
    try { await app.engine.write('POST', 'partners/dar_al_ber/report-form', {}, { online: true, files: [{ field: 'file', uri: a.uri, name: a.name || 'form.pdf', type: 'application/pdf' }] }); toast(t('rf_added')); r.reload(); }
    catch (e: any) { toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  if (!RF) return <Body muted>{r.error ?? '…'}</Body>;
  return (
    <View style={{ gap: space.sm, marginTop: space.sm }}>
      <Text style={{ fontWeight: '700', color: color.ink }}>{t('rf_title')}</Text>
      <Body muted>{RF.available && RF.current ? t('rf_have', { d: new Date(RF.current.uploaded_at).toLocaleString(locale()), f: RF.current.fields }) : t('rf_none')}</Body>
      <Body muted>{t('rf_on', { o: RF.org_name, c: RF.country })}</Body>
      <FilePick testID="rfUpload" title={t(RF.available ? 'rf_replace' : 'rf_add')} types="application/pdf" file={RF.available && RF.current ? { name: `${t('rf_title')} (PDF)` } : null} onPress={() => void upload()} />
      <Button kind="ghost" title={t('rf_details')} onPress={() => setOpen(true)} />
      {open ? <DetailsSheet RF={RF} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); toast(t('rf_saved')); r.reload(); }} /> : null}
    </View>
  );
}

function DetailsSheet({ RF, onClose, onSaved }: { RF: ReportForm; onClose: () => void; onSaved: () => void }) {
  const app = useApp();
  const [org, setOrg] = useState(RF.org_name);
  const [country, setCountry] = useState(RF.country || 'PH');
  const [e1, setE1] = useState(''); const [e2, setE2] = useState(''); const [msg, setMsg] = useState('');
  async function save() {
    setE1(''); setE2(''); setMsg('');
    const c = country.trim().toUpperCase();
    if (!org.trim()) { setE1(t('required')); return; }
    if (!/^[A-Z]{2}$/.test(c)) { setE2(t('rf_country')); return; }
    try { await app.engine.write('PUT', 'partners/dar_al_ber/report-form', { org_name: org.trim(), country: c }, { online: true }); onSaved(); }
    catch (e: any) { setMsg(e?.offline ? t('need_conn') : e?.message ?? ''); }
  }
  return (
    <Sheet visible title={t('rf_details')} onClose={onClose}>
      <Field label={t('rf_org')} value={org} onChangeText={setOrg} error={e1} maxLength={150} />
      <Field label={t('rf_country')} value={country} onChangeText={setCountry} error={e2} maxLength={2} autoCapitalize="characters" />
      {msg ? <Banner kind="bad" text={msg} /> : null}
      <Button testID="saveRf" title={t('save')} onPress={save} />
    </Sheet>
  );
}
