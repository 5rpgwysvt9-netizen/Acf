import * as ImageManipulator from 'expo-image-manipulator';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Text, TextInput } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { t } from '../../i18n';
import { useNav } from '../../nav/stack';
import { AppScroll } from '../../ui/AppScroll';
import { BackBar, Loading, PrivateImage, SelectField } from '../../ui/extra';
import { Icon } from '../../ui/Icon';
import { Banner, Button, Sheet } from '../../ui/kit';
import { pickImages } from '../../ui/pickers';
import { color, radius, shadow, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { COUNTRIES } from './reportLists';
import {
  ALL, Answers, body, check, COUNTS, F, fmt, LogLine, monthNowKey, monthOptions, mlabel, ORG, pageOf, pages, Report, reviewRows, statusTxt, val, W,
} from './reportForm';

interface Teacher { name_ar?: string | null; name_en?: string | null; ref?: string | null; number?: string | null }
const AR = { writingDirection: 'rtl' as const, textAlign: 'right' as const };

/**
 * The monthly performance report of a sponsored teacher (UPDATE-118…): one question per page, as the foundation's form.
 * The teacher opens their own (no id); the Education supervisor opens a teacher's (id) and may fill it in, correct a sent one and mark it reviewed.
 * Every "Next" saves the draft. Needs a connection (the answers are kept on the server, never queued).
 */
export function PerfReportScreen({ id, month: start, section }: { id?: number; month?: string; section?: boolean }) {
  const app = useApp();
  const nav = useNav();
  const office = !!id;
  const [month, setMonth] = useState(() => (start && start <= monthNowKey() ? start : monthNowKey()));
  const [tt, setTt] = useState<Teacher | null>(null);
  const [rep, setRep] = useState<Report | null>(null);
  const [v, setV] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [phBusy, setPhBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [menu, setMenu] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const base = office ? `edu/teachers/${id}/` : 'me/';
  const repPath = office ? `edu/teachers/${id}/performance/${month}` : `me/reports/${month}`;

  const load = useCallback(async () => {
    setLoadErr(''); setRep(null);
    try {
      const a = await app.engine.get<{ teacher: Teacher }>(base + (office ? 'performance' : 'teacher'), { cache: false });
      setTt(a.data?.teacher ?? null);
      const r = await app.engine.get<Report>(repPath, { cache: false });
      const d = r.data as Report;
      setRep(d); setV({ ...(d?.answers ?? {}), month }); setStep(0); setErrs({}); setMsg('');
    } catch (e: any) { setLoadErr(e?.offline ? W.offline : e?.message ?? W.err_fail); }
  }, [app.engine, base, office, repPath, month]);
  useEffect(() => { void load(); }, [load]);

  const title = section ? <Text accessibilityRole="header" style={[{ fontSize: 22, fontWeight: '700', color: color.ink, paddingHorizontal: space.lg, paddingTop: space.md }, AR]}>{W.title}</Text> : <BackBar title={W.title} onBack={nav.pop} action={rep && office ? <Pressable testID="prMenu" accessibilityRole="button" accessibilityLabel="⋯" onPress={() => setMenu(true)} hitSlop={8} style={{ padding: 6 }}><Icon name="dots" size={22} /></Pressable> : undefined} />;
  if (!rep) return <View style={{ flex: 1 }}>{title}{loadErr ? <View style={{ padding: space.lg, gap: space.md }}><Banner kind="bad" text={loadErr} /><Button title={t('retry')} kind="ghost" onPress={() => void load()} /></View> : <Loading text={W.loading} />}</View>;

  const photos = rep.photos ?? [];
  const list = pages(v);
  const last = list.length - 1;
  const i = Math.max(0, Math.min(step, last));
  const pg = list[i];
  const fixing = office && rep.status === 'submitted';
  const readOnly = !!rep.locked && !office;
  const set = (k: string, x: string | null) => { setV((o) => ({ ...o, [k]: x })); setErrs((e) => ({ ...e, [k]: '' })); };
  const fail = (e: any) => {
    const fe = (e?.errors ?? {}) as Record<string, string[]>;
    if (e?.status === 423 || e?.code === 'LOCKED') { setMsg(W.locked); return; }
    setMsg(e?.offline ? W.offline : Object.keys(fe).length ? W.err_bad : W.err_fail);
    const m: Record<string, string> = {};
    for (const k of Object.keys(fe)) m[k] = k === 'photos' ? W.ph_need : k === 'acknowledged' ? W.ack_need : W.err_bad;
    setErrs(m);
    const k0 = Object.keys(fe)[0]; if (k0) setStep(pageOf(v, k0));
  };
  const showBad = (bad: [string, string][]) => {
    if (!bad.length) return false;
    setErrs(Object.fromEntries(bad)); setMsg(W.err_missing);
    if (!bad.some((b) => pageOf(v, b[0]) === i && b[0] !== 'photos') && !(pg.k === 'photos' && bad.some((b) => b[0] === 'photos'))) setStep(bad[0][0] === 'photos' ? last - 1 : pageOf(v, bad[0][0]));
    return true;
  };
  async function write(submit: boolean, then?: () => void) {
    if (busy) return;
    setMsg(''); setErrs({});
    if (showBad(check(v, photos.length, submit))) return;
    setBusy(true);
    try {
      const r = await app.engine.write('PUT', repPath, body(v, submit), { online: true });
      const d = (r.data ?? null) as Report | null;
      if (d) { setRep(d); setV((o) => ({ ...(d.answers ?? o), month })); }
      if (submit) { toast(W.sent_ok); setStep(last); } else if (!then) toast(W.saved);
      then?.();
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  const next = () => {
    if (fixing) { setMsg(''); if (showBad(check(v, photos.length, false))) return; setStep(Math.min(last, i + 1)); return; }
    void write(false, () => setStep((s) => Math.min(pages(v).length - 1, s + 1)));
  };
  async function addPhotos() {
    const room = 10 - photos.length; if (room <= 0) return;
    const picked = await pickImages(room); if (!picked) return;
    setPhBusy(true); setErrs((e) => ({ ...e, photos: '' }));
    try {
      for (const a of picked) {
        const k = Math.min(1, 1600 / Math.max(a.width || 1600, a.height || 1600));
        const img = await ImageManipulator.ImageManipulator.manipulate(a.uri).resize({ width: Math.round((a.width || 1600) * k) }).renderAsync();
        const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
        const r = await app.engine.write('POST', `${repPath}/photos`, {}, { online: true, files: [{ field: 'photo', uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' }] });
        if (r.data) setRep(r.data as Report);
      }
    } catch (e: any) { setErrs((x) => ({ ...x, photos: e?.offline ? W.offline : W.ph_bad })); } finally { setPhBusy(false); }
  }
  function delPhoto(pid: number) {
    Alert.alert(W.ph_del, '', [{ text: W.no, style: 'cancel' }, { text: W.yes, style: 'destructive', onPress: async () => {
      try { const r = await app.engine.write('DELETE', `${repPath}/photos/${pid}`, null, { online: true }); if (r.data) setRep(r.data as Report); } catch (e) { fail(e); }
    } }]);
  }
  async function markReviewed() {
    try { const r = await app.engine.write('POST', `${repPath}/review`, {}, { online: true }); if (r.data) setRep(r.data as Report); toast(W.review_ok); setMenu(false); }
    catch (e: any) { toast(e?.offline ? W.offline : W.err_fail); }
  }

  const who = [tt?.name_ar || tt?.name_en || '', tt?.ref || '', tt?.number || ''].filter(Boolean).join(' · ');
  const statusLine = `${W.title} · ${statusTxt(rep.status)}${rep.status === 'none' ? '' : ` · ${rep.filled_by === 'supervisor' ? W.by_s : W.by_t}`}${rep.reviewed ? ` · ${W.reviewed}` : ''}`;
  const head = (
    <View style={{ gap: 2 }}>
      {who ? <Text style={[{ fontWeight: '700', color: color.ink, fontSize: 16 }, AR]}>{who}</Text> : null}
      <Text testID="prStatus" style={[{ color: color.muted, fontSize: 13 }, AR]}>{statusLine}</Text>
    </View>
  );

  const photoGrid = (ro: boolean) => (
    <View style={{ gap: space.sm }}>
      {!ro ? (
        <>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: space.md }}>
            <Button testID="prPhAdd" kind="ghost" title={`+ ${W.ph_add}`} onPress={() => void addPhotos()} busy={phBusy} disabled={photos.length >= 10 || !app.online} />
            <Text style={{ color: color.muted }}>{fmt(W.ph_n, { n: photos.length })}</Text>
          </View>
          <Text style={[{ color: color.muted, fontSize: 13 }, AR]}>{photos.length >= 10 ? W.ph_full : W.ph_note}</Text>
          {phBusy ? <Text style={[{ color: color.muted }, AR]}>{W.ph_up}</Text> : null}
          {errs.photos ? <Text style={[{ color: color.danger }, AR]}>{errs.photos}</Text> : null}
        </>
      ) : null}
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space.sm }}>
        {photos.map((p) => (
          <View key={p.id} style={{ width: 96, height: 96, borderRadius: radius.sm, overflow: 'hidden' }}>
            <PrivateImage path={`${repPath}/photos/${p.id}`} style={{ width: 96, height: 96 }} />
            {!ro ? <Pressable testID={`prPhDel-${p.id}`} accessibilityRole="button" accessibilityLabel={W.ph_del} onPress={() => delPhoto(p.id)} style={{ position: 'absolute', top: 4, left: 4, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}><Icon name="trash" size={16} tint="#fff" /></Pressable> : null}
          </View>
        ))}
      </View>
    </View>
  );

  const roField = (k: string) => {
    const x = k === 'month' ? mlabel(month) : val(v, k);
    return (
      <View key={k} style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.line, gap: 2 }}>
        <Text style={[{ color: color.muted, fontSize: 13 }, AR]}>{W[F[k][0]]}</Text>
        <Text selectable style={[{ color: color.ink, fontSize: 15 }, AR]}>{x === '' ? W.empty : x}</Text>
      </View>
    );
  };
  const allAnswers = <View>{ALL.map(roField)}<Text style={[{ fontWeight: '700', color: color.ink, marginTop: space.md }, AR]}>{W.f_photos}</Text>{photoGrid(true)}</View>;

  function input(k: string) {
    const [, kind] = F[k];
    const x = val(v, k);
    const e = errs[k];
    if (k === 'org_name') return <View style={[box, { flexDirection: 'row-reverse', alignItems: 'center', gap: space.sm, backgroundColor: color.fill }]}><Icon name="lock" size={18} tint={color.muted} /><Text style={[{ color: color.ink, flex: 1 }, AR]}>{ORG}</Text></View>;
    if (kind === 'month') return <SelectField hideLabel label={W.f_month} value={month} options={monthOptions(month).filter((o) => !o.off).map((o) => ({ value: o.value, label: o.label }))} onChange={(m) => { if (m && m !== month && m <= monthNowKey()) setMonth(m); }} />;
    if (kind === 'country') return <SelectField hideLabel label={W.f_country} value={x} error={e} options={[{ value: '', label: W.choose }, ...(x && !COUNTRIES.includes(x) ? [x] : []).concat(COUNTRIES).map((c) => ({ value: c, label: c }))]} onChange={(c) => set(k, c || null)} />;
    if (kind === 'yn' || kind === 'count') {
      const opts = kind === 'yn' ? [W.yes, W.no] : COUNTS;
      return (
        <View accessibilityRole="radiogroup" style={{ flexDirection: kind === 'yn' ? 'column' : 'row-reverse', flexWrap: 'wrap', gap: space.sm }}>
          {opts.map((o) => {
            const on = x === o;
            return (
              <Pressable key={o} testID={`pr-${k}-${o}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o} onPress={() => set(k, o)}
                style={[box, { flexDirection: 'row-reverse', alignItems: 'center', gap: space.md, minWidth: kind === 'count' ? 56 : undefined, justifyContent: kind === 'count' ? 'center' : 'flex-start', borderColor: on ? color.ink : color.line, borderWidth: on ? 2 : 1, backgroundColor: on ? color.accentSoft : color.card }]}>
                {kind === 'yn' ? <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? color.ink : color.muted, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.ink }} /> : null}</View> : null}
                <Text style={{ fontSize: 17, fontWeight: on ? '700' : '500', color: color.ink }}>{o}</Text>
              </Pressable>
            );
          })}
          {e ? <Text style={[{ color: color.danger }, AR]}>{e}</Text> : null}
        </View>
      );
    }
    const num = kind === 'num';
    const step1 = (d: number) => set(k, String(Math.max(0, (parseInt(x, 10) || 0) + d)));
    return (
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {num ? <Pressable accessibilityRole="button" accessibilityLabel="-" onPress={() => step1(-1)} style={stepper}><Text style={{ fontSize: 22, color: color.ink }}>−</Text></Pressable> : null}
          <TextInput testID={`pr-${k}`} accessibilityLabel={W[F[k][0]]} value={x} onChangeText={(s) => set(k, num ? s.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)) : s)}
            multiline={kind === 'long'} maxLength={kind === 'long' ? 3000 : num ? 9 : 200} keyboardType={num ? 'number-pad' : 'default'}
            style={[box, { flex: 1, fontSize: 16, color: color.ink, minHeight: kind === 'long' ? 130 : 50, textAlignVertical: kind === 'long' ? 'top' : 'center', borderColor: e ? color.danger : color.line }, num ? { textAlign: 'center', writingDirection: 'ltr' } : AR]} />
          {num ? <Pressable accessibilityRole="button" accessibilityLabel="+" onPress={() => step1(1)} style={stepper}><Text style={{ fontSize: 22, color: color.ink }}>+</Text></Pressable> : null}
        </View>
        {e ? <Text style={[{ color: color.danger }, AR]}>{e}</Text> : null}
      </View>
    );
  }

  if (readOnly) {
    return (
      <View style={{ flex: 1 }}>
        {title}
        <AppScroll contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
          <View style={card}>{head}<Banner text={W.locked} />{allAnswers}</View>
        </AppScroll>
      </View>
    );
  }

  const pct = last ? Math.round((i / last) * 100) : 100;
  const label = pg.k === 'photos' ? W.f_photos : pg.k === 'review' ? W.s9 : `${W[F[pg.k][0]]}${pg.k !== 'month' ? ' *' : ''}`;
  const hint = F[pg.k]?.[2];
  return (
    <View style={{ flex: 1 }}>
      {title}
      <AppScroll keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 140 }}>
        <View testID="prCard" style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
            <Pressable testID="prSave" accessibilityRole="button" accessibilityLabel={fixing ? W.save_fix : W.save} onPress={() => void write(fixing)} disabled={busy}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: color.line }}>
              <Icon name="check" size={16} /><Text style={{ color: color.ink, fontWeight: '600' }}>{fixing ? W.save_fix : W.save}</Text>
            </Pressable>
            <View style={{ flex: 1 }}>{head}</View>
          </View>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ gap: 4 }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: color.fill, overflow: 'hidden', flexDirection: 'row-reverse' }}><View style={{ width: `${pct}%`, backgroundColor: color.lime }} /></View>
            <Text style={[{ color: color.muted, fontSize: 12 }, AR]}>{fmt(W.pct, { n: pct })}</Text>
          </View>
          {i === 0 ? <View style={{ backgroundColor: color.fill, borderRadius: radius.sm, padding: space.md }}><Text style={[{ color: color.text, fontSize: 14, lineHeight: 22 }, AR]}><Text style={{ fontWeight: '700' }}>{W.alerts}: </Text>{W.note1} {W.note2} {W.req_mark}</Text></View> : null}
          {fixing && i === 0 ? <Banner text={W.fixnote} /> : null}
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: color.muted, fontSize: 12 }}>{fmt(W.q_of, { n: i + 1, m: list.length })}</Text>
              <Text style={[{ color: color.brand, fontSize: 13, fontWeight: '600' }, AR]}>{W[pg.sec]}</Text>
            </View>
            <Text accessibilityRole="header" testID="prQ" style={[{ fontSize: 20, fontWeight: '700', color: color.ink, lineHeight: 30 }, AR]}>{label}</Text>
            {hint ? <Text style={[{ color: color.muted, fontSize: 14 }, AR]}>{W[hint]}</Text> : null}
          </View>
          {pg.k === 'review' ? (
            <View style={{ gap: space.sm }}>
              {all ? allAnswers : reviewRows(v, photos.length).map((r) => {
                const full = r.m > 0 && r.n >= r.m;
                return (
                  <Pressable key={r.t} testID={`prGo-${r.i}`} accessibilityRole="button" accessibilityLabel={`${W.rv_edit}: ${r.t}`} onPress={() => { setStep(r.i); setAll(false); }}
                    style={[box, { flexDirection: 'row-reverse', alignItems: 'center', gap: space.md, borderColor: full ? color.line : color.lime }]}>
                    <Icon name={full ? 'check' : 'edit'} size={18} />
                    <View style={{ flex: 1 }}>
                      <Text style={[{ fontWeight: '700', color: color.ink }, AR]}>{r.t}</Text>
                      <Text style={[{ color: color.muted, fontSize: 13 }, AR]}>{r.ph !== undefined ? fmt(W.rv_ph, { n: r.ph }) : fmt(W.rv_ans, { n: r.n, m: r.m })}</Text>
                    </View>
                  </Pressable>
                );
              })}
              <Button testID="prAll" kind="ghost" title={all ? W.rv_less : W.rv_all} onPress={() => setAll((x) => !x)} />
            </View>
          ) : pg.k === 'photos' ? photoGrid(false) : input(pg.k)}
          {msg ? <Banner kind="bad" text={msg} /> : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              {i < last ? <Button testID="prNext" title={W.next} onPress={next} busy={busy} disabled={!app.online} />
                : <Button testID="prSend" title={fixing ? W.fix : W.send} onPress={() => void write(true)} busy={busy} disabled={!app.online} />}
            </View>
            <View style={{ flex: 1 }}><Button testID="prBack" kind="ghost" title={W.back} onPress={() => setStep(Math.max(0, i - 1))} disabled={i === 0} /></View>
          </View>
        </View>
      </AppScroll>
      {menu ? (
        <Sheet visible title={W.title} onClose={() => setMenu(false)}>
          <View style={{ gap: space.sm }}>
            {rep.status === 'submitted' && !rep.reviewed ? <Button testID="prReview" title={W.mark_rev} onPress={() => void markReviewed()} /> : null}
            {rep.reviewed ? <Text style={[{ color: color.muted }, AR]}>{`${W.reviewed} · ${fmt(W.rev_by, { n: rep.reviewed.by ?? '', d: adate(rep.reviewed.at) })}`}</Text> : null}
            <LogList log={rep.log} />
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}

function adate(s?: string) { if (!s) return ''; const d = new Date(s); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); }

/** Who sent, corrected or reviewed the report, and what changed. */
function LogList({ log }: { log?: LogLine[] }) {
  if (!log?.length) return null;
  return (
    <View style={{ gap: space.sm, marginTop: space.sm }}>
      <Text accessibilityRole="header" style={[{ fontWeight: '700', color: color.ink, fontSize: 16 }, AR]}>{W.log}</Text>
      {log.map((l, n) => {
        const ch = l.changes ? Object.keys(l.changes).map((k) => { const d = l.changes![k]; return `${k.replace(/_/g, ' ')}: ${d[0] ?? '-'} ← ${d[1] ?? '-'}`; }).join('; ') : '';
        return (
          <View key={n} style={{ borderBottomWidth: 1, borderBottomColor: color.line, paddingVertical: space.xs }}>
            <Text style={[{ fontWeight: '700', color: color.ink }, AR]}>{l.action === 'submitted' ? W.l_sent : l.action === 'reviewed' ? W.l_rev : W.l_fix}</Text>
            <Text style={[{ color: color.muted, fontSize: 13 }, AR]}>{`${l.by ?? ''} · ${adate(l.at)}`}</Text>
            {ch ? <Text style={[{ color: color.text, fontSize: 13 }, AR]}>{ch}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const box = { borderWidth: 1, borderColor: color.line, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 12, backgroundColor: color.card };
const stepper = { width: 46, height: 50, borderRadius: radius.sm, borderWidth: 1, borderColor: color.line, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: color.card };
// the form is Arabic in both app languages: its layout is fixed (written left to right, rows ordered for Arabic) so it does not flip
const card = { direction: 'ltr' as const, backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: color.cardLine, ...shadow };
