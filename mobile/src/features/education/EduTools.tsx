import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { removeFile } from '../../data/download';
import { partnerName } from '../../data/partners';
import { getLang, t } from '../../i18n';
import { FilePick } from '../../ui/FilePick';
import { Loading, SelectField } from '../../ui/extra';
import { Banner, Body, Button, PasswordField, Sheet } from '../../ui/kit';
import { pickDocument, PickedFile } from '../../ui/pickers';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { csvCell } from '../attendance/time';

export interface TeacherCred { number?: string | null; ref?: string | null; name_en?: string | null; name_ar?: string | null; username: string; password: string }
/** The new sign-in details as a spreadsheet (the website's columns; text that looks like a formula stays text). */
export function credsCsv(rows: TeacherCred[]): string {
  const head = ['Number', 'Reference', 'Name (English)', 'Name (Arabic)', 'Username', 'Temporary password'].map(csvCell).join(',');
  return '﻿' + [head, ...rows.map((c) => [c.number, c.ref, c.name_en, c.name_ar, c.username, c.password].map(csvCell).join(','))].join('\r\n');
}
async function shareOnce(name: string, text: string, title: string) {
  const uri = `${FileSystem.cacheDirectory}${name}`;
  try { await FileSystem.writeAsStringAsync(uri, text); if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: title }); }
  finally { removeFile(uri); }
}
const msgOf = (e: any) => (e?.offline ? t('edu_conn') : e?.message ?? '');

/**
 * Education › Accounts for all sponsored teachers: makes a sign-in for every sponsored teacher that has none, a batch at a time.
 * Asks for my password; the passwords are shown once and can be shared as a spreadsheet (the file is deleted right after).
 */
export function TeacherAccountsSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [sum, setSum] = useState<{ total: number; with_account: number; without_account: number } | null>(null);
  const [err, setErr] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState('');
  const [creds, setCreds] = useState<TeacherCred[] | null>(null);
  const [skipped, setSkipped] = useState<{ name?: string; ref?: string; number?: string; reason?: string }[]>([]);
  useEffect(() => {
    let live = true;
    app.engine.get<any>('edu/teacher-accounts', { cache: false }).then((r) => { if (live) setSum(r.data); }, (e) => { if (live) setErr(msgOf(e)); });
    return () => { live = false; };
  }, [app.engine]);
  async function go() {
    if (!sum) return;
    setErr('');
    if (!pw) { setErr(t('tb_pw')); return; }
    setBusy(true);
    let got: TeacherCred[] = [];
    setProg(t('tb_busy', { d: 0, t: sum.without_account }));
    try {
      for (;;) {
        const r = await app.engine.write('POST', 'edu/teacher-accounts', { confirm_password: pw }, { online: true });
        const d = r.data ?? {};
        if (d.skipped) setSkipped(d.skipped);
        got = got.concat(d.credentials ?? []);
        setProg(t('tb_busy', { d: got.length, t: sum.without_account }));
        if (!(d.remaining > 0 && d.created > 0)) break;
      }
      setCreds(got); onDone();
    } catch (e: any) {
      if (got.length) { setCreds(got); toast(msgOf(e)); } else setErr(e?.errors?.confirm_password?.[0] ?? msgOf(e));
    } finally { setBusy(false); setPw(''); }
  }
  if (creds) {
    return (
      <Sheet visible title={t('tb_btn')} onClose={onClose}>
        <Text testID="tbDone" style={{ fontWeight: '700', color: color.ink }}>{t('tb_done', { n: creds.length })}</Text>
        {creds.length ? <View style={{ marginVertical: space.md }}><Button testID="tbCsv" title={t('tb_csv')} onPress={() => void shareOnce('teacher-accounts.csv', credsCsv(creds), t('tb_csv'))} /></View> : null}
        <View style={{ gap: space.sm }}>
          {creds.map((c) => (
            <View key={c.username}>
              <Text selectable style={{ fontWeight: '700', color: color.ink }}>{c.name_en || c.name_ar || c.username}</Text>
              <Text selectable style={{ color: color.text }}>{c.username} · {c.password}</Text>
            </View>
          ))}
        </View>
        {skipped.length ? (
          <View testID="tbSkipped" style={{ marginTop: space.md, gap: 4 }}>
            <Text style={{ fontWeight: '700', color: color.ink }}>{t('sk_title', { n: skipped.length })}</Text>
            <Body muted>{t('sk_sub')}</Body>
            {skipped.map((x, n) => <Text key={n} style={{ color: color.text }}>{`${x.name || x.ref || ''} · ${x.number ? `${x.number} · ` : ''}${t(`sk_${x.reason}`)}`}</Text>)}
          </View>
        ) : null}
      </Sheet>
    );
  }
  return (
    <Sheet visible title={t('tb_btn')} onClose={onClose}>
      {!sum ? (err ? <Banner kind="bad" text={err} /> : <Loading />) : (
        <View style={{ gap: space.sm }}>
          <Text testID="tbSum" style={{ fontWeight: '700', color: color.ink }}>{t('tb_sum', { w: sum.with_account, t: sum.total, n: sum.without_account })}</Text>
          {sum.without_account ? (
            <>
              <PasswordField testID="tbPw" label={t('tb_pw')} value={pw} onChangeText={setPw} autoComplete="current-password" />
              {err ? <Banner kind="bad" text={err} /> : null}
              {busy && prog ? <Text style={{ color: color.muted }}>{prog}</Text> : null}
              <Button testID="tbGo" title={t('tb_make', { n: sum.without_account })} onPress={() => void go()} busy={busy} disabled={!app.online} />
            </>
          ) : <Body muted>{t('tb_none')}</Body>}
        </View>
      )}
    </Sheet>
  );
}

interface ImpReport { new: number; existing?: number; repeated?: number; no_number?: number; ignored?: number; columns?: { name: number | null; number: number | null }; rows: { state: string; number?: string; first?: string; middle?: string; last?: string; english?: string }[] }
const col = (i: number | null | undefined) => (i === null || i === undefined ? t('ti_nocol') : String.fromCharCode(65 + i));

/**
 * Education › Import sponsored teachers: the list that came with the update, or a sheet (xlsx or csv) with number and name.
 * The server first checks the file (nothing is added) and shows what would be added; then it adds them. Nobody is added twice.
 */
export function ImportSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const lang = getLang();
  const sponsors = app.partners.filter((p) => (p as { id?: number }).id);
  const [sponsor, setSponsor] = useState(sponsors.length === 1 ? String((sponsors[0] as { id?: number }).id) : '');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [bundled, setBundled] = useState(false);
  const [rep, setRep] = useState<ImpReport | null>(null);
  const [nameCol, setNameCol] = useState<number | null>(null);
  const [numCol, setNumCol] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const manage = app.can('education.manage');

  /** The picked file is copied for each upload, because a sent file is removed from the phone afterwards. */
  async function upload(f: PickedFile, dry: boolean, cols: { n: number | null; k: number | null }) {
    const copy = `${FileSystem.cacheDirectory}import-${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`;
    await FileSystem.copyAsync({ from: f.uri, to: copy });
    const b: Record<string, unknown> = { sponsor_partner_id: sponsor, dry_run: dry ? '1' : '0' };
    if (cols.n !== null) b.name_col = cols.n;
    if (cols.k !== null) b.number_col = cols.k;
    try { return await app.engine.write('POST', 'edu/teachers/import', b, { online: true, files: [{ field: 'file', uri: copy, name: f.name, type: f.mimeType || 'application/octet-stream' }] }); }
    finally { removeFile(copy); }
  }
  async function look(f: PickedFile, cols = { n: nameCol, k: numCol }) {
    if (!sponsor) { setErr(t('ti_pick')); return; }
    setErr(''); setBusy(true); setRep(null);
    try { const r = await upload(f, true, cols); setRep(r.data as ImpReport); } catch (e) { setErr(msgOf(e)); } finally { setBusy(false); }
  }
  async function choose() {
    const f = await pickDocument(['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', 'text/comma-separated-values', 'text/plain']);
    if (!f) return;
    setFile(f); setBundled(false); setNameCol(null); setNumCol(null); await look(f, { n: null, k: null });
  }
  async function takeBundled() {
    if (!sponsor) { setErr(t('ti_pick')); return; }
    setErr(''); setBusy(true); setBundled(true);
    try { const r = await app.engine.write('POST', 'edu/teachers/import-bundled', { sponsor_partner_id: parseInt(sponsor, 10), dry_run: true }, { online: true }); setRep(r.data as ImpReport); }
    catch (e) { setBundled(false); setErr(msgOf(e)); } finally { setBusy(false); }
  }
  async function go() {
    setErr(''); setBusy(true);
    try {
      const r = bundled
        ? await app.engine.write('POST', 'edu/teachers/import-bundled', { sponsor_partner_id: parseInt(sponsor, 10), dry_run: false }, { online: true })
        : await upload(file as PickedFile, false, { n: nameCol, k: numCol });
      toast(t('ti_done', { n: (r.data as ImpReport)?.new ?? 0 })); onDone(); onClose();
    } catch (e) { setErr(msgOf(e)); } finally { setBusy(false); }
  }
  const again = () => { setRep(null); setFile(null); setBundled(false); setErr(''); };
  const colOpts = (none: boolean) => [...(none ? [{ value: '', label: t('ti_none') }] : []), ...Array.from({ length: 10 }, (_, n) => ({ value: String(n), label: String.fromCharCode(65 + n) }))];

  return (
    <Sheet visible title={t('ti_title')} onClose={onClose}>
      {busy && !rep ? <Body muted>{t('ti_reading')}</Body> : null}
      {!rep ? (
        <View style={{ gap: space.sm }}>
          <SelectField label={t('ti_sponsor')} value={sponsor} onChange={setSponsor}
            options={[{ value: '', label: '-' }, ...sponsors.map((p) => ({ value: String((p as { id?: number }).id), label: partnerName(p, lang) }))]} />
          {manage ? (
            <>
              <Button testID="impBundled" title={t('ti_bundled')} onPress={() => void takeBundled()} disabled={busy || !app.online} />
              <Body muted>{t('ti_bundled_note')}</Body>
              <Text style={{ color: color.muted, fontWeight: '600', marginTop: space.sm }}>{t('ti_or')}</Text>
            </>
          ) : null}
          <Body muted>{t('ti_note')}</Body>
          <FilePick testID="impFile" title={t('ti_file')} types=".xlsx, .csv" onPress={() => void choose()} disabled={busy || !app.online} />
          {err ? <Banner kind="bad" text={err} /> : null}
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          {([['ti_new', rep.new], ['ti_existing', rep.existing], ['ti_repeated', rep.repeated], ['ti_nonum', rep.no_number], ['ti_ignored', rep.ignored]] as [string, number | undefined][])
            .filter(([, n], i) => i === 0 || (n ?? 0) > 0).map(([k, n]) => <Text key={k} testID={k} style={{ color: color.ink }}>{`• ${t(k, { n: n ?? 0 })}`}</Text>)}
          {rep.columns ? <Body muted>{t('ti_cols', { a: col(rep.columns.name), b: col(rep.columns.number) })}</Body> : null}
          {!bundled && rep.columns ? (
            <View>
              <Text style={{ color: color.ink, fontWeight: '600' }}>{t('ti_change')}</Text>
              <SelectField label={t('ti_col_name')} value={String(nameCol ?? rep.columns.name ?? '')} options={colOpts(false)} onChange={(x) => setNameCol(x === '' ? null : Number(x))} />
              <SelectField label={t('ti_col_num')} value={String(numCol ?? rep.columns.number ?? '')} options={colOpts(true)} onChange={(x) => setNumCol(x === '' ? null : Number(x))} />
              <Button kind="ghost" title={t('ti_recheck')} onPress={() => file && void look(file)} disabled={busy} />
            </View>
          ) : null}
          {rep.rows.filter((x) => x.state === 'new').length ? (
            <View style={{ gap: 4 }}>
              <Text style={{ color: color.ink, fontWeight: '600' }}>{t('ti_sample')}</Text>
              {rep.rows.filter((x) => x.state === 'new').slice(0, 8).map((x, n) => (
                <Text key={n} style={{ color: color.text }}>{`${x.number || '-'}  ${[x.first, x.middle, x.last].filter(Boolean).join(' · ')}${x.english ? `  (${x.english})` : ''}`}</Text>
              ))}
            </View>
          ) : <Body muted>{t('ti_zero')}</Body>}
          {err ? <Banner kind="bad" text={err} /> : null}
          <Button testID="impGo" title={t('ti_go', { n: rep.new })} onPress={() => void go()} busy={busy} disabled={!rep.new || !app.online} />
          <Button kind="ghost" title={t('ti_other')} onPress={again} disabled={busy} />
        </View>
      )}
    </Sheet>
  );
}
