import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { removeFile } from '../../data/download';
import { t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Body, Button, PasswordField, Row, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { toast } from '../../ui/toast';
import { csvCell } from '../attendance/time';

type Kind = 'teacher' | 'orphan' | 'family';
const KINDS: Kind[] = ['teacher', 'orphan', 'family'];
export interface Code { username: string; password: string; name_en?: string | null; name_ar?: string | null; kind?: string; number?: string | null }

/** The one-time codes as CSV text (Excel-safe), the same columns as the web app. */
export function codesCsv(rows: Code[]): string {
  const head = [t('tp_c_name'), t('tp_c_kind'), 'Number', t('tp_c_user'), t('tp_c_code')].map(csvCell).join(',');
  return '﻿' + [head, ...rows.map((c) => [c.name_en || c.name_ar, c.kind ?? '', c.number ?? '', c.username, c.password].map(csvCell).join(','))].join('\r\n');
}

/** Share the list once from the app's temporary folder; the file is deleted right after and the codes are never kept on the phone. */
async function shareCodes(rows: Code[]) {
  const uri = `${FileSystem.cacheDirectory}one-time-codes.csv`;
  try {
    await FileSystem.writeAsStringAsync(uri, codesCsv(rows));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: t('tp_csv') });
  } finally { removeFile(uri); }
}

/**
 * Accounts › New one-time codes for many (UPDATE-131): teachers, orphans and families (never staff) each get their own code, valid 14 days,
 * and are signed out everywhere. Asks for my own password; the server works in batches. The codes are shown once.
 */
export function TempPasswordSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const { engine } = app;
  const [sum, setSum] = useState<Record<Kind, { total: number; not_changed_yet: number }> | null>(null);
  const [pick, setPick] = useState<Kind[]>([]);
  const [all, setAll] = useState(false);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [prog, setProg] = useState('');
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<Code[] | null>(null);
  useEffect(() => {
    let live = true;
    engine.get<Record<Kind, { total: number; not_changed_yet: number }>>('users/temporary-password', { cache: false }).then((r) => {
      if (!live) return; setSum(r.data); setPick(KINDS.filter((k) => r.data?.[k]?.not_changed_yet > 0));
    }, (e) => { if (live) setErr(e?.offline ? t('need_conn') : e?.message ?? ''); });
    return () => { live = false; };
  }, [engine]);

  async function go() {
    setErr('');
    if (!pick.length) { setErr(t('tp_none')); return; }
    if (!pw) { setErr(t('wz_need_confirm')); return; }
    setBusy(true);
    let got: Code[] = [], total = 0, renamed = 0, after = 0;
    try {
      for (;;) {
        const r = await engine.write('POST', 'users/temporary-password', { types: pick, include_all: all, confirm_password: pw, after }, { online: true });
        const d = r.data ?? {};
        got = got.concat(d.credentials ?? []); total += d.total ?? 0; renamed += d.usernames_changed ?? 0;
        setProg(t('tp_busy', { d: got.length }));
        if (!d.next_after) break;
        after = d.next_after;
      }
      toast(t('tp_done', { n: total, u: renamed })); setCodes(got); onDone();
    } catch (e: any) {
      if (got.length) { setCodes(got); toast(e?.offline ? t('need_conn') : e?.message ?? ''); }
      else setErr(e?.offline ? t('need_conn') : e?.errors?.confirm_password?.[0] ?? e?.message ?? '');
    } finally { setBusy(false); setPw(''); }
  }

  if (codes) {
    return (
      <Sheet visible title={t('tp_codes_title')} onClose={onClose}>
        <Body muted>{t('tp_codes_note')}</Body>
        {codes.length ? <View style={{ marginVertical: space.md }}><Button testID="tpCsv" title={t('tp_csv')} onPress={() => void shareCodes(codes)} /></View> : null}
        <View style={{ gap: space.sm }}>
          {codes.map((c) => (
            <View key={c.username}>
              <Text selectable style={{ fontWeight: '700', color: color.ink }}>{c.name_en || c.name_ar || c.username}</Text>
              <Text selectable style={{ color: color.text }}>{t('tp_c_user')}: {c.username} · {t('tp_c_code')}: {c.password}</Text>
            </View>
          ))}
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet visible title={t('tp_title')} onClose={onClose}>
      {!sum ? (err ? <Banner kind="bad" text={err} /> : <Loading />) : (
        <View style={{ gap: space.sm }}>
          <Body muted>{t('tp_lead')}</Body>
          {KINDS.map((k) => <Row key={k} testID={`tp-${k}`} title={t(`tp_${k}`)} subtitle={t('tp_counts', { t: sum[k]?.total ?? 0, w: sum[k]?.not_changed_yet ?? 0 })} selected={pick.includes(k)} onPress={() => setPick((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))} />)}
          <Row testID="tp-all" title={t('tp_all')} selected={all} onPress={() => setAll((v) => !v)} />
          <PasswordField testID="tpPw" label={t('u_confirm')} value={pw} onChangeText={setPw} autoComplete="current-password" />
          {err ? <Banner kind="bad" text={err} /> : null}
          {prog && busy ? <Text style={{ color: color.muted }}>{prog}</Text> : null}
          <Button testID="tpGo" title={t('tp_go')} onPress={() => void go()} busy={busy} disabled={!app.online} />
        </View>
      )}
    </Sheet>
  );
}
