import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../ui/AppText';
import { useApp } from '../../app/runtime';
import type { Downloaded } from '../../data/download';
import { t } from '../../i18n';
import { PillRow } from '../../ui/extra';
import { Banner, Body, Button, Row, Sheet } from '../../ui/kit';
import { toast } from '../../ui/toast';
import { color, space } from '../../ui/theme';
import { reportYears } from './report';

/** Download many Dar Al Ber reports at once, as ZIP files of up to 20 reports. Each part is saved on the phone (Settings > saved files) and can be shared. Needs a connection. */
export function BatchReports({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [year, setYear] = useState(new Date().getFullYear());
  const [d, setD] = useState<any>(null);
  const [scope, setScope] = useState<'approved' | 'all'>('approved');
  const [err, setErr] = useState('');
  const [prog, setProg] = useState('');
  const [busy, setBusy] = useState(false);
  const [parts, setParts] = useState<Downloaded[]>([]);
  const { engine } = app;

  useEffect(() => {
    let live = true;
    engine.get<any>(`partner-reports?year=${year}`, { cache: false }).then((r) => { if (live) { setD(r.data); setErr(''); } }, (e) => { if (live) setErr(e?.offline ? t('rp_conn') : e?.message ?? ''); });
    return () => { live = false; };
  }, [engine, year]);

  async function go() {
    setErr(''); setBusy(true); setParts([]);
    let got = 0, total = 0;
    try {
      for (let p = 1; !total || p <= total; p++) {
        setProg(t('rb_part', { p, q: total || '…' }));
        const f = await app.download(`partner-reports/zip?year=${year}&scope=${scope}&part=${p}`, { fallbackName: `Dar Al Ber reports ${year}.zip` });
        total = f.parts; got += f.count; setParts((cur) => [...cur, f]);
      }
      setProg(t('rb_done', { n: got })); toast(t('rb_done', { n: got }));
    } catch (e: any) { setProg(''); setErr(e?.status === 404 ? t('rb_none') : e?.offline ? t('rp_conn') : e?.message ?? ''); }
    finally { setBusy(false); }
  }

  return (
    <Sheet visible title={t('rb_title')} onClose={onClose}>
      <Text style={{ color: color.muted }}>{t('rp_year')}</Text>
      <PillRow items={reportYears().map((y) => ({ k: String(y), label: String(y) }))} value={String(year)} onChange={(k) => { setD(null); setYear(Number(k)); }} />
      {!d ? <Body muted>…</Body> : (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          {!d.form.available ? <Banner kind="bad" text={t('rp_noform')} /> : null}
          <Body muted>{t('rb_counts', { a: d.counts.approved, d: d.counts.draft, n: d.counts.new, all: d.counts.all })}</Body>
          <Pressable accessibilityRole="radio" accessibilityState={{ checked: scope === 'approved' }} onPress={() => setScope('approved')}><Text style={{ color: color.ink, fontWeight: scope === 'approved' ? '700' : '400' }}>{scope === 'approved' ? '● ' : '○ '}{t('rb_approved', { n: d.counts.approved })}</Text></Pressable>
          <Pressable accessibilityRole="radio" accessibilityState={{ checked: scope === 'all' }} onPress={() => setScope('all')}><Text style={{ color: color.ink, fontWeight: scope === 'all' ? '700' : '400' }}>{scope === 'all' ? '● ' : '○ '}{t('rb_all', { n: d.counts.all })}</Text></Pressable>
          <Body muted>{t('rb_parts', { n: d.per_part })}</Body>
          {err ? <Banner kind="bad" text={err} /> : null}
          {prog ? <Text accessibilityLiveRegion="polite" style={{ color: color.muted }}>{prog}</Text> : null}
          <Button testID="batchGo" title={t('rb_go')} onPress={() => void go()} busy={busy} disabled={!d.form.available || !app.online} />
          {parts.map((f, i) => <Row key={`${i}-${f.uri}`} title={f.name} onPress={() => void app.openFile(f)} />)}
        </View>
      )}
      {!d && err ? <Banner kind="bad" text={err} /> : null}
    </Sheet>
  );
}
