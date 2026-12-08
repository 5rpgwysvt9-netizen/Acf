import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import type { Downloaded } from '../../data/download';
import { getLang, locale, t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { BackBar, Loading, PillRow, SelectField } from '../../ui/extra';
import { Banner, Body, Button, Card, Chip, Field, BigText, FormHead } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { CHOICES, codeLetter, counterOf, draftFrom, KINDS, optionLabel, reportBody, reportYears, type Draft, type Kind } from './report';
import { PullRefresh } from '../../ui/PullRefresh';
import { AppScroll } from '../../ui/AppScroll';

/** The Dar Al Ber yearly report of one orphan: person responsible, the form's choices, three texts the system writes (change them freely), approve, and the PDF made from Dar Al Ber's own form on the server. Needs a connection. */
export function ReportScreen({ id }: { id: number }) {
  const app = useApp();
  const nav = useNav();
  const lang = getLang();
  const canEdit = app.can('children.update');
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<any>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [pdf, setPdf] = useState<Downloaded | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const { engine, online } = app;

  const got = useCallback((d: any) => { setData(d); setYear(d.year); setDraft(draftFrom(d.values)); setDirty(false); setAttempts({}); setFieldErr({}); }, []);
  useEffect(() => {
    let live = true;
    engine.get<any>(`children/${id}/report?year=${year}`, { cache: false }).then((r) => { if (live) got(r.data); }, (e) => { if (live) setLoadErr(e?.offline ? t('rp_conn') : e?.message ?? ''); });
    return () => { live = false; };
  // the year is read once per change; `got` only stores
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, id, online, year]);

  const edit = (patch: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...patch } : d)); setDirty(true); };
  const errs = (e: any) => {
    const m: Record<string, string> = {};
    for (const [k, v] of Object.entries<string[]>(e?.errors ?? {})) m[k.split('.')[0]] = v[0];
    if (Object.keys(m).length) { setFieldErr(m); setErr(''); } else setErr(e?.offline ? t('rp_conn') : e?.message ?? '');
  };

  async function save(): Promise<boolean> {
    if (!draft) return false;
    setErr(''); setFieldErr({});
    try { const r = await engine.write('PUT', `children/${id}/report`, reportBody(year, draft), { online: true }); got(r.data); return true; }
    catch (e) { errs(e); return false; }
  }
  async function onSave() { setBusy(true); if (await save()) toast(t('rp_saved')); setBusy(false); }
  async function onApprove(on: boolean) {
    setBusy(true);
    try {
      if (on && !(await save())) return;
      const r = await engine.write('POST', `children/${id}/report/approve`, { year, approved: on }, { online: true });
      got(r.data); toast(t(on ? 'rp_approved' : 'rp_unapproved'));
    } catch (e) { errs(e); } finally { setBusy(false); }
  }
  async function another(kind: Kind) {
    if (!draft) return;
    try {
      const r = await engine.write('POST', `children/${id}/report/write`, { year, kind, attempt: attempts[kind] ?? 0, avoid: draft[kind], choices: Object.fromEntries(CHOICES.filter((c) => draft.choices[c]).map((c) => [c, draft.choices[c]])) }, { online: true });
      const w = r.data;
      setDraft({ ...draft, [kind]: w.text, codes: { ...draft.codes, [String(w.code).charAt(0)]: w.code } });
      setAttempts((a) => ({ ...a, [kind]: w.attempt })); setDirty(true);
    } catch (e) { errs(e); }
  }
  async function makePdf() {
    setBusy(true); setErr(''); toast(t('rp_making'));
    try {
      if (dirty && canEdit && !(await save())) return;                     // the PDF shows what is on the screen
      const d = await app.download(`children/${id}/report/pdf?year=${year}`, { fallbackName: `Dar Al Ber report ${year}.pdf` });
      setPdf(d); toast(t('fm_saved'));
    } catch (e) { errs(e); } finally { setBusy(false); }
  }

  if (!data || !draft) return <View style={{ flex: 1 }}><BackBar title={t('rp_title')} onBack={nav.pop} />{loadErr ? <Banner kind="bad" text={loadErr} /> : <Loading />}</View>;
  const d = data;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={t('rp_title')} onBack={nav.pop} />
<BigText.Provider value>
      <AppScroll automaticallyAdjustKeyboardInsets refreshControl={<PullRefresh />} contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <FormHead />
        <Text style={{ color: color.muted }}>{t('rp_year')}</Text>
        <PillRow items={reportYears().map((y) => ({ k: String(y), label: String(y) }))} value={String(year)} onChange={(k) => { setData(null); setLoadErr(''); setYear(Number(k)); }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
          <Chip text={t(`rp_s_${d.status}`)} kind={d.status === 'approved' ? 'ok' : d.status === 'draft' ? 'bad' : 'default'} />
          {d.status === 'approved' && d.approved_by ? <Text style={{ color: color.muted, fontSize: 13 }}>{t('rp_by', { n: d.approved_by, d: new Date(d.approved_at).toLocaleString(locale()) })}</Text> : null}
        </View>
        {!d.form.available ? <Banner kind="bad" text={t('rp_noform')} /> : null}
        {d.missing?.length ? <Body muted>{t('rp_missing', { l: d.missing.map((m: string) => t(`m_${m}`)).join(lang === 'ar' ? '، ' : ', ') })}</Body> : null}
        {d.same_as_other?.length ? <Banner kind="bad" text={t('rp_same', { l: d.same_as_other.map((k: string) => t(`rp_t_${k}`)).join(', ') })} /> : null}
        {!canEdit ? <Body muted>{t('rp_ro')}</Body> : null}

        <Card>
          <Text style={H}>{t('rp_resp')}</Text>
          <Body muted>{t('rp_resp_note')}</Body>
          <Field label={t('rp_rname')} value={draft.responsible_name} onChangeText={(v) => edit({ responsible_name: v })} placeholder={d.auto?.responsible_name ?? ''} editable={canEdit} maxLength={150} error={fieldErr.responsible_name} testID="rep_rname" />
          <Field label={t('rp_rrel')} value={draft.responsible_relation} onChangeText={(v) => edit({ responsible_relation: v })} placeholder={d.auto?.responsible_relation ?? ''} editable={canEdit} maxLength={60} error={fieldErr.responsible_relation} />
        </Card>

        <Card>
          <Text style={H}>{t('rp_form_choices')}</Text>
          {CHOICES.map((k) => {
            const list: [string, string, string][] = d.options?.[k] ?? [];
            const auto = d.auto?.choices?.[k];
            const autoOpt = auto ? list.find((o) => o[0] === auto) : null;
            const none = autoOpt ? t('rp_from_rec', { v: optionLabel(autoOpt, lang) }) : t('rp_none_rec');
            return <SelectField key={k} label={t(`rp_c_${k}`)} value={draft.choices[k] ?? ''} options={[{ value: '', label: none }, ...list.map((o) => ({ value: o[0], label: optionLabel(o, lang) }))]} onChange={canEdit ? (v) => edit({ choices: { ...draft.choices, [k]: v } }) : () => undefined} />;
          })}
        </Card>

        <Body muted>{t('rp_texts')}</Body>
        {KINDS.map((k) => {
          const c = counterOf(draft[k], d.limits?.[k] ?? 9999);
          return (
            <Card key={k}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
                <Text style={[H, { flex: 1, fontSize: 15 }]}>{t(`rp_t_${k}`)}</Text>
                {canEdit ? <Button testID={`write-${k}`} kind="ghost" title={t('rp_another')} onPress={() => void another(k)} /> : null}
              </View>
              <Field label={t(`rp_t_${k}`)} value={draft[k]} onChangeText={(v) => { const codes = { ...draft.codes }; delete codes[codeLetter(k)]; edit({ [k]: v, codes } as Partial<Draft>); }} multiline numberOfLines={k === 'changes' ? 2 : 4} editable={canEdit} error={fieldErr[k]} testID={`rep_${k}`} />
              <Text style={{ fontSize: 12, color: c.over ? color.danger : color.muted }}>{t(c.text, { n: c.n, m: c.m })}</Text>
            </Card>
          );
        })}

        {err ? <Banner kind="bad" text={err} /> : null}
        {canEdit ? <Button testID="repSave" title={t('rp_save')} onPress={() => void onSave()} busy={busy} disabled={!app.online} /> : null}
        {canEdit ? <Button testID="repApprove" kind="ghost" title={t(d.status === 'approved' ? 'rp_unapprove' : 'rp_approve')} onPress={() => void onApprove(d.status !== 'approved')} disabled={busy || !app.online} /> : null}
        <Button testID="repPdf" kind="ghost" title={t('rp_pdf')} onPress={() => void makePdf()} disabled={busy || !d.form.available || !app.online} />
        {pdf ? <Card><Text style={{ fontWeight: '700', color: color.ink }}>{pdf.name}</Text><Button testID="openPdf" title={t('fm_open')} onPress={() => void app.openFile(pdf)} /></Card> : null}
      </AppScroll>
      </BigText.Provider>
    </View>
  );
}
const H = { fontSize: 18, fontWeight: '700' as const, color: color.ink };
