import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import { removeFile } from '../../data/download';
import { t } from '../../i18n';
import { Loading } from '../../ui/extra';
import { Banner, Body, Button, PasswordField, Sheet } from '../../ui/kit';
import { color, space } from '../../ui/theme';
import { csvCell } from '../attendance/time';

export interface Credential { username: string; password: string; name_en?: string | null; name_ar?: string | null; external_no?: string | null; ref?: string }

/** The orphans' list of accounts as CSV text (Excel-safe). */
export function credentialsCsv(rows: Credential[]): string {
  const head = ['Orphan number', 'Reference', 'Name (English)', 'Name (Arabic)', 'Username', 'Temporary password'].map(csvCell).join(',');
  return '﻿' + [head, ...rows.map((c) => [c.external_no, c.ref, c.name_en, c.name_ar, c.username, c.password].map(csvCell).join(','))].join('\r\n');
}

function CredList({ rows }: { rows: Credential[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {rows.map((c) => (
        <View key={c.username}>
          <Text selectable style={{ fontWeight: '700', color: color.ink }}>{c.name_en || c.name_ar}</Text>
          <Text selectable style={{ color: color.text }}>{t('acc_user')}: {c.username} · {t('acc_temp')}: {c.password}</Text>
        </View>
      ))}
    </View>
  );
}

/** Share the credentials list once; the file lives in the app's temporary folder and is deleted right after. The passwords are never kept. */
async function shareCredentials(rows: Credential[]) {
  const uri = `${FileSystem.cacheDirectory}orphan-accounts.csv`;
  try {
    await FileSystem.writeAsStringAsync(uri, credentialsCsv(rows));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: t('acc_csv') });
  } finally { removeFile(uri); }
}

/** Create sign-in accounts for every orphan that has none (the server makes them in batches), after you type your own password. Needs a connection. */
export function AccountsSheet({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [sum, setSum] = useState<{ total: number; with_account: number; without_account: number } | null>(null);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [prog, setProg] = useState('');
  const [made, setMade] = useState<Credential[]>([]);
  const [busy, setBusy] = useState(false);
  const { engine } = app;
  useEffect(() => {
    let live = true;
    engine.get<any>('children/accounts', { cache: false }).then((r) => { if (live) setSum(r.data); }, (e) => { if (live) setErr(e?.offline ? t('need_conn') : e?.message ?? ''); });
    return () => { live = false; };
  }, [engine]);

  async function make() {
    if (!pw) { setErr(t('acc_need_pw')); return; }
    setErr(''); setBusy(true);
    let all: Credential[] = [];
    const total = sum?.without_account ?? 0;
    try {
      for (;;) {
        setProg(t('acc_busy', { d: all.length, t: total }));
        const r = await app.engine.write('POST', 'children/accounts', { confirm_password: pw }, { online: true });
        const d = r.data;
        all = all.concat(d.credentials ?? []); setMade(all);
        if (!(d.remaining > 0 && d.created > 0)) break;
      }
      setProg(t('acc_done', { n: all.length })); setPw('');
      if (all.length) await shareCredentials(all);
    } catch (e: any) { setErr(e?.errors?.confirm_password?.[0] ?? (e?.offline ? t('need_conn') : e?.message ?? '')); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible title={t('oa_title')} onClose={onClose}>
      <ScrollView automaticallyAdjustKeyboardInsets style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
        <Body muted>{t('oa_note')}</Body>
        {!sum ? (err ? null : <Loading />) : (
          <>
            <Text style={{ fontWeight: '700', color: color.ink, marginVertical: space.sm }}>{t('acc_sum', { t: sum.total, w: sum.with_account, n: sum.without_account })}</Text>
            {sum.without_account && !made.length ? (
              <>
                <PasswordField label={t('acc_pw')} value={pw} onChangeText={setPw} testID="accPw" />
                <Button testID="accMake" title={t('acc_make', { n: sum.without_account })} onPress={() => void make()} busy={busy} disabled={!app.online} />
              </>
            ) : !made.length ? <Body muted>{t('acc_none')}</Body> : null}
          </>
        )}
        {err ? <Banner kind="bad" text={err} /> : null}
        {prog ? <Text accessibilityLiveRegion="polite" style={{ color: color.muted, marginVertical: space.sm }}>{prog}</Text> : null}
        {made.length ? (
          <>
            <Banner text={t('acc_warn')} />
            <Button kind="ghost" title={t('acc_csv')} onPress={() => void shareCredentials(made)} />
            <CredList rows={made} />
          </>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

/** One orphan's account: create it, or set a new temporary password. Shown once, never saved. */
export function OneAccountSheet({ id, name, has, onClose, onDone }: { id: number; name: string; has: boolean; onClose: () => void; onDone: () => void }) {
  const app = useApp();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [out, setOut] = useState<Credential | null>(null);
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!pw) { setErr(t('acc_need_pw')); return; }
    setErr(''); setBusy(true);
    try { const r = await app.engine.write('POST', `children/${id}/account`, { confirm_password: pw }, { online: true }); setOut(r.data); setPw(''); onDone(); }
    catch (e: any) { setErr(e?.errors?.confirm_password?.[0] ?? (e?.offline ? t('need_conn') : e?.message ?? '')); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible title={t('acc_one_title', { name })} onClose={onClose}>
      {out ? (<><Banner text={t('acc_warn')} /><CredList rows={[out]} /></>) : (
        <>
          <PasswordField label={t('acc_pw')} value={pw} onChangeText={setPw} testID="accPw" />
          {err ? <Banner kind="bad" text={err} /> : null}
          <Button testID="accOne" title={t(has ? 'acc_reset_one' : 'acc_make_one')} onPress={() => void go()} busy={busy} disabled={!app.online} />
        </>
      )}
    </Sheet>
  );
}
